import { ServiceUnavailableException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaService } from './prisma/prisma.service.js';

describe('AppController', () => {
  const makeApp = async (deps?: { dbOk?: boolean; redisOk?: boolean }) => {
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

    const mod: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        AppService,
        { provide: PrismaService, useValue: prisma },
        { provide: 'REDIS_CLIENT', useValue: redis },
      ],
    }).compile();

    return mod.get<AppController>(AppController);
  };

  it('returns service metadata on GET /', async () => {
    const controller = await makeApp();
    expect(controller.getRoot()).toEqual({ service: 'tamam-api', status: 'ok' });
  });

  it('returns ok on GET /health when database and redis are healthy', async () => {
    const controller = await makeApp({ dbOk: true, redisOk: true });
    const res = await controller.getHealth();
    expect(res.status).toBe('ok');
    expect(res.checks).toEqual({ database: 'up', redis: 'up' });
  });

  it('throws 503 on GET /health when database or redis is degraded', async () => {
    const controller = await makeApp({ dbOk: true, redisOk: false });
    await expect(controller.getHealth()).rejects.toThrow(ServiceUnavailableException);
  });
});
