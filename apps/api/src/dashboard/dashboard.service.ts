import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DateTime } from 'luxon';
import { EvidenceService } from '../evidence/evidence.service.js';
import {
  DecisionActor,
  EvidenceSource,
  Prisma,
  ProofStatus,
} from '../generated/prisma/client.js';
import { ManualOverrideService } from '../matching/manual-override.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { StorageService } from '../storage/storage.service.js';

interface CandidateEvidenceRow {
  id: string;
  source: EvidenceSource;
  senderApp: string | null;
  rawText: string | null;
  parsedAmountPiasters: bigint | null;
  parsedRef: string | null;
  parsedTime: Date | null;
  parsedSender: string | null;
  parserName: string;
  parseConfidence: number;
  receivedAt: Date;
}

export function decodeCursor(cursor?: string): { createdAt: Date; id: string } | null {
  if (!cursor) return null;
  const idx = cursor.indexOf('_');
  if (idx <= 0) return null;
  const ts = cursor.slice(0, idx);
  const id = cursor.slice(idx + 1);
  const date = new Date(ts);
  if (!id || Number.isNaN(date.getTime())) return null;
  return { createdAt: date, id };
}

export function buildCairoDateRangeFilter(
  from?: string,
  to?: string,
): Prisma.DateTimeFilter | undefined {
  const filter: Prisma.DateTimeFilter = {};
  if (from) {
    const start = DateTime.fromISO(from, { zone: 'Africa/Cairo' });
    if (start.isValid) {
      filter.gte = start.startOf('day').toUTC().toJSDate();
    }
  }
  if (to) {
    const end = DateTime.fromISO(to, { zone: 'Africa/Cairo' });
    if (end.isValid) {
      filter.lte = end.endOf('day').toUTC().toJSDate();
    }
  }
  return Object.keys(filter).length > 0 ? filter : undefined;
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  let str = String(value);
  // Neutralize spreadsheet formula injection when opened in Excel/Sheets
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatPiastersDecimal(piasters: bigint | null | undefined): string {
  if (piasters === null || piasters === undefined) return '';
  const neg = piasters < 0n;
  const abs = neg ? -piasters : piasters;
  const whole = abs / 100n;
  const frac = (abs % 100n).toString().padStart(2, '0');
  return `${neg ? '-' : ''}${whole.toString()}.${frac}`;
}

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly evidenceService: EvidenceService,
    private readonly manualOverride: ManualOverrideService,
  ) {}

  async listProofs(
    sellerId: string,
    query: { status?: ProofStatus; from?: string; to?: string; cursor?: string; limit?: number },
  ) {
    const take = Math.min(Math.max(1, query.limit ?? 20), 50);
    const parsedCursor = decodeCursor(query.cursor);
    const dateFilter = buildCairoDateRangeFilter(query.from, query.to);

    const statusFilter: Prisma.ProofWhereInput = query.status
      ? { status: query.status }
      : { status: { not: ProofStatus.SUPERSEDED } };

    const cursorFilter: Prisma.ProofWhereInput = parsedCursor
      ? {
          OR: [
            { createdAt: { lt: parsedCursor.createdAt } },
            { createdAt: parsedCursor.createdAt, id: { lt: parsedCursor.id } },
          ],
        }
      : {};

    const rows = await this.prisma.proof.findMany({
      where: {
        sellerId,
        ...statusFilter,
        ...(dateFilter ? { createdAt: dateFilter } : {}),
        ...cursorFilter,
      },
      include: {
        customer: { select: { id: true, phone: true, displayName: true, trustScore: true } },
        match: {
          select: {
            id: true,
            score: true,
            decidedBy: true,
            evidenceId: true,
            createdAt: true,
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: take + 1,
    });

    const hasMore = rows.length > take;
    const slice = hasMore ? rows.slice(0, take) : rows;
    const last = slice[slice.length - 1];
    const nextCursor = hasMore && last ? `${last.createdAt.toISOString()}_${last.id}` : null;

    return {
      items: slice.map((p) => ({
        id: p.id,
        status: p.status,
        statusReason: p.statusReason,
        isForwarded: p.isForwarded,
        replyToPhone: p.replyToPhone,
        extractedAmountPiasters: p.extractedAmountPiasters?.toString() ?? null,
        extractedRef: p.extractedRef,
        extractedTime: p.extractedTime?.toISOString() ?? null,
        extractedSender: p.extractedSender,
        extractedMethod: p.extractedMethod,
        extractionConfidence: p.extractionConfidence,
        createdAt: p.createdAt.toISOString(),
        expiresAt: p.expiresAt?.toISOString() ?? null,
        customer: p.customer,
        match: p.match,
      })),
      nextCursor,
    };
  }

  async getProofDetail(sellerId: string, proofId: string) {
    const proof = await this.prisma.proof.findFirst({
      where: { id: proofId, sellerId },
      include: {
        customer: { select: { id: true, phone: true, displayName: true, trustScore: true } },
        match: {
          include: {
            evidence: {
              select: {
                id: true,
                source: true,
                senderApp: true,
                rawText: true,
                parsedAmountPiasters: true,
                parsedRef: true,
                parsedTime: true,
                parsedSender: true,
                parserName: true,
                receivedAt: true,
              },
            },
          },
        },
      },
    });
    if (!proof) throw new NotFoundException('Proof not found');

    const imageUrl = proof.imageKey
      ? await this.storage.getSignedImageUrl(proof.imageKey, 300)
      : null;

    const candidates = await this.prisma.$queryRaw<CandidateEvidenceRow[]>`
      SELECT
        "id",
        "source"::text AS "source",
        "senderApp",
        "rawText",
        "parsedAmountPiasters",
        "parsedRef",
        "parsedTime",
        "parsedSender",
        "parserName",
        "parseConfidence",
        "receivedAt"
      FROM "Evidence"
      WHERE "sellerId" = ${sellerId}
        AND "claimedByProofId" IS NULL
      ORDER BY
        CASE
          WHEN ${proof.extractedAmountPiasters}::bigint IS NOT NULL AND "parsedAmountPiasters" = ${proof.extractedAmountPiasters}::bigint THEN 0
          WHEN "parsedAmountPiasters" IS NULL THEN 1
          ELSE 2
        END ASC,
        "parsedTime" DESC NULLS LAST,
        "receivedAt" DESC
      LIMIT 20
    `;

    return {
      proof: {
        id: proof.id,
        status: proof.status,
        statusReason: proof.statusReason,
        isForwarded: proof.isForwarded,
        replyToPhone: proof.replyToPhone,
        imageUrl,
        extractedAmountPiasters: proof.extractedAmountPiasters?.toString() ?? null,
        extractedRef: proof.extractedRef,
        extractedTime: proof.extractedTime?.toISOString() ?? null,
        extractedSender: proof.extractedSender,
        extractedMethod: proof.extractedMethod,
        extractionConfidence: proof.extractionConfidence,
        createdAt: proof.createdAt.toISOString(),
        expiresAt: proof.expiresAt?.toISOString() ?? null,
        customer: proof.customer,
        match: proof.match
          ? {
              id: proof.match.id,
              score: proof.match.score,
              reasons: proof.match.reasons,
              decidedBy: proof.match.decidedBy,
              note: proof.match.note,
              createdAt: proof.match.createdAt.toISOString(),
              evidence: {
                ...proof.match.evidence,
                parsedAmountPiasters:
                  proof.match.evidence.parsedAmountPiasters?.toString() ?? null,
                parsedTime: proof.match.evidence.parsedTime?.toISOString() ?? null,
                receivedAt: proof.match.evidence.receivedAt.toISOString(),
              },
            }
          : null,
      },
      candidates: candidates.map((c) => ({
        ...c,
        parsedAmountPiasters: c.parsedAmountPiasters?.toString() ?? null,
        parsedTime: c.parsedTime?.toISOString() ?? null,
        receivedAt: c.receivedAt.toISOString(),
      })),
    };
  }

  async confirmProof(params: {
    sellerId: string;
    proofId: string;
    actorRole: DecisionActor;
    actorId: string;
    evidenceId?: string;
    manualAmountPiasters?: string;
    note?: string;
  }) {
    if (params.manualAmountPiasters !== undefined) {
      if (!params.evidenceId) {
        throw new BadRequestException('evidenceId is required when manualAmountPiasters is set');
      }
      if (!/^\d+$/.test(params.manualAmountPiasters)) {
        throw new BadRequestException('manualAmountPiasters must be a positive integer string');
      }
      const amount = BigInt(params.manualAmountPiasters);
      if (amount <= 0n) {
        throw new BadRequestException('manualAmountPiasters must be positive');
      }

      const updated = await this.prisma.evidence.updateMany({
        where: {
          id: params.evidenceId,
          sellerId: params.sellerId,
          claimedByProofId: null,
          parsedAmountPiasters: null,
        },
        data: { parsedAmountPiasters: amount },
      });
      if (updated.count === 0) {
        throw new BadRequestException(
          'Evidence is not eligible for unparsed manual amount assignment',
        );
      }
    }

    return this.manualOverride.confirmProof({
      sellerId: params.sellerId,
      proofId: params.proofId,
      actorRole: params.actorRole,
      actorId: params.actorId,
      evidenceId: params.evidenceId,
      autoLinkSingleCandidate: false,
      note: params.note,
    });
  }

  async rejectProof(params: {
    sellerId: string;
    proofId: string;
    actorRole: DecisionActor;
    actorId: string;
    isFraud?: boolean;
    note?: string;
  }) {
    return this.manualOverride.rejectProof(params);
  }

  async listEvidence(
    sellerId: string,
    query: { claimed?: boolean; cursor?: string; limit?: number },
  ) {
    const take = Math.min(Math.max(1, query.limit ?? 20), 50);
    const parsedCursor = decodeCursor(query.cursor);

    const rows = await this.prisma.evidence.findMany({
      where: {
        sellerId,
        ...(query.claimed === true
          ? { claimedByProofId: { not: null } }
          : query.claimed === false
            ? { claimedByProofId: null }
            : {}),
        ...(parsedCursor
          ? {
              OR: [
                { receivedAt: { lt: parsedCursor.createdAt } },
                { receivedAt: parsedCursor.createdAt, id: { lt: parsedCursor.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ receivedAt: 'desc' }, { id: 'desc' }],
      take: take + 1,
    });

    const hasMore = rows.length > take;
    const slice = hasMore ? rows.slice(0, take) : rows;
    const last = slice[slice.length - 1];
    const nextCursor = hasMore && last ? `${last.receivedAt.toISOString()}_${last.id}` : null;

    return {
      items: slice.map((e) => ({
        id: e.id,
        source: e.source,
        senderApp: e.senderApp,
        rawText: e.rawText,
        parsedAmountPiasters: e.parsedAmountPiasters?.toString() ?? null,
        parsedRef: e.parsedRef,
        parsedTime: e.parsedTime?.toISOString() ?? null,
        parsedSender: e.parsedSender,
        parserName: e.parserName,
        parseConfidence: e.parseConfidence,
        claimedByProofId: e.claimedByProofId,
        receivedAt: e.receivedAt.toISOString(),
      })),
      nextCursor,
    };
  }

  async ingestManualEvidence(params: {
    sellerId: string;
    rawText: string;
    receivedAt?: string;
  }) {
    return this.evidenceService.enqueueEvidence({
      sellerId: params.sellerId,
      source: EvidenceSource.MANUAL_PASTE,
      senderApp: null,
      rawText: params.rawText,
      receivedAt: params.receivedAt ? new Date(params.receivedAt) : new Date(),
    });
  }

  async getDailySummary(sellerId: string) {
    const cairoNow = DateTime.now().setZone('Africa/Cairo');
    const dayStart = cairoNow.startOf('day').toUTC().toJSDate();
    const dayEnd = cairoNow.endOf('day').toUTC().toJSDate();

    const proofs = await this.prisma.proof.findMany({
      where: {
        sellerId,
        createdAt: { gte: dayStart, lte: dayEnd },
        status: { not: ProofStatus.SUPERSEDED },
        NOT: { statusReason: 'TEST_ROUNDTRIP' },
      },
      select: { status: true, extractedAmountPiasters: true },
    });

    const counts: Record<string, number> = {
      CONFIRMED: 0,
      WAITING: 0,
      SUSPICIOUS: 0,
      UNMATCHED: 0,
      REJECTED: 0,
      PROCESSING: 0,
    };

    let confirmedAmountPiasters = 0n;
    for (const p of proofs) {
      counts[p.status] = (counts[p.status] ?? 0) + 1;
      if (p.status === ProofStatus.CONFIRMED && p.extractedAmountPiasters) {
        confirmedAmountPiasters += p.extractedAmountPiasters;
      }
    }

    const devices = await this.prisma.device.findMany({
      where: { sellerId },
      select: {
        id: true,
        deviceLabel: true,
        lastHeartbeatAt: true,
        offlineAlerted: true,
      },
      orderBy: { lastHeartbeatAt: 'desc' },
    });

    return {
      date: cairoNow.toISODate(),
      counts,
      confirmedAmountPiasters: confirmedAmountPiasters.toString(),
      devices,
    };
  }

  async listAuditLogs(
    sellerId: string,
    query: { entityType?: string; cursor?: string; limit?: number },
  ) {
    const take = Math.min(Math.max(1, query.limit ?? 20), 50);
    const parsedCursor = decodeCursor(query.cursor);

    const rows = await this.prisma.auditLog.findMany({
      where: {
        sellerId,
        ...(query.entityType ? { entityType: query.entityType } : {}),
        ...(parsedCursor
          ? {
              OR: [
                { createdAt: { lt: parsedCursor.createdAt } },
                { createdAt: parsedCursor.createdAt, id: { lt: parsedCursor.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: take + 1,
    });

    const hasMore = rows.length > take;
    const slice = hasMore ? rows.slice(0, take) : rows;
    const last = slice[slice.length - 1];
    const nextCursor = hasMore && last ? `${last.createdAt.toISOString()}_${last.id}` : null;

    return {
      items: slice.map((a) => ({
        id: a.id,
        entityType: a.entityType,
        entityId: a.entityId,
        action: a.action,
        actorType: a.actorType,
        actorId: a.actorId,
        payload: a.payload,
        createdAt: a.createdAt.toISOString(),
      })),
      nextCursor,
    };
  }

  async exportProofsCsv(
    sellerId: string,
    query: { status?: ProofStatus; from?: string; to?: string },
  ): Promise<{ filename: string; csv: string; rowCount: number }> {
    const dateFilter = buildCairoDateRangeFilter(query.from, query.to);
    const statusFilter: Prisma.ProofWhereInput = query.status
      ? { status: query.status }
      : { status: { not: ProofStatus.SUPERSEDED } };

    const rows = await this.prisma.proof.findMany({
      where: {
        sellerId,
        ...statusFilter,
        NOT: { statusReason: 'TEST_ROUNDTRIP' },
        ...(dateFilter ? { createdAt: dateFilter } : {}),
      },
      include: {
        customer: { select: { phone: true, displayName: true } },
        match: {
          select: {
            score: true,
            decidedBy: true,
            note: true,
            evidence: {
              select: {
                parsedRef: true,
                source: true,
              },
            },
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 5000,
    });

    const header = [
      'proof_id',
      'created_at_cairo',
      'status',
      'status_reason',
      'amount_egp',
      'amount_piasters',
      'method',
      'reference',
      'sender',
      'customer_phone',
      'customer_name',
      'match_score',
      'decided_by',
      'matched_evidence_ref',
      'matched_evidence_source',
      'note',
    ];

    const lines = [header.join(',')];
    for (const p of rows) {
      const cairoTs = DateTime.fromJSDate(p.createdAt)
        .setZone('Africa/Cairo')
        .toFormat('yyyy-MM-dd HH:mm:ss');
      lines.push(
        [
          p.id,
          cairoTs,
          p.status,
          p.statusReason ?? '',
          formatPiastersDecimal(p.extractedAmountPiasters),
          p.extractedAmountPiasters?.toString() ?? '',
          p.extractedMethod ?? '',
          p.extractedRef ?? '',
          p.extractedSender ?? '',
          p.customer?.phone ?? '',
          p.customer?.displayName ?? '',
          p.match?.score ?? '',
          p.match?.decidedBy ?? '',
          p.match?.evidence?.parsedRef ?? '',
          p.match?.evidence?.source ?? '',
          p.match?.note ?? '',
        ]
          .map(escapeCsvCell)
          .join(','),
      );
    }

    const today = DateTime.now().setZone('Africa/Cairo').toISODate() ?? 'export';
    const rangeTag = query.from || query.to ? `${query.from ?? 'start'}_to_${query.to ?? today}` : today;
    const filename = `tamam-proofs-${rangeTag}.csv`;
    // UTF-8 BOM ensures Microsoft Excel opens Arabic text cleanly without mojibake
    const csv = `\uFEFF${lines.join('\r\n')}\r\n`;

    return { filename, csv, rowCount: rows.length };
  }
}
