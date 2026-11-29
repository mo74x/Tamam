import { Prisma } from '../generated/prisma/client.js';
import { RetentionService } from './retention.service.js';

describe('RetentionService', () => {
  it('skips purge when Redis cron lock is held by another replica', async () => {
    const prisma = { seller: { findMany: vi.fn() } };
    const storage = { deleteObject: vi.fn() };
    const redisLock = { acquire: vi.fn().mockResolvedValue(null), release: vi.fn() };

    const service = new RetentionService(prisma as never, storage as never, redisLock as never);
    expect(await service.purgeExpiredPii()).toEqual({ proofsPurged: 0, evidencePurged: 0 });
    expect(prisma.seller.findMany).not.toHaveBeenCalled();
  });

  it('deletes S3 object before nulling Proof PII, retries failed S3 proofs cleanly, and purges expired Evidence PII', async () => {
    const prisma = {
      seller: { findMany: vi.fn().mockResolvedValue([{ id: 's1', retentionDays: 14 }]) },
      proof: {
        findMany: vi.fn().mockResolvedValue([
          { id: 'p_ok', imageKey: 'proofs/s1/ok.jpg' },
          { id: 'p_s3_err', imageKey: 'proofs/s1/fail.jpg' },
        ]),
        update: vi.fn().mockResolvedValue({}),
      },
      evidence: {
        findMany: vi.fn().mockResolvedValue([{ id: 'ev_old_1' }, { id: 'ev_old_2' }]),
        updateMany: vi.fn().mockResolvedValue({ count: 2 }),
      },
    };
    const storage = {
      deleteObject: vi
        .fn()
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error('R2 temporary timeout')),
    };
    const redisLock = {
      acquire: vi.fn().mockResolvedValue('lock_tok'),
      release: vi.fn().mockResolvedValue(undefined),
    };

    const service = new RetentionService(prisma as never, storage as never, redisLock as never);
    const res = await service.purgeExpiredPii();

    expect(res).toEqual({ proofsPurged: 1, evidencePurged: 2 });
    expect(prisma.proof.update).toHaveBeenCalledTimes(1);
    expect(prisma.proof.update).toHaveBeenCalledWith({
      where: { id: 'p_ok' },
      data: {
        imageKey: null,
        extractionRaw: Prisma.DbNull,
        extractedSender: null,
      },
    });
    expect(prisma.evidence.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['ev_old_1', 'ev_old_2'] } },
      data: { rawText: null, parsedSender: null },
    });
    expect(redisLock.release).toHaveBeenCalledWith('lock:cron:retention', 'lock_tok');
  });
});
