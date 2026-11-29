import { BadRequestException, ConflictException } from '@nestjs/common';
import { ChannelType, MemberRole } from '../generated/prisma/client.js';
import { SellersService } from './sellers.service.js';

describe('SellersService', () => {
  const makeDeps = () => {
    const prisma = {
      seller: { findUnique: vi.fn(), update: vi.fn() },
      channel: { findMany: vi.fn(), create: vi.fn(), deleteMany: vi.fn() },
      teamMember: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        count: vi.fn(),
      },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
      $transaction: vi.fn(),
    };
    const crypto = { encrypt: vi.fn().mockReturnValue('enc_tok') };
    const whatsappApi = { verifyPhoneNumber: vi.fn().mockResolvedValue({ verifiedName: 'Store' }) };
    const matchingQueue = { add: vi.fn().mockResolvedValue({ id: 'm1' }) };
    const service = new SellersService(
      prisma as never,
      crypto as never,
      whatsappApi as never,
      matchingQueue as never,
    );
    return { service, prisma, crypto, whatsappApi, matchingQueue };
  };

  it('verifies phoneNumberId with Meta API for DEDICATED/COEXISTENCE and allows nullable WHATSAPP_FORWARD', async () => {
    const { service, prisma, whatsappApi } = makeDeps();

    await expect(
      service.createChannel('s1', { type: ChannelType.WHATSAPP_DEDICATED }),
    ).rejects.toThrow(BadRequestException);

    prisma.channel.create.mockResolvedValueOnce({
      id: 'c_ded',
      type: ChannelType.WHATSAPP_DEDICATED,
      phoneNumberId: 'pn_1',
    });
    await service.createChannel('s1', {
      type: ChannelType.WHATSAPP_DEDICATED,
      phoneNumberId: 'pn_1',
      accessToken: 'meta_tok_123',
    });
    expect(whatsappApi.verifyPhoneNumber).toHaveBeenCalledWith('pn_1', 'meta_tok_123');

    prisma.channel.create.mockResolvedValueOnce({
      id: 'c_fwd',
      type: ChannelType.WHATSAPP_FORWARD,
      phoneNumberId: null,
    });
    await service.createChannel('s1', { type: ChannelType.WHATSAPP_FORWARD });
    expect(prisma.channel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ phoneNumberId: null, encryptedToken: null }),
      }),
    );
  });

  it('prevents self-deactivation and last active OWNER deactivation on team delete', async () => {
    const { service, prisma } = makeDeps();

    await expect(service.removeTeamMember('s1', 'm1', 'm1')).rejects.toThrow(ConflictException);

    prisma.$transaction.mockImplementationOnce(async (cb: (tx: unknown) => unknown) =>
      cb({
        teamMember: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'm_owner',
            phone: '+2010',
            role: MemberRole.OWNER,
            isActive: true,
          }),
          count: vi.fn().mockResolvedValue(1),
          update: vi.fn(),
        },
        auditLog: { create: vi.fn() },
      }),
    );

    await expect(service.removeTeamMember('s1', 'm_owner', 'm_other')).rejects.toThrow(
      /last active owner/,
    );
  });

  it('rotates evidence secret and enqueues TEST_ROUNDTRIP matching job', async () => {
    const { service, prisma, matchingQueue } = makeDeps();

    prisma.$transaction.mockResolvedValueOnce([{}, {}]);
    const rot = await service.rotateEvidenceSecret('s1', 'm1');
    expect(rot.secret).toMatch(/^[0-9a-f]{48}$/);

    prisma.$transaction.mockImplementationOnce(async (cb: (tx: unknown) => unknown) =>
      cb({
        proof: { create: vi.fn().mockResolvedValue({ id: 'p_test' }) },
        evidence: { create: vi.fn().mockResolvedValue({ id: 'ev_test' }) },
      }),
    );
    const rt = await service.runTestRoundtrip('s1');
    expect(rt.proofId).toBe('p_test');
    expect(matchingQueue.add).toHaveBeenCalledWith(
      'match-proof',
      { sellerId: 's1', proofId: 'p_test' },
      expect.any(Object),
    );
  });
});
