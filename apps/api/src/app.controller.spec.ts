import { ServiceUnavailableException } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import type { PrismaService } from './prisma/prisma.service.js';

describe('AppController', () => {
  const makeApp = (deps?: { dbOk?: boolean; redisOk?: boolean }): AppController => {
    const prisma = {
      $queryRaw:
        deps?.dbOk === false
          ? vi.fn().mockRejectedValue(new Error('db down'))
          : vi.fn().mockResolvedValue([{ '?column?': 1 }]),
    };
    const redis = {
      ping:
        deps?.redisOk === false
          ? vi.fn().mockRejectedValue(new Error('redis down'))
          : vi.fn().mockResolvedValue('PONG'),
    };

    const service = new AppService(prisma as unknown as PrismaService, redis as unknown as Redis);
    return new AppController(service);
  };

  it('returns service metadata on GET /', () => {
    const controller = makeApp();
    expect(controller.getRoot()).toEqual({ service: 'tamam-api', status: 'ok' });
  });

  it('returns ok on GET /health when database and redis are healthy', async () => {
    const controller = makeApp({ dbOk: true, redisOk: true });
    const res = await controller.getHealth();
    expect(res.status).toBe('ok');
    expect(res.checks).toEqual({ database: 'up', redis: 'up' });
  });

  it('throws 503 on GET /health when database or redis is degraded', async () => {
    const controller = makeApp({ dbOk: true, redisOk: false });
    await expect(controller.getHealth()).rejects.toThrow(ServiceUnavailableException);
  });
});
