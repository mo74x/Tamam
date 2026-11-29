import { InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Queue } from 'bullmq';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { normalizeEgyptPhone } from '../auth/auth.service.js';
import { WhatsAppApiClient, WhatsAppApiError } from '../channels/whatsapp/whatsapp-api.client.js';
import { CryptoService } from '../common/crypto.service.js';
import {
  ChannelType,
  EvidenceSource,
  MemberRole,
  PaymentMethod,
  Prisma,
  ProofStatus,
} from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

function sha256Hex(val: string): string {
  return createHash('sha256').update(val).digest('hex');
}

@Injectable()
export class SellersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly whatsappApi: WhatsAppApiClient,
    @InjectQueue('matching') private readonly matchingQueue: Queue,
  ) {}

  async getSettings(sellerId: string) {
    const seller = await this.prisma.seller.findUnique({
      where: { id: sellerId },
      select: {
        id: true,
        businessName: true,
        ownerPhone: true,
        plan: true,
        matchWindowBeforeMs: true,
        matchWindowAfterMs: true,
        waitingDebounceMs: true,
        retentionDays: true,
        replyTemplates: true,
        createdAt: true,
      },
    });
    if (!seller) throw new NotFoundException('Seller not found');
    return seller;
  }

  async updateSettings(
    sellerId: string,
    data: {
      businessName?: string;
      matchWindowBeforeMs?: number;
      matchWindowAfterMs?: number;
      waitingDebounceMs?: number;
      retentionDays?: number;
      replyTemplates?: Record<string, string>;
    },
  ) {
    return this.prisma.seller.update({
      where: { id: sellerId },
      data: {
        ...(data.businessName !== undefined ? { businessName: data.businessName.trim() } : {}),
        ...(data.matchWindowBeforeMs !== undefined
          ? { matchWindowBeforeMs: data.matchWindowBeforeMs }
          : {}),
        ...(data.matchWindowAfterMs !== undefined
          ? { matchWindowAfterMs: data.matchWindowAfterMs }
          : {}),
        ...(data.waitingDebounceMs !== undefined
          ? { waitingDebounceMs: data.waitingDebounceMs }
          : {}),
        ...(data.retentionDays !== undefined ? { retentionDays: data.retentionDays } : {}),
        ...(data.replyTemplates !== undefined
          ? { replyTemplates: data.replyTemplates as Prisma.InputJsonValue }
          : {}),
      },
      select: {
        id: true,
        businessName: true,
        ownerPhone: true,
        plan: true,
        matchWindowBeforeMs: true,
        matchWindowAfterMs: true,
        waitingDebounceMs: true,
        retentionDays: true,
        replyTemplates: true,
      },
    });
  }

  async listChannels(sellerId: string) {
    return this.prisma.channel.findMany({
      where: { sellerId },
      select: {
        id: true,
        type: true,
        phoneNumberId: true,
        wabaId: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async createChannel(
    sellerId: string,
    input: {
      type: ChannelType;
      phoneNumberId?: string;
      wabaId?: string;
      accessToken?: string;
    },
  ) {
    const isForward = input.type === ChannelType.WHATSAPP_FORWARD;
    if (!isForward && (!input.phoneNumberId || !input.accessToken)) {
      throw new BadRequestException(
        'phoneNumberId and accessToken are required for DEDICATED and COEXISTENCE channels',
      );
    }

    if (!isForward && input.phoneNumberId && input.accessToken) {
      try {
        await this.whatsappApi.verifyPhoneNumber(input.phoneNumberId, input.accessToken);
      } catch (err) {
        if (err instanceof WhatsAppApiError) {
          throw new BadRequestException(`Meta verification failed: ${err.message}`);
        }
        throw err;
      }
    }

    try {
      return await this.prisma.channel.create({
        data: {
          sellerId,
          type: input.type,
          phoneNumberId: isForward ? null : input.phoneNumberId!,
          wabaId: isForward ? null : (input.wabaId ?? null),
          encryptedToken: isForward ? null : this.crypto.encrypt(input.accessToken!),
          isActive: true,
        },
        select: {
          id: true,
          type: true,
          phoneNumberId: true,
          wabaId: true,
          isActive: true,
          createdAt: true,
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException('WhatsApp phoneNumberId is already registered');
      }
      throw err;
    }
  }

  async deleteChannel(sellerId: string, channelId: string) {
    const res = await this.prisma.channel.deleteMany({
      where: { id: channelId, sellerId },
    });
    if (res.count === 0) throw new NotFoundException('Channel not found');
    return { ok: true };
  }

  async rotateEvidenceSecret(sellerId: string, actorId: string) {
    const plainSecret = randomBytes(24).toString('hex');
    const secretHash = sha256Hex(plainSecret);

    await this.prisma.$transaction([
      this.prisma.seller.update({
        where: { id: sellerId },
        data: { evidenceSecretHash: secretHash },
      }),
      this.prisma.auditLog.create({
        data: {
          sellerId,
          entityType: 'SELLER',
          entityId: sellerId,
          action: 'EVIDENCE_SECRET_ROTATED',
          actorType: 'OWNER',
          actorId,
          payload: {},
        },
      }),
    ]);

    return { ok: true, secret: plainSecret };
  }

  async listTeam(sellerId: string) {
    return this.prisma.teamMember.findMany({
      where: { sellerId, isActive: true },
      select: { id: true, name: true, phone: true, role: true, isActive: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });
  }

  async addTeamMember(
    sellerId: string,
    input: { name: string; phone: string; role: MemberRole },
  ) {
    const phone = normalizeEgyptPhone(input.phone);
    const existing = await this.prisma.teamMember.findUnique({
      where: { sellerId_phone: { sellerId, phone } },
    });

    if (existing?.isActive) {
      throw new ConflictException('Team member with this phone already exists');
    }

    if (existing) {
      return this.prisma.teamMember.update({
        where: { id: existing.id },
        data: { name: input.name.trim(), role: input.role, isActive: true },
        select: { id: true, name: true, phone: true, role: true, isActive: true, createdAt: true },
      });
    }

    return this.prisma.teamMember.create({
      data: {
        sellerId,
        name: input.name.trim(),
        phone,
        role: input.role,
        isActive: true,
      },
      select: { id: true, name: true, phone: true, role: true, isActive: true, createdAt: true },
    });
  }

  async removeTeamMember(sellerId: string, targetMemberId: string, actorMemberId: string) {
    if (targetMemberId === actorMemberId) {
      throw new ConflictException('Cannot deactivate your own membership');
    }

    await this.prisma.$transaction(async (tx) => {
      const target = await tx.teamMember.findFirst({
        where: { id: targetMemberId, sellerId, isActive: true },
      });
      if (!target) throw new NotFoundException('Team member not found');

      if (target.role === MemberRole.OWNER) {
        const activeOwnerCount = await tx.teamMember.count({
          where: { sellerId, role: MemberRole.OWNER, isActive: true },
        });
        if (activeOwnerCount <= 1) {
          throw new ConflictException('Cannot deactivate the last active owner');
        }
      }

      await tx.teamMember.update({
        where: { id: target.id },
        data: { isActive: false },
      });

      await tx.auditLog.create({
        data: {
          sellerId,
          entityType: 'TEAM_MEMBER',
          entityId: target.id,
          action: 'TEAM_MEMBER_DEACTIVATED',
          actorType: 'OWNER',
          actorId: actorMemberId,
          payload: { phone: target.phone, role: target.role },
        },
      });
    });

    return { ok: true };
  }

  async runTestRoundtrip(sellerId: string) {
    const now = new Date();
    const ref = `TEST${randomBytes(4).toString('hex').toUpperCase()}`;
    const amountPiasters = 10000n; // 100.00 EGP synthetic test
    const dedupeHash = sha256Hex(`${sellerId}|test-roundtrip|${ref}`);

    const { proof, evidence } = await this.prisma.$transaction(async (tx) => {
      const p = await tx.proof.create({
        data: {
          sellerId,
          customerId: null,
          channelMessageId: `test_${randomUUID()}`,
          imageKey: null,
          imageSha256: `test_${ref}`,
          imagePhash: null,
          isForwarded: false,
          extractedAmountPiasters: amountPiasters,
          extractedRef: ref,
          extractedTime: now,
          extractedSender: 'test buyer',
          extractedMethod: PaymentMethod.INSTAPAY,
          extractionConfidence: 1.0,
          status: ProofStatus.PROCESSING,
          statusReason: 'TEST_ROUNDTRIP',
        },
        select: { id: true },
      });

      const ev = await tx.evidence.create({
        data: {
          sellerId,
          source: EvidenceSource.MANUAL_PASTE,
          senderApp: 'instapay',
          dedupeHash,
          semanticKey: `${sellerId}:${ref}:${amountPiasters.toString()}`,
          rawText: `Synthetic test roundtrip ${ref}`,
          parsedAmountPiasters: amountPiasters,
          parsedRef: ref,
          parsedTime: now,
          parsedSender: 'test buyer',
          parserName: 'test_roundtrip',
          parseConfidence: 1.0,
          receivedAt: now,
        },
        select: { id: true },
      });

      return { proof: p, evidence: ev };
    });

    await this.matchingQueue.add(
      'match-proof',
      { sellerId, proofId: proof.id },
      { attempts: 3, backoff: { type: 'exponential', delay: 500 } },
    );

    return { ok: true, proofId: proof.id, evidenceId: evidence.id, ref };
  }
}
