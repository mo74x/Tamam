import { PlanTier } from '../generated/prisma/client.js';
import { BillingService } from './billing.service.js';

describe('BillingService', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-26T10:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const makeDeps = () => {
    const prisma = {
      seller: {
        findUniqueOrThrow: vi.fn().mockResolvedValue({
          id: 's1',
          plan: PlanTier.STARTER,
          ownerPhone: '+201099999999',
        }),
      },
      usageRecord: {
        upsert: vi.fn(),
        updateMany: vi.fn(),
      },
      auditLog: { create: vi.fn().mockResolvedValue({ id: 'log_1' }) },
    };
    const repliesQueue = { add: vi.fn().mockResolvedValue({ id: 'r1' }) };
    const service = new BillingService(prisma as never, repliesQueue as never);
    return { service, prisma, repliesQueue };
  };

  it('tracks vision/proof quotas and fires single 80% warning & 100% owner-quota-exceeded notice', async () => {
    const { service, prisma, repliesQueue } = makeDeps();

    // 80% of Starter (300) = 240
    prisma.usageRecord.upsert.mockResolvedValueOnce({
      proofCount: 240,
      quotaWarningSent: false,
      quotaAlertSent: false,
    });
    prisma.usageRecord.updateMany.mockResolvedValueOnce({ count: 1 });

    await service.recordProofAndVision({
      sellerId: 's1',
      countProof: true,
      countVision: true,
      costMicroUsd: 500,
    });
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'QUOTA_WARNING_80_PCT' }),
    });
    expect(repliesQueue.add).not.toHaveBeenCalled();

    // 100% ceiling (300) triggers single atomic owner-quota-exceeded
    prisma.usageRecord.upsert.mockResolvedValueOnce({
      proofCount: 300,
      quotaWarningSent: true,
      quotaAlertSent: false,
    });
    prisma.usageRecord.updateMany.mockResolvedValueOnce({ count: 1 });

    await service.recordProofAndVision({
      sellerId: 's1',
      countProof: true,
      countVision: true,
    });
    expect(repliesQueue.add).toHaveBeenCalledWith('owner-quota-exceeded', {
      sellerId: 's1',
      ownerPhone: '+201099999999',
      monthKey: '2026-11',
      limit: 300,
    });
  });

  it('enforces LLM fallback and template alert ceilings while exempting safety alerts', async () => {
    const { service, prisma } = makeDeps();

    prisma.usageRecord.upsert.mockResolvedValue({ visionCalls: 450, llmFallbackCalls: 150 });
    expect(await service.checkVisionQuota('s1')).toMatchObject({ allowed: false, limit: 450 });

    prisma.usageRecord.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    expect((await service.checkAndRecordLlmFallback('s1')).allowed).toBe(true);
    expect((await service.checkAndRecordLlmFallback('s1')).allowed).toBe(false);
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'EVIDENCE_LLM_CAP_REACHED' }),
    });

    // Exempt safety alert bypasses DB cap
    expect(await service.recordTemplateAlert('s1', { exempt: true })).toEqual({ allowed: true });
    prisma.usageRecord.updateMany.mockResolvedValueOnce({ count: 0 });
    expect(await service.recordTemplateAlert('s1')).toEqual({ allowed: false });
  });
});
