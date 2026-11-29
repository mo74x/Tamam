import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Redis } from 'ioredis';
import { jwtVerify } from 'jose';
import { MemberRole } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { AuthenticatedRequest } from '../decorators/roles.decorator.js';

export function getJwtSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET ?? '';
  if (secret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters');
  }
  return new TextEncoder().encode(secret);
}

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    @Inject('REDIS_CLIENT') private readonly redis: Redis,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    const method = req.method.toUpperCase();

    if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
      const originHeader = req.headers['origin'];
      const origin = typeof originHeader === 'string' ? originHeader : undefined;
      const expectedOrigin = process.env.CORS_ORIGIN ?? 'http://localhost:3001';
      if (origin && origin !== expectedOrigin) {
        throw new ForbiddenException('Origin mismatch');
      }
    }

    const token = req.cookies?.tamam_session;
    if (!token) {
      throw new UnauthorizedException('Missing session cookie');
    }

    let payload: { sub?: string; sellerId?: string; role?: MemberRole; sid?: string };
    try {
      const verified = await jwtVerify(token, getJwtSecretKey(), {
        algorithms: ['HS256'],
      });
      payload = verified.payload as typeof payload;
    } catch {
      throw new UnauthorizedException('Invalid or expired session token');
    }

    if (!payload.sub || !payload.sellerId || !payload.role || !payload.sid) {
      throw new UnauthorizedException('Malformed session claims');
    }

    const storedMemberId = await this.redis.get(`sess:${payload.sid}`);
    if (!storedMemberId || storedMemberId !== payload.sub) {
      throw new UnauthorizedException('Session revoked or expired');
    }

    const member = await this.prisma.teamMember.findFirst({
      where: { id: payload.sub, sellerId: payload.sellerId, isActive: true },
      select: { id: true, sellerId: true, role: true },
    });
    if (!member) {
      throw new UnauthorizedException('Account inactive or not found');
    }

    req.session = {
      memberId: member.id,
      sellerId: member.sellerId,
      role: member.role,
      sid: payload.sid,
    };
    return true;
  }
}
