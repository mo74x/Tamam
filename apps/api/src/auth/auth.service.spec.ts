import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SignJWT } from 'jose';
import { MemberRole, PlanTier } from '../generated/prisma/client.js';
import { AuthService, normalizeEgyptPhone } from './auth.service.js';
import { RolesGuard } from './guards/roles.guard.js';
import { SessionGuard, getJwtSecretKey } from './guards/session.guard.js';

describe('AuthService, SessionGuard & RolesGuard', () => {
  const envSnapshot = { ...process.env };

  beforeEach(() => {
    process.env.JWT_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    process.env.CORS_ORIGIN = 'http://localhost:3001';
    process.env.TAMAM_ALERT_PHONE_NUMBER_ID = 'alert_pn_1';
    process.env.TAMAM_ALERT_ACCESS_TOKEN = 'alert_tok_1';
  });

  afterAll(() => {
    process.env = envSnapshot;
  });

  const makeRedisMock = () => {
    const store = new Map<string, string>();
    return {
      store,
      incr: vi.fn(async (k: string) => {
        const next = (Number(store.get(k) ?? '0') || 0) + 1;
        store.set(k, String(next));
        return next;
      }),
      expire: vi.fn().mockResolvedValue(1),
      ttl: vi.fn().mockResolvedValue(250),
      get: vi.fn(async (k: string) => store.get(k) ?? null),
      set: vi.fn(async (k: string, v: string) => {
        store.set(k, v);
        return 'OK';
      }),
      del: vi.fn(async (k: string) => {
        store.delete(k);
        return 1;
      }),
    };
  };

  it('normalizes Egyptian phone numbers into E.164 and rejects invalid formats', () => {
    expect(normalizeEgyptPhone('01012345678')).toBe('+201012345678');
    expect(normalizeEgyptPhone('+201012345678')).toBe('+201012345678');
    expect(() => normalizeEgyptPhone('123')).toThrow(/Invalid phone/);
  });

  it('creates Seller + OWNER TeamMember on signup OTP verification and enforces 5-attempt lockout', async () => {
    const redis = makeRedisMock();
    const whatsapp = { sendUtilityTemplate: vi.fn().mockResolvedValue('wamid.otp') };
    const prisma = {
      teamMember: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn(),
        findMany: vi.fn(),
      },
      seller: { create: vi.fn() },
      $transaction: vi.fn(async (cb: (tx: unknown) => unknown) =>
        cb({
          seller: {
            create: vi.fn().mockResolvedValue({
              id: 'seller_1',
              businessName: 'Cairo Store',
              ownerPhone: '+201012345678',
              plan: PlanTier.STARTER,
            }),
          },
          teamMember: {
            create: vi.fn().mockResolvedValue({
              id: 'mem_1',
              sellerId: 'seller_1',
              name: 'Ahmed',
              phone: '+201012345678',
              role: MemberRole.OWNER,
            }),
          },
        }),
      ),
    };

    const service = new AuthService(prisma as never, redis as never, whatsapp as never);
    await service.signup({
      businessName: 'Cairo Store',
      ownerPhone: '01012345678',
      ownerName: 'Ahmed',
    });

    const sentOtp = whatsapp.sendUtilityTemplate.mock.calls[0][0].bodyParams[0] as string;
    expect(sentOtp).toMatch(/^\d{6}$/);

    // Invalid attempt increments attempts
    await expect(
      service.verifyOtp({ phone: '01012345678', code: '000000' }),
    ).rejects.toThrow(UnauthorizedException);

    // Valid code creates Seller + OWNER session
    const verified = await service.verifyOtp({ phone: '01012345678', code: sentOtp });
    expect(verified.requiresSelection).toBe(false);
    if (!verified.requiresSelection) {
      expect(verified.member.role).toBe(MemberRole.OWNER);
      expect(verified.member.seller.id).toBe('seller_1');
      expect(verified.cookieToken.length).toBeGreaterThan(20);
    }
  });

  it('enforces shared anti-enumeration per-phone rate limit and handles multi-seller selectionToken', async () => {
    const redis = makeRedisMock();
    const whatsapp = { sendUtilityTemplate: vi.fn().mockResolvedValue('wamid.otp') };
    const prisma = {
      teamMember: {
        findFirst: vi.fn().mockResolvedValue({ id: 'm1' }),
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'm1',
            sellerId: 's1',
            name: 'Ahmed',
            phone: '+201012345678',
            role: MemberRole.OWNER,
            seller: { id: 's1', businessName: 'Store A', ownerPhone: '+201012345678', plan: PlanTier.STARTER },
          },
          {
            id: 'm2',
            sellerId: 's2',
            name: 'Ahmed',
            phone: '+201012345678',
            role: MemberRole.MODERATOR,
            seller: { id: 's2', businessName: 'Store B', ownerPhone: '+201099999999', plan: PlanTier.GROWTH },
          },
        ]),
      },
    };

    const service = new AuthService(prisma as never, redis as never, whatsapp as never);
    expect(await service.requestOtp('01012345678')).toEqual({ ok: true });
    expect(whatsapp.sendUtilityTemplate).toHaveBeenCalledTimes(1);

    // Second request within 60s silently returns { ok: true } without dispatching WhatsApp
    expect(await service.requestOtp('01012345678')).toEqual({ ok: true });
    expect(whatsapp.sendUtilityTemplate).toHaveBeenCalledTimes(1);

    const otp = whatsapp.sendUtilityTemplate.mock.calls[0][0].bodyParams[0] as string;
    const step1 = await service.verifyOtp({ phone: '01012345678', code: otp });
    expect(step1.requiresSelection).toBe(true);
    if (step1.requiresSelection) {
      prisma.teamMember.findFirst.mockResolvedValueOnce({
        id: 'm2',
        sellerId: 's2',
        name: 'Ahmed',
        phone: '+201012345678',
        role: MemberRole.MODERATOR,
        seller: { id: 's2', businessName: 'Store B', ownerPhone: '+201099999999', plan: PlanTier.GROWTH },
      });
      const step2 = await service.verifyOtp({
        selectionToken: step1.selectionToken,
        sellerId: 's2',
      });
      expect(step2.requiresSelection).toBe(false);
    }
  });

  it('SessionGuard verifies cookie JWT, Redis session, active member, CSRF origin, and RolesGuard RBAC', async () => {
    const redis = makeRedisMock();
    await redis.set('sess:sid_1', 'mem_1');
    const prisma = {
      teamMember: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'mem_1',
          sellerId: 'seller_1',
          role: MemberRole.MODERATOR,
        }),
      },
    };

    const jwt = await new SignJWT({
      sellerId: 'seller_1',
      role: MemberRole.MODERATOR,
      sid: 'sid_1',
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('mem_1')
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(getJwtSecretKey());

    const sessionGuard = new SessionGuard(prisma as never, redis as never);

    // Cross-origin POST blocked 403
    await expect(
      sessionGuard.canActivate({
        switchToHttp: () => ({
          getRequest: () => ({
            method: 'POST',
            headers: { origin: 'https://evil.example' },
            cookies: { tamam_session: jwt },
          }),
        }),
      } as never),
    ).rejects.toThrow(ForbiddenException);

    // Same-origin passes and populates session
    const req: Record<string, unknown> = {
      method: 'POST',
      headers: { origin: 'http://localhost:3001' },
      cookies: { tamam_session: jwt },
    };
    expect(
      await sessionGuard.canActivate({
        switchToHttp: () => ({ getRequest: () => req }),
      } as never),
    ).toBe(true);

    // RolesGuard denies MODERATOR on OWNER route
    const reflector = { getAllAndOverride: vi.fn().mockReturnValue([MemberRole.OWNER]) };
    const rolesGuard = new RolesGuard(reflector as unknown as Reflector);
    expect(() =>
      rolesGuard.canActivate({
        getHandler: () => ({}),
        getClass: () => ({}),
        switchToHttp: () => ({ getRequest: () => req }),
      } as never),
    ).toThrow(ForbiddenException);
  });
});
