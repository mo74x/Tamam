import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DecisionActor, EvidenceSource, ProofStatus } from '../generated/prisma/client.js';
import { DashboardService } from './dashboard.service.js';

describe('DashboardService', () => {
  const makeDeps = () => {
    const prisma = {
      proof: { findMany: vi.fn(), findFirst: vi.fn() },
      evidence: { findMany: vi.fn(), updateMany: vi.fn() },
      device: { findMany: vi.fn().mockResolvedValue([]) },
      auditLog: { findMany: vi.fn() },
      $queryRaw: vi.fn().mockResolvedValue([]),
    };
    const storage = {
      getSignedImageUrl: vi.fn().mockResolvedValue('https://signed.example/img.jpg'),
    };
    const evidenceService = {
      enqueueEvidence: vi.fn().mockResolvedValue({ accepted: true, dedupeHash: 'h1' }),
    };
    const manualOverride = {
      confirmProof: vi.fn().mockResolvedValue({ ok: true, status: ProofStatus.CONFIRMED }),
      rejectProof: vi.fn().mockResolvedValue({ ok: true, status: ProofStatus.REJECTED }),
    };
    const service = new DashboardService(
      prisma as never,
      storage as never,
      evidenceService as never,
      manualOverride as never,
    );
    return { service, prisma, storage, evidenceService, manualOverride };
  };

  it('serializes BigInt amounts as decimal strings and paginates with cursor', async () => {
    const { service, prisma } = makeDeps();
    const d1 = new Date('2026-11-26T12:00:00.000Z');
    const d2 = new Date('2026-11-26T11:00:00.000Z');
    prisma.proof.findMany.mockResolvedValueOnce([
      {
        id: 'p1',
        status: ProofStatus.WAITING,
        statusReason: null,
        isForwarded: false,
        replyToPhone: null,
        extractedAmountPiasters: 65000n,
        extractedRef: 'REF1',
        extractedTime: d1,
        extractedSender: 'sara',
        extractedMethod: 'INSTAPAY',
        extractionConfidence: 0.95,
        createdAt: d1,
        expiresAt: null,
        customer: null,
        match: null,
      },
      {
        id: 'p2',
        status: ProofStatus.CONFIRMED,
        statusReason: null,
        isForwarded: false,
        replyToPhone: null,
        extractedAmountPiasters: 10000n,
        extractedRef: null,
        extractedTime: null,
        extractedSender: null,
        extractedMethod: 'UNKNOWN',
        extractionConfidence: 0.8,
        createdAt: d2,
        expiresAt: null,
        customer: null,
        match: null,
      },
    ]);

    const res = await service.listProofs('s1', { limit: 1 });
    expect(res.items).toHaveLength(1);
    expect(res.items[0].extractedAmountPiasters).toBe('65000');
    expect(res.nextCursor).toBe(`${d1.toISOString()}_p1`);
  });

  it('returns signed URL, trustScore, and serialized candidate evidence on getProofDetail', async () => {
    const { service, prisma, storage } = makeDeps();
    prisma.proof.findFirst.mockResolvedValueOnce(null);
    await expect(service.getProofDetail('s1', 'missing')).rejects.toThrow(NotFoundException);

    const now = new Date('2026-11-26T10:00:00.000Z');
    prisma.proof.findFirst.mockResolvedValueOnce({
      id: 'p1',
      status: ProofStatus.SUSPICIOUS,
      statusReason: 'MISSING_REF_UNCORROBORATED',
      isForwarded: false,
      replyToPhone: null,
      imageKey: 'proofs/s1/w1.jpg',
      extractedAmountPiasters: 50000n,
      extractedRef: null,
      extractedTime: now,
      extractedSender: 'ahmed',
      extractedMethod: 'VODAFONE_CASH',
      extractionConfidence: 0.91,
      createdAt: now,
      expiresAt: null,
      customer: { id: 'c1', phone: '+201012345678', displayName: 'Ahmed', trustScore: 85 },
      match: null,
    });
    prisma.$queryRaw.mockResolvedValueOnce([
      {
        id: 'ev_unparsed',
        source: EvidenceSource.ANDROID_NOTIF,
        senderApp: 'VF-Cash',
        rawText: 'raw sms',
        parsedAmountPiasters: null,
        parsedRef: null,
        parsedTime: null,
        parsedSender: null,
        parserName: 'unparsed',
        parseConfidence: 0,
        receivedAt: now,
      },
    ]);

    const detail = await service.getProofDetail('s1', 'p1');
    expect(storage.getSignedImageUrl).toHaveBeenCalledWith('proofs/s1/w1.jpg', 300);
    expect(detail.proof.customer?.trustScore).toBe(85);
    expect(detail.candidates[0].parsedAmountPiasters).toBeNull();
  });

  it('assigns manualAmountPiasters on unparsed evidence and forces autoLinkSingleCandidate: false', async () => {
    const { service, prisma, manualOverride } = makeDeps();

    await expect(
      service.confirmProof({
        sellerId: 's1',
        proofId: 'p1',
        actorRole: DecisionActor.OWNER,
        actorId: 'm1',
        manualAmountPiasters: '0',
        evidenceId: 'ev1',
      }),
    ).rejects.toThrow(BadRequestException);

    prisma.evidence.updateMany.mockResolvedValueOnce({ count: 1 });
    await service.confirmProof({
      sellerId: 's1',
      proofId: 'p1',
      actorRole: DecisionActor.OWNER,
      actorId: 'm1',
      evidenceId: 'ev_unparsed',
      manualAmountPiasters: '65000',
    });

    expect(prisma.evidence.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'ev_unparsed',
        sellerId: 's1',
        claimedByProofId: null,
        parsedAmountPiasters: null,
      },
      data: { parsedAmountPiasters: 65000n },
    });
    expect(manualOverride.confirmProof).toHaveBeenCalledWith(
      expect.objectContaining({ autoLinkSingleCandidate: false }),
    );
  });

  it('computes Cairo daily summary excluding SUPERSEDED and TEST_ROUNDTRIP and forwards manual paste', async () => {
    const { service, prisma, evidenceService } = makeDeps();
    prisma.proof.findMany.mockResolvedValueOnce([
      { status: ProofStatus.CONFIRMED, extractedAmountPiasters: 65000n },
      { status: ProofStatus.CONFIRMED, extractedAmountPiasters: 35000n },
      { status: ProofStatus.WAITING, extractedAmountPiasters: 20000n },
    ]);

    const summary = await service.getDailySummary('s1');
    expect(summary.counts.CONFIRMED).toBe(2);
    expect(summary.counts.WAITING).toBe(1);
    expect(summary.confirmedAmountPiasters).toBe('100000');

    await service.ingestManualEvidence({ sellerId: 's1', rawText: 'تم استلام 500 جنيه' });
    expect(evidenceService.enqueueEvidence).toHaveBeenCalledWith(
      expect.objectContaining({ source: EvidenceSource.MANUAL_PASTE }),
    );
  });

  it('lists owner audit logs with optional entityType filter and cursor pagination', async () => {
    const { service, prisma } = makeDeps();
    const t1 = new Date('2026-11-29T10:00:00.000Z');
    const t2 = new Date('2026-11-29T09:30:00.000Z');

    prisma.auditLog.findMany.mockResolvedValueOnce([
      {
        id: 'a1',
        sellerId: 's1',
        entityType: 'PROOF',
        entityId: 'p1',
        action: 'MANUAL_OVERRIDE_CONFIRM',
        actorType: 'OWNER',
        actorId: 'm1',
        payload: { note: 'verified' },
        createdAt: t1,
      },
      {
        id: 'a2',
        sellerId: 's1',
        entityType: 'PROOF',
        entityId: 'p2',
        action: 'PROOF_AUTO_CONFIRMED',
        actorType: 'SYSTEM',
        actorId: null,
        payload: {},
        createdAt: t2,
      },
    ]);

    const res = await service.listAuditLogs('s1', { entityType: 'PROOF', limit: 1 });
    expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ sellerId: 's1', entityType: 'PROOF' }),
        take: 2,
      }),
    );
    expect(res.items).toHaveLength(1);
    expect(res.items[0]).toEqual({
      id: 'a1',
      entityType: 'PROOF',
      entityId: 'p1',
      action: 'MANUAL_OVERRIDE_CONFIRM',
      actorType: 'OWNER',
      actorId: 'm1',
      payload: { note: 'verified' },
      createdAt: t1.toISOString(),
    });
    expect(res.nextCursor).toBe(`${t1.toISOString()}_a1`);
  });

  it('exports proofs as UTF-8 BOM CSV with formula-injection protection and date range filter', async () => {
    const { service, prisma } = makeDeps();
    const createdAt = new Date('2026-11-29T10:15:00.000Z');
    prisma.proof.findMany.mockResolvedValueOnce([
      {
        id: 'p_csv_1',
        createdAt,
        status: ProofStatus.CONFIRMED,
        statusReason: null,
        extractedAmountPiasters: 125050n,
        extractedMethod: 'INSTAPAY',
        extractedRef: 'IPN123456',
        extractedSender: '=SUM(A1:A2)',
        customer: { phone: '+201012345678', displayName: 'كريم, علي' },
        match: {
          score: 99,
          decidedBy: DecisionActor.SYSTEM,
          note: 'ok',
          evidence: { parsedRef: 'IPN123456', source: EvidenceSource.ANDROID_NOTIF },
        },
      },
    ]);

    const res = await service.exportProofsCsv('s1', {
      status: ProofStatus.CONFIRMED,
      from: '2026-11-01',
      to: '2026-11-30',
    });

    expect(res.filename).toBe('tamam-proofs-2026-11-01_to_2026-11-30.csv');
    expect(res.rowCount).toBe(1);
    expect(res.csv.startsWith('\uFEFFproof_id,')).toBe(true);
    expect(res.csv).toContain('1250.50,125050');
    expect(res.csv).toContain("'=SUM(A1:A2)");
    expect(res.csv).toContain('"كريم, علي"');
  });
});
