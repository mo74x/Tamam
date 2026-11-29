import { Injectable, Logger, Optional } from '@nestjs/common';
import { z } from 'zod';
import { AiClientService } from '../../ai/ai-client.service.js';
import { BillingService } from '../../billing/billing.service.js';
import { parseCairoTimestampToUtc } from '../../common/cairo-time.js';
import { normalizeName, normalizeRef, parseAmountToPiasters } from '../../common/normalize.js';
import { ParsedEvidence } from './parser.interface.js';

const LlmExtractionSchema = z.object({
  isIncomingCredit: z.boolean(),
  amountEgp: z.union([z.number(), z.string()]).nullable(),
  reference: z.string().nullable(),
  sender: z.string().nullable(),
  timestampLocal: z.string().nullable().optional(),
});

export interface LlmFallbackOptions {
  sellerId?: string;
  senderApp?: string | null;
}

@Injectable()
export class LlmEvidenceFallbackService {
  private readonly logger = new Logger(LlmEvidenceFallbackService.name);

  constructor(
    private readonly aiClient: AiClientService,
    @Optional() private readonly billing?: BillingService,
  ) {}

  async parse(
    normalizedText: string,
    _receivedAt: Date,
    options?: LlmFallbackOptions,
  ): Promise<ParsedEvidence | null> {
    if (options?.sellerId && this.billing) {
      const cap = await this.billing.checkAndRecordLlmFallback(options.sellerId);
      if (!cap.allowed) {
        this.logger.warn(
          `Monthly LLM fallback cap reached for seller=${options.sellerId} (limit=${cap.limit}, month=${cap.monthKey})`,
        );
        return null;
      }
    }

    // Redact current balance & long account numbers before sending to third-party LLM
    const redacted = normalizedText
      .replace(
        /(?:رصيدك\s*الحالي|balance|bal)[:\s]*[\d,.٬٫]+\s*(?:جنيه|ج\.م|EGP|LE)?/gi,
        '[BALANCE]',
      )
      .replace(/\b\d{12,20}\b/g, '[ACCT]');

    // Let transient AI/network/timeout errors propagate so BullMQ can retry
    const aiRes = await this.aiClient.extractJson({
      systemPrompt:
        'Extract incoming Egyptian bank/wallet payment notifications as JSON: ' +
        '{ isIncomingCredit: boolean, amountEgp: number|null, reference: string|null, sender: string|null, timestampLocal: string|null }. ' +
        'Set isIncomingCredit=false for debits, OTPs, ads, or balance alerts.',
      userText: redacted,
    });

    let rawJson: unknown;
    try {
      rawJson = JSON.parse(aiRes.rawText);
    } catch {
      this.logger.warn('LLM evidence fallback returned invalid JSON');
      return null;
    }

    const parsed = LlmExtractionSchema.safeParse(rawJson);
    if (!parsed.success || !parsed.data.isIncomingCredit || parsed.data.amountEgp === null) {
      return null;
    }

    const amountPiasters = parseAmountToPiasters(parsed.data.amountEgp);
    if (!amountPiasters || amountPiasters <= 0n) return null;

    return {
      amountPiasters,
      ref: normalizeRef(parsed.data.reference),
      sender: normalizeName(parsed.data.sender),
      time: parseCairoTimestampToUtc(parsed.data.timestampLocal),
      parserName: 'llm_fallback',
      confidence: 0.65,
    };
  }
}
