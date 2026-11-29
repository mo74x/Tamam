import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';
import { DateTime } from 'luxon';
import { PlanTier } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface PlanQuotaLimits {
  proofs: number;
  visionCalls: number;
  llmFallbackCalls: number;
  templateAlerts: number;
}

export const PLAN_QUOTA_LIMITS: Record<PlanTier, PlanQuotaLimits> = {
  [PlanTier.STARTER]: {
    proofs: 300,
    visionCalls: 450,
    llmFallbackCalls: 150,
    templateAlerts: 300,
  },
  [PlanTier.GROWTH]: {
    proofs: 1500,
    visionCalls: 2400,
    llmFallbackCalls: 800,
    templateAlerts: 1600,
  },
  [PlanTier.PRO]: {
    proofs: 6000,
    visionCalls: 9000,
    llmFallbackCalls: 3000,
    templateAlerts: 6000,
  },
};

@Injectable()
export class BillingService {
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue('replies') private readonly repliesQueue: Queue,
  ) {}

  getCurrentMonthKey(): string {
    return DateTime.now().setZone('Africa/Cairo').toFormat('yyyy-MM');
  }

  private async getSellerAndLimits(sellerId: string) {
    const seller = await this.prisma.seller.findUniqueOrThrow({
      where: { id: sellerId },
      select: { id: true, plan: true, ownerPhone: true },
    });
    return { seller, limits: PLAN_QUOTA_LIMITS[seller.plan] };
  }

  private async ensureUsageRecord(sellerId: string, monthKey: string) {
    return this.prisma.usageRecord.upsert({
      where: { sellerId_monthKey: { sellerId, monthKey } },
      update: {},
      create: { sellerId, monthKey },
    });
  }

  async checkVisionQuota(sellerId: string): Promise<{
    allowed: boolean;
    monthKey: string;
    limit: number;
  }> {
    const monthKey = this.getCurrentMonthKey();
    const { seller, limits } = await this.getSellerAndLimits(sellerId);
    const usage = await this.ensureUsageRecord(seller.id, monthKey);

    return {
      allowed: usage.visionCalls < limits.visionCalls,
      monthKey,
      limit: limits.visionCalls,
    };
  }

  async recordProofAndVision(params: {
    sellerId: string;
    countProof: boolean;
    countVision: boolean;
    costMicroUsd?: number;
  }): Promise<void> {
    const monthKey = this.getCurrentMonthKey();
    const { seller, limits } = await this.getSellerAndLimits(params.sellerId);

    const proofInc = params.countProof ? 1 : 0;
    const visionInc = params.countVision ? 1 : 0;
    const costInc = params.costMicroUsd ?? 0;

    const updated = await this.prisma.usageRecord.upsert({
      where: { sellerId_monthKey: { sellerId: seller.id, monthKey } },
      create: {
        sellerId: seller.id,
        monthKey,
        proofCount: proofInc,
        visionCalls: visionInc,
        visionCostMicroUsd: costInc,
      },
      update: {
        proofCount: { increment: proofInc },
        visionCalls: { increment: visionInc },
        visionCostMicroUsd: { increment: costInc },
      },
    });

    const warningThreshold = Math.floor(limits.proofs * 0.8);
    if (updated.proofCount >= warningThreshold && !updated.quotaWarningSent) {
      const markedWarn = await this.prisma.usageRecord.updateMany({
        where: { sellerId: seller.id, monthKey, quotaWarningSent: false },
        data: { quotaWarningSent: true },
      });
      if (markedWarn.count === 1) {
        await this.prisma.auditLog.create({
          data: {
            sellerId: seller.id,
            entityType: 'BILLING',
            entityId: `${seller.id}:${monthKey}`,
            action: 'QUOTA_WARNING_80_PCT',
            actorType: 'SYSTEM',
            payload: { proofCount: updated.proofCount, limit: limits.proofs },
          },
        });
      }
    }

    if (updated.proofCount >= limits.proofs && !updated.quotaAlertSent) {
      const markedAlert = await this.prisma.usageRecord.updateMany({
        where: { sellerId: seller.id, monthKey, quotaAlertSent: false },
        data: { quotaAlertSent: true },
      });
      if (markedAlert.count === 1) {
        await this.repliesQueue.add('owner-quota-exceeded', {
          sellerId: seller.id,
          ownerPhone: seller.ownerPhone,
          monthKey,
          limit: limits.proofs,
        });
      }
    }
  }

  async checkAndRecordLlmFallback(sellerId: string): Promise<{
    allowed: boolean;
    monthKey: string;
    limit: number;
  }> {
    const monthKey = this.getCurrentMonthKey();
    const { seller, limits } = await this.getSellerAndLimits(sellerId);
    await this.ensureUsageRecord(seller.id, monthKey);

    const incremented = await this.prisma.usageRecord.updateMany({
      where: {
        sellerId: seller.id,
        monthKey,
        llmFallbackCalls: { lt: limits.llmFallbackCalls },
      },
      data: { llmFallbackCalls: { increment: 1 } },
    });

    if (incremented.count === 0) {
      await this.prisma.auditLog.create({
        data: {
          sellerId: seller.id,
          entityType: 'BILLING',
          entityId: `${seller.id}:${monthKey}`,
          action: 'EVIDENCE_LLM_CAP_REACHED',
          actorType: 'SYSTEM',
          payload: { monthKey, limit: limits.llmFallbackCalls },
        },
      });
      return { allowed: false, monthKey, limit: limits.llmFallbackCalls };
    }

    return { allowed: true, monthKey, limit: limits.llmFallbackCalls };
  }

  async recordTemplateAlert(
    sellerId: string,
    options?: { exempt?: boolean },
  ): Promise<{ allowed: boolean }> {
    if (options?.exempt) {
      return { allowed: true };
    }

    const monthKey = this.getCurrentMonthKey();
    const { seller, limits } = await this.getSellerAndLimits(sellerId);
    await this.ensureUsageRecord(seller.id, monthKey);

    const incremented = await this.prisma.usageRecord.updateMany({
      where: {
        sellerId: seller.id,
        monthKey,
        templateAlertsSent: { lt: limits.templateAlerts },
      },
      data: { templateAlertsSent: { increment: 1 } },
    });

    return { allowed: incremented.count === 1 };
  }

  async getUsageSummary(sellerId: string) {
    const monthKey = this.getCurrentMonthKey();
    const { seller, limits } = await this.getSellerAndLimits(sellerId);
    const usage = await this.ensureUsageRecord(seller.id, monthKey);

    return {
      plan: seller.plan,
      monthKey,
      usage: {
        proofCount: usage.proofCount,
        visionCalls: usage.visionCalls,
        llmFallbackCalls: usage.llmFallbackCalls,
        visionCostMicroUsd: usage.visionCostMicroUsd,
        templateAlertsSent: usage.templateAlertsSent,
        quotaWarningSent: usage.quotaWarningSent,
        quotaAlertSent: usage.quotaAlertSent,
      },
      limits,
    };
  }
}
