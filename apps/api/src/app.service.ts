import { Inject, Injectable, Optional } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { PrismaService } from './prisma/prisma.service.js';

export interface HealthStatus {
  status: 'ok' | 'degraded';
  checks: {
    database: 'up' | 'down';
    redis: 'up' | 'down';
  };
  timestamp: string;
}

@Injectable()
export class AppService {
  constructor(
    @Optional() private readonly prisma?: PrismaService,
    @Optional() @Inject('REDIS_CLIENT') private readonly redis?: Redis,
  ) {}

  getRoot(): { service: string; status: 'ok' } {
    return { service: 'tamam-api', status: 'ok' };
  }

  async checkHealth(): Promise<HealthStatus> {
    let database: 'up' | 'down' = 'down';
    let redis: 'up' | 'down' = 'down';

    try {
      if (this.prisma) {
        await this.prisma.$queryRaw`SELECT 1`;
        database = 'up';
      }
    } catch {
      database = 'down';
    }

    try {
      if (this.redis) {
        const pong = await this.redis.ping();
        if (pong === 'PONG') {
          redis = 'up';
        }
      }
    } catch {
      redis = 'down';
    }

    return {
      status: database === 'up' && redis === 'up' ? 'ok' : 'degraded',
      checks: { database, redis },
      timestamp: new Date().toISOString(),
    };
  }
}
