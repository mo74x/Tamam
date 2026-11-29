import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'crypto';
import type { Redis } from 'ioredis';
import { SignJWT } from 'jose';
import { WhatsAppApiClient } from '../channels/whatsapp/whatsapp-api.client.js';
import { MemberRole, PlanTier } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { getJwtSecretKey } from './guards/session.guard.js';

interface OtpState {
  otpHash: string;
  attempts: number;
  pendingSignup?: {
    businessName: string;
    ownerPhone: string;
    ownerName: string;
  };
}

interface SelectionState {
  phone: string;
  sellerIds: string[];
}

export interface SessionMemberDto {
  id: string;
  name: string;
  phone: string;
  role: MemberRole;
  seller: {
    id: string;
    businessName: string;
    ownerPhone: string;
    plan: PlanTier;
  };
}

const SESSION_TTL_SEC = 7 * 86_400;
const OTP_TTL_SEC = 300;

export function normalizeEgyptPhone(raw: string): string {
  const compact = raw.replace(/[\s\-()]/g, '');
  if (/^01[0125]\d{8}$/.test(compact)) {
    return `+2${compact}`;
  }
  if (/^201[0125]\d{8}$/.test(compact)) {
    return `+${compact}`;
  }
  if (/^\+[1-9]\d{7,14}$/.test(compact)) {
    return compact;
  }
  throw new BadRequestException('Invalid phone number format');
}

function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject('REDIS_CLIENT') private readonly redis: Redis,
    private readonly whatsapp: WhatsAppApiClient,
  ) {}

  private get alertPhoneNumberId(): string {
    return process.env.TAMAM_ALERT_PHONE_NUMBER_ID ?? '';
  }

  private get alertAccessToken(): string {
    return process.env.TAMAM_ALERT_ACCESS_TOKEN ?? '';
  }

  private async allowPhoneRateLimit(phone: string): Promise<boolean> {
    const windows: Array<{ key: string; ttl: number; max: number }> = [
      { key: `otp:rl:1m:${phone}`, ttl: 60, max: 1 },
      { key: `otp:rl:10m:${phone}`, ttl: 600, max: 3 },
      { key: `otp:rl:1d:${phone}`, ttl: 86_400, max: 5 },
    ];

    for (const w of windows) {
      const count = await this.redis.incr(w.key);
      if (count === 1) {
        await this.redis.expire(w.key, w.ttl);
      }
      if (count > w.max) {
        return false;
      }
    }
    return true;
  }

  private async issueOtp(phone: string, pendingSignup?: OtpState['pendingSignup']): Promise<void> {
    const otp = String(randomInt(100_000, 1_000_000));
    const state: OtpState = {
      otpHash: sha256Hex(otp),
      attempts: 0,
      ...(pendingSignup ? { pendingSignup } : {}),
    };

    await this.redis.set(`otp:${phone}`, JSON.stringify(state), 'EX', OTP_TTL_SEC);

    if (this.alertPhoneNumberId && this.alertAccessToken) {
      await this.whatsapp.sendUtilityTemplate({
        phoneNumberId: this.alertPhoneNumberId,
        accessToken: this.alertAccessToken,
        to: phone,
        templateName: 'tamam_otp_login_v1',
        languageCode: 'ar_EG',
        bodyParams: [otp],
      });
    } else {
      this.logger.warn(`Tamam alert WhatsApp credentials missing; OTP not dispatched to ${phone}`);
    }
  }

  async signup(params: {
    businessName: string;
    ownerPhone: string;
    ownerName: string;
  }): Promise<{ ok: true }> {
    const phone = normalizeEgyptPhone(params.ownerPhone);
    const allowed = await this.allowPhoneRateLimit(phone);
    if (!allowed) return { ok: true };

    const existingMember = await this.prisma.teamMember.findFirst({
      where: { phone, isActive: true },
      select: { id: true },
    });

    if (existingMember) {
      // Anti-enumeration: silently send standard login OTP instead of failing or overwriting store
      await this.issueOtp(phone);
      return { ok: true };
    }

    await this.issueOtp(phone, {
      businessName: params.businessName.trim(),
      ownerPhone: phone,
      ownerName: params.ownerName.trim(),
    });
    return { ok: true };
  }

  async requestOtp(rawPhone: string): Promise<{ ok: true }> {
    const phone = normalizeEgyptPhone(rawPhone);
    const allowed = await this.allowPhoneRateLimit(phone);
    if (!allowed) return { ok: true };

    const rawExisting = await this.redis.get(`otp:${phone}`);
    const existingOtp = rawExisting ? (JSON.parse(rawExisting) as OtpState) : null;
    if (existingOtp?.pendingSignup) {
      await this.issueOtp(phone, existingOtp.pendingSignup);
      return { ok: true };
    }

    const member = await this.prisma.teamMember.findFirst({
      where: { phone, isActive: true },
      select: { id: true },
    });
    if (!member) {
      return { ok: true };
    }

    await this.issueOtp(phone);
    return { ok: true };
  }

  async verifyOtp(params: {
    phone?: string;
    code?: string;
    selectionToken?: string;
    sellerId?: string;
  }): Promise<
    | { requiresSelection: true; selectionToken: string; sellers: Array<{ id: string; businessName: string; role: MemberRole }> }
    | { requiresSelection: false; cookieToken: string; member: SessionMemberDto }
  > {
    if (params.selectionToken && params.sellerId) {
      const selKey = `otp-select:${params.selectionToken}`;
      const rawSel = await this.redis.get(selKey);
      if (!rawSel) {
        throw new UnauthorizedException('Selection token expired or invalid');
      }
      const sel = JSON.parse(rawSel) as SelectionState;
      if (!sel.sellerIds.includes(params.sellerId)) {
        throw new UnauthorizedException('Invalid store selection');
      }
      await this.redis.del(selKey);

      const member = await this.prisma.teamMember.findFirst({
        where: { phone: sel.phone, sellerId: params.sellerId, isActive: true },
        include: {
          seller: { select: { id: true, businessName: true, ownerPhone: true, plan: true } },
        },
      });
      if (!member) {
        throw new UnauthorizedException('Active store membership not found');
      }
      return this.createSessionResult(member);
    }

    if (!params.phone || !params.code) {
      throw new UnauthorizedException('Phone and verification code are required');
    }

    const phone = normalizeEgyptPhone(params.phone);
    const otpKey = `otp:${phone}`;
    const rawState = await this.redis.get(otpKey);
    if (!rawState) {
      throw new UnauthorizedException('OTP expired or invalid');
    }

    const state = JSON.parse(rawState) as OtpState;
    if (state.attempts >= 5) {
      await this.redis.del(otpKey);
      throw new UnauthorizedException('Too many invalid OTP attempts');
    }

    const incomingBuf = Buffer.from(sha256Hex(params.code.trim()), 'hex');
    const storedBuf = Buffer.from(state.otpHash, 'hex');
    if (incomingBuf.length !== storedBuf.length || !timingSafeEqual(incomingBuf, storedBuf)) {
      const nextAttempts = state.attempts + 1;
      if (nextAttempts >= 5) {
        await this.redis.del(otpKey);
      } else {
        const ttl = await this.redis.ttl(otpKey);
        const updatedState: OtpState = { ...state, attempts: nextAttempts };
        await this.redis.set(otpKey, JSON.stringify(updatedState), 'EX', ttl > 0 ? ttl : OTP_TTL_SEC);
      }
      throw new UnauthorizedException('Invalid verification code');
    }

    await this.redis.del(otpKey);

    if (state.pendingSignup) {
      const { businessName, ownerPhone, ownerName } = state.pendingSignup;
      const initialSecretHash = sha256Hex(randomBytes(32).toString('hex'));

      const created = await this.prisma.$transaction(async (tx) => {
        const seller = await tx.seller.create({
          data: {
            businessName,
            ownerPhone,
            evidenceSecretHash: initialSecretHash,
          },
          select: { id: true, businessName: true, ownerPhone: true, plan: true },
        });
        const member = await tx.teamMember.create({
          data: {
            sellerId: seller.id,
            name: ownerName,
            phone: ownerPhone,
            role: MemberRole.OWNER,
            isActive: true,
          },
        });
        return {
          id: member.id,
          name: member.name,
          phone: member.phone,
          role: member.role,
          seller,
        };
      });
      return this.createSessionResult(created);
    }

    const members = await this.prisma.teamMember.findMany({
      where: { phone, isActive: true },
      include: {
        seller: { select: { id: true, businessName: true, ownerPhone: true, plan: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    if (members.length === 0) {
      throw new UnauthorizedException('Account not found');
    }

    if (members.length > 1) {
      const selectionToken = randomUUID();
      const selectionState: SelectionState = {
        phone,
        sellerIds: members.map((m) => m.sellerId),
      };
      await this.redis.set(`otp-select:${selectionToken}`, JSON.stringify(selectionState), 'EX', OTP_TTL_SEC);
      return {
        requiresSelection: true,
        selectionToken,
        sellers: members.map((m) => ({
          id: m.seller.id,
          businessName: m.seller.businessName,
          role: m.role,
        })),
      };
    }

    return this.createSessionResult(members[0]);
  }

  private async createSessionResult(member: SessionMemberDto): Promise<{
    requiresSelection: false;
    cookieToken: string;
    member: SessionMemberDto;
  }> {
    const sid = randomUUID();
    await this.redis.set(`sess:${sid}`, member.id, 'EX', SESSION_TTL_SEC);

    const cookieToken = await new SignJWT({
      sellerId: member.seller.id,
      role: member.role,
      sid,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(member.id)
      .setIssuedAt()
      .setExpirationTime(`${SESSION_TTL_SEC}s`)
      .sign(getJwtSecretKey());

    return {
      requiresSelection: false,
      cookieToken,
      member: {
        id: member.id,
        name: member.name,
        phone: member.phone,
        role: member.role,
        seller: member.seller,
      },
    };
  }

  async getSessionMember(memberId: string, sellerId: string): Promise<SessionMemberDto> {
    const member = await this.prisma.teamMember.findFirst({
      where: { id: memberId, sellerId, isActive: true },
      include: {
        seller: { select: { id: true, businessName: true, ownerPhone: true, plan: true } },
      },
    });
    if (!member) {
      throw new UnauthorizedException('Session member not found');
    }
    return {
      id: member.id,
      name: member.name,
      phone: member.phone,
      role: member.role,
      seller: member.seller,
    };
  }

  async logout(sid: string): Promise<void> {
    await this.redis.del(`sess:${sid}`);
  }
}
