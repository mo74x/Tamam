import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { RedisLockService } from '../common/redis-lock.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { StorageService } from '../storage/storage.service.js';

const BATCH_SIZE = 200;

@Injectable()
export class RetentionService {
  private readonly logger = new Logger(RetentionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly redisLock: RedisLockService,
  ) {}

  @Cron('0 3 * * *', { name: 'daily-retention-purge', timeZone: 'Africa/Cairo' })
  async purgeExpiredPii(): Promise<{ proofsPurged: number; evidencePurged: number }> {
    const lockToken = await this.redisLock.acquire('lock:cron:retention', 60_000);
    if (!lockToken) {
      return { proofsPurged: 0, evidencePurged: 0 };
    }

    let proofsPurged = 0;
    let evidencePurged = 0;

    try {
      const sellers = await this.prisma.seller.findMany({
        select: { id: true, retentionDays: true },
      });

      for (const seller of sellers) {
        const cutoff = new Date(Date.now() - Math.max(1, seller.retentionDays) * 86_400_000);

        const expiredProofs = await this.prisma.proof.findMany({
          where: {
            sellerId: seller.id,
            createdAt: { lt: cutoff },
            OR: [
              { imageKey: { not: null } },
              { extractionRaw: { not: Prisma.DbNull } },
              { extractedSender: { not: null } },
            ],
          },
          select: { id: true, imageKey: true },
          take: BATCH_SIZE,
        });

        for (const p of expiredProofs) {
          if (p.imageKey) {
            try {
              await this.storage.deleteObject(p.imageKey);
            } catch (err) {
              this.logger.warn(
                `Failed to delete S3 object for proof=${p.id} key=${p.imageKey}: ${(err as Error).message}`,
              );
              continue; // Retry in next run instead of dropping S3 reference prematurely
            }
          }

          await this.prisma.proof.update({
            where: { id: p.id },
            data: {
              imageKey: null,
              extractionRaw: Prisma.DbNull,
              extractedSender: null,
            },
          });
          proofsPurged++;
        }

        const expiredEvidence = await this.prisma.evidence.findMany({
          where: {
            sellerId: seller.id,
            receivedAt: { lt: cutoff },
            OR: [{ rawText: { not: null } }, { parsedSender: { not: null } }],
          },
          select: { id: true },
          take: BATCH_SIZE,
        });

        if (expiredEvidence.length > 0) {
          const updated = await this.prisma.evidence.updateMany({
            where: { id: { in: expiredEvidence.map((e) => e.id) } },
            data: { rawText: null, parsedSender: null },
          });
          evidencePurged += updated.count;
        }
      }

      if (proofsPurged > 0 || evidencePurged > 0) {
        this.logger.log(
          `Retention purge complete: proofs=${proofsPurged}, evidence=${evidencePurged}`,
        );
      }

      return { proofsPurged, evidencePurged };
    } finally {
      await this.redisLock.release('lock:cron:retention', lockToken);
    }
  }
}
