import 'dotenv/config';
import { CreateBucketCommand, HeadBucketCommand, S3Client } from '@aws-sdk/client-s3';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { createHash, createHmac, randomBytes } from 'crypto';
import type { Redis } from 'ioredis';
import { DateTime } from 'luxon';
import sharp from 'sharp';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { WhatsAppApiClient } from '../src/channels/whatsapp/whatsapp-api.client.js';
import { CryptoService } from '../src/common/crypto.service.js';
import {
  ChannelType,
  MemberRole,
  PaymentMethod,
  ProofStatus,
} from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  VISION_PROVIDER,
  type VisionProvider,
  type VisionProviderOutput,
} from '../src/proofs/vision/vision-provider.interface.js';

const META_SECRET = process.env.META_APP_SECRET || 'e2e_meta_app_secret_123456';
const VERIFY_TOKEN = process.env.META_WEBHOOK_VERIFY_TOKEN || 'e2e_verify_token';
const ALERT_PHONE_ID = process.env.TAMAM_ALERT_PHONE_NUMBER_ID || '999000111';
const ALERT_TOKEN = process.env.TAMAM_ALERT_ACCESS_TOKEN || 'e2e_alert_token';
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:3001';

// Ensure required secrets exist for full AppModule bootstrap in E2E
process.env.META_APP_SECRET = META_SECRET;
process.env.META_WEBHOOK_VERIFY_TOKEN = VERIFY_TOKEN;
process.env.TAMAM_ALERT_PHONE_NUMBER_ID = ALERT_PHONE_ID;
process.env.TAMAM_ALERT_ACCESS_TOKEN = ALERT_TOKEN;
process.env.CORS_ORIGIN = CORS_ORIGIN;
process.env.TOKEN_ENCRYPTION_KEY =
  process.env.TOKEN_ENCRYPTION_KEY ||
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
process.env.JWT_SECRET =
  process.env.JWT_SECRET ||
  'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210';
process.env.S3_BUCKET = process.env.S3_BUCKET || 'tamam-proofs';
process.env.S3_REGION = process.env.S3_REGION || 'us-east-1';
process.env.S3_ENDPOINT = process.env.S3_ENDPOINT || 'http://127.0.0.1:9000';
process.env.S3_FORCE_PATH_STYLE = 'true';
process.env.S3_ACCESS_KEY_ID = process.env.S3_ACCESS_KEY_ID || 'minioadmin';
process.env.S3_SECRET_ACCESS_KEY = process.env.S3_SECRET_ACCESS_KEY || 'minioadmin';

function signMetaBody(payload: unknown): { raw: string; sig: string } {
  const raw = JSON.stringify(payload);
  const sig = `sha256=${createHmac('sha256', META_SECRET).update(raw).digest('hex')}`;
  return { raw, sig };
}

async function makeUniqueReceiptJpeg(seed: number): Promise<Buffer> {
  // Draw distinct geometric color blocks > 120x120 so dHash varies cleanly per seed
  const r = (seed * 53) % 255;
  const g = (seed * 97) % 255;
  const b = (seed * 193) % 255;
  const x = 10 + ((seed * 37) % 180);
  const y = 10 + ((seed * 61) % 180);
  const svg = `
    <svg width="320" height="320" xmlns="http://www.w3.org/2000/svg">
      <rect width="320" height="320" fill="rgb(${r},${g},${b})" />
      <rect x="${x}" y="${y}" width="90" height="70" fill="#ffffff" />
      <circle cx="${300 - x}" cy="${300 - y}" r="42" fill="#101214" />
      <line x1="0" y1="${y}" x2="320" y2="${320 - y}" stroke="#0B7A58" stroke-width="10" />
    </svg>
  `;
  return sharp(Buffer.from(svg)).jpeg({ quality: 88 }).toBuffer();
}

async function waitFor<T>(
  fn: () => Promise<T | null | undefined | false>,
  timeoutMs = 15_000,
  intervalMs = 120,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const val = await fn();
    if (val) return val;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error(`Timed out after ${timeoutMs}ms waiting for condition`);
}

async function ensureMinioBucket(): Promise<void> {
  const s3 = new S3Client({
    region: process.env.S3_REGION,
    endpoint: process.env.S3_ENDPOINT,
    forcePathStyle: true,
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID!,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
    },
  });
  try {
    await s3.send(new HeadBucketCommand({ Bucket: process.env.S3_BUCKET }));
  } catch {
    await s3.send(new CreateBucketCommand({ Bucket: process.env.S3_BUCKET }));
  } finally {
    s3.destroy();
  }
}

describe('Tamam API Full-Stack E2E (Postgres + Redis + MinIO)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let redis: Redis;
  let cryptoService: CryptoService;

  const mediaBuffers = new Map<string, Buffer>();
  const visionBySha = new Map<string, VisionProviderOutput['data']>();

  const sentTexts: Array<{ to: string; body: string; phoneNumberId: string }> = [];
  const sentTemplates: Array<{ to: string; templateName: string; bodyParams: string[] }> = [];

  const mockWhatsApp: Partial<WhatsAppApiClient> = {
    verifyPhoneNumber: vi.fn().mockResolvedValue({
      verifiedName: 'E2E Test Store',
      displayPhoneNumber: '+201000000000',
    }),
    sendTextMessage: vi.fn(async (params) => {
      sentTexts.push({
        to: params.to,
        body: params.body,
        phoneNumberId: params.phoneNumberId,
      });
      return `wamid.out.${randomBytes(4).toString('hex')}`;
    }),
    sendUtilityTemplate: vi.fn(async (params) => {
      sentTemplates.push({
        to: params.to,
        templateName: params.templateName,
        bodyParams: params.bodyParams,
      });
      return `wamid.tpl.${randomBytes(4).toString('hex')}`;
    }),
    downloadMedia: vi.fn(async (params) => {
      const buf = mediaBuffers.get(params.mediaId);
      if (!buf) {
        throw new Error(`Mock media not registered for mediaId=${params.mediaId}`);
      }
      return { buffer: buf, mimeType: 'image/jpeg' };
    }),
  };

  const mockVision: VisionProvider = {
    name: 'mock-e2e-vision',
    extractReceipt: vi.fn(async (buf: Buffer): Promise<VisionProviderOutput> => {
      const sha = createHash('sha256').update(buf).digest('hex');
      const data = visionBySha.get(sha);
      if (!data) {
        throw new Error(`No mock Vision output configured for image sha=${sha}`);
      }
      return {
        provider: 'mock',
        model: 'mock-vision-v1',
        latencyMs: 25,
        estimatedCostMicroUsd: 500,
        data,
      };
    }),
  };

  const runId = randomBytes(4).toString('hex');
  const createdSellerIds: string[] = [];

  beforeAll(async () => {
    await ensureMinioBucket();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(VISION_PROVIDER)
      .useValue(mockVision)
      .overrideProvider(WhatsAppApiClient)
      .useValue(mockWhatsApp)
      .compile();

    app = moduleFixture.createNestApplication({ rawBody: true });
    app.use(cookieParser());
    app.enableCors({ origin: CORS_ORIGIN, credentials: true });
    await app.init();

    prisma = app.get(PrismaService);
    redis = app.get<Redis>('REDIS_CLIENT');
    cryptoService = app.get(CryptoService);
  });

  afterAll(async () => {
    if (prisma && createdSellerIds.length > 0) {
      await prisma.seller.deleteMany({ where: { id: { in: createdSellerIds } } });
    }
    if (app) {
      await app.close();
    }
  });

  it('GET / and GET /health report live Postgres and Redis readiness', async () => {
    await request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect({ service: 'tamam-api', status: 'ok' });

    const health = await request(app.getHttpServer()).get('/health').expect(200);
    expect(health.body.status).toBe('ok');
    expect(health.body.checks).toEqual({ database: 'up', redis: 'up' });
  });

  it('verifies Meta webhook handshake and rejects invalid WhatsApp HMAC signatures with 401', async () => {
    await request(app.getHttpServer())
      .get('/webhooks/whatsapp')
      .query({
        'hub.mode': 'subscribe',
        'hub.verify_token': VERIFY_TOKEN,
        'hub.challenge': 'challenge_ok_123',
      })
      .expect(200)
      .expect('challenge_ok_123');

    await request(app.getHttpServer())
      .post('/webhooks/whatsapp')
      .set('x-hub-signature-256', 'sha256=deadbeef')
      .send({ object: 'whatsapp_business_account', entry: [] })
      .expect(401);
  });

  it('handles deferred OTP signup, multi-seller selection, CSRF origin guard, and logout', async () => {
    const ownerPhone = `010${String(Math.floor(10_000_000 + Math.random() * 89_999_999))}`;
    sentTemplates.length = 0;

    await request(app.getHttpServer())
      .post('/auth/signup')
      .send({
        businessName: `E2E Store ${runId}`,
        ownerPhone,
        ownerName: 'Ahmed Owner',
      })
      .expect(200)
      .expect({ ok: true });

    const otpMsg = sentTemplates.find((t) => t.templateName === 'tamam_otp_login_v1');
    expect(otpMsg?.bodyParams[0]).toMatch(/^\d{6}$/);

    const verifyRes = await request(app.getHttpServer())
      .post('/auth/otp/verify')
      .send({ phone: ownerPhone, code: otpMsg!.bodyParams[0] })
      .expect(200);

    expect(verifyRes.body.ok).toBe(true);
    const seller1Id: string = verifyRes.body.member.seller.id;
    createdSellerIds.push(seller1Id);

    const setCookies = verifyRes.headers['set-cookie'];
    expect(Array.isArray(setCookies) ? setCookies[0] : setCookies).toContain('tamam_session=');
    const sessionCookie = (Array.isArray(setCookies) ? setCookies[0] : setCookies).split(';')[0];

    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', sessionCookie)
      .expect(200)
      .expect((res) => {
        expect(res.body.member.role).toBe(MemberRole.OWNER);
        expect(res.body.member.seller.id).toBe(seller1Id);
      });

    // CSRF Origin check rejects mismatched origins on mutating requests
    await request(app.getHttpServer())
      .patch('/settings')
      .set('Cookie', sessionCookie)
      .set('Origin', 'https://evil.example')
      .send({ businessName: 'Hijacked' })
      .expect(403);

    // Valid Origin succeeds
    await request(app.getHttpServer())
      .patch('/settings')
      .set('Cookie', sessionCookie)
      .set('Origin', CORS_ORIGIN)
      .send({ retentionDays: 30 })
      .expect(200)
      .expect((res) => {
        expect(res.body.retentionDays).toBe(30);
      });

    // Multi-seller selection: add same phone as MODERATOR on a second seller
    const normalizedPhone = verifyRes.body.member.phone;
    const seller2 = await prisma.seller.create({
      data: {
        businessName: `Second Store ${runId}`,
        ownerPhone: `+2011${String(Math.floor(10_000_000 + Math.random() * 89_999_999))}`,
        evidenceSecretHash: createHash('sha256').update(`legacy_${runId}_2`).digest('hex'),
        members: {
          create: { name: 'Ahmed Mod', phone: normalizedPhone, role: MemberRole.MODERATOR },
        },
      },
    });
    createdSellerIds.push(seller2.id);

    // Clear 60s phone rate-limit key so second OTP can be requested immediately in test
    await redis.del(`otp:rl:1m:${normalizedPhone}`);
    sentTemplates.length = 0;

    await request(app.getHttpServer())
      .post('/auth/otp/request')
      .send({ phone: ownerPhone })
      .expect(200);

    const otp2 = sentTemplates.find((t) => t.templateName === 'tamam_otp_login_v1')!.bodyParams[0];
    const multiRes = await request(app.getHttpServer())
      .post('/auth/otp/verify')
      .send({ phone: ownerPhone, code: otp2 })
      .expect(200);

    expect(multiRes.body.requiresSelection).toBe(true);
    expect(multiRes.body.sellers).toHaveLength(2);

    const pickRes = await request(app.getHttpServer())
      .post('/auth/otp/verify')
      .send({ selectionToken: multiRes.body.selectionToken, sellerId: seller2.id })
      .expect(200);
    expect(pickRes.body.member.seller.id).toBe(seller2.id);
    expect(pickRes.body.member.role).toBe(MemberRole.MODERATOR);

    await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Cookie', sessionCookie)
      .set('Origin', CORS_ORIGIN)
      .expect(200);

    await request(app.getHttpServer()).get('/auth/me').set('Cookie', sessionCookie).expect(401);
  });

  it('reconciles CONFIRMED, WAITING->CONFIRMED, 24h UNMATCHED recovery, SUSPICIOUS, SUPERSEDED, REJECTED, device vs legacy auth, FORWARD, COEXISTENCE & dashboard APIs', async () => {
    const legacySecret = `legacy_secret_${runId}`;
    const ownerPhone = `+2010${String(Math.floor(10_000_000 + Math.random() * 89_999_999))}`;
    const dedicatedPhoneNumberId = `pn_ded_${runId}`;
    const coexistencePhoneNumberId = `pn_coex_${runId}`;

    const seller = await prisma.seller.create({
      data: {
        businessName: `Main Reconciliation Store ${runId}`,
        ownerPhone,
        evidenceSecretHash: createHash('sha256').update(legacySecret).digest('hex'),
        waitingDebounceMs: 200,
        members: {
          create: { name: 'Main Owner', phone: ownerPhone, role: MemberRole.OWNER },
        },
        channels: {
          create: [
            {
              type: ChannelType.WHATSAPP_DEDICATED,
              phoneNumberId: dedicatedPhoneNumberId,
              encryptedToken: cryptoService.encrypt('ded_token_123'),
              isActive: true,
            },
            {
              type: ChannelType.WHATSAPP_COEXISTENCE,
              phoneNumberId: coexistencePhoneNumberId,
              encryptedToken: cryptoService.encrypt('coex_token_123'),
              isActive: true,
            },
            {
              type: ChannelType.WHATSAPP_FORWARD,
              isActive: true,
            },
          ],
        },
      },
    });
    createdSellerIds.push(seller.id);

    // Sign in as OWNER to get session cookie
    sentTemplates.length = 0;
    await request(app.getHttpServer())
      .post('/auth/otp/request')
      .send({ phone: ownerPhone })
      .expect(200);
    const otp = sentTemplates.find((t) => t.templateName === 'tamam_otp_login_v1')!.bodyParams[0];
    const loginRes = await request(app.getHttpServer())
      .post('/auth/otp/verify')
      .send({ phone: ownerPhone, code: otp })
      .expect(200);
    const ownerCookie = (
      Array.isArray(loginRes.headers['set-cookie'])
        ? loginRes.headers['set-cookie'][0]
        : loginRes.headers['set-cookie']
    ).split(';')[0];

    // 1) Register Android device & test device token vs legacy secret auth
    const devRes = await request(app.getHttpServer())
      .post('/devices/register')
      .set('Cookie', ownerCookie)
      .set('Origin', CORS_ORIGIN)
      .send({ deviceLabel: 'Shop-Pixel', appVersion: '1.2.0' })
      .expect(201);
    const deviceId: string = devRes.body.device.id;
    const deviceToken: string = devRes.body.token;

    // Wrong token with deviceId -> 401
    await request(app.getHttpServer())
      .post(`/devices/${seller.id}/heartbeat`)
      .set('Authorization', `Bearer ${legacySecret}`)
      .send({ deviceId, deviceLabel: 'Shop-Pixel', appVersion: '1.2.0' })
      .expect(401);

    // Valid device token -> 201
    await request(app.getHttpServer())
      .post(`/devices/${seller.id}/heartbeat`)
      .set('Authorization', `Bearer ${deviceToken}`)
      .send({ deviceId, deviceLabel: 'Shop-Pixel', appVersion: '1.2.0' })
      .expect(201);

    // 2) Happy-path CONFIRMED (Evidence arrives via device token -> WhatsApp receipt arrives -> CONFIRMED)
    const nowIso = new Date().toISOString();
    const nowCairoLocal = DateTime.now().setZone('Africa/Cairo').toFormat('yyyy-MM-dd HH:mm');
    const ref1 = `IPN${runId.toUpperCase()}01`;
    await request(app.getHttpServer())
      .post(`/webhooks/evidence/${seller.id}`)
      .set('Authorization', `Bearer ${deviceToken}`)
      .set('x-device-id', deviceId)
      .send({
        source: 'ANDROID_NOTIF',
        senderApp: 'InstaPay',
        rawText: `تم استلام مبلغ 1,250.00 جنيه عبر InstaPay من Karim Ali رقم مرجعي ${ref1}`,
        receivedAt: nowIso,
      })
      .expect(202);

    await waitFor(() =>
      prisma.evidence.findFirst({ where: { sellerId: seller.id, parsedRef: ref1 } }),
    );

    const img1 = await makeUniqueReceiptJpeg(11);
    const sha1 = createHash('sha256').update(img1).digest('hex');
    mediaBuffers.set('media_confirm_1', img1);
    visionBySha.set(sha1, {
      isPaymentReceipt: true,
      isReadable: true,
      receiptConfidence: 0.98,
      amountEgp: '1250.00',
      reference: ref1,
      timestampLocal: nowCairoLocal,
      senderName: 'Karim Ali',
      paymentMethod: PaymentMethod.INSTAPAY,
      visualAnomalies: [],
    });

    const buyer1 = '201011112222';
    const wamid1 = `wamid.c1.${runId}`;
    const waPayload1 = {
      object: 'whatsapp_business_account',
      entry: [
        {
          changes: [
            {
              field: 'messages',
              value: {
                metadata: { phone_number_id: dedicatedPhoneNumberId },
                contacts: [{ wa_id: buyer1, profile: { name: 'Karim Ali' } }],
                messages: [
                  {
                    id: wamid1,
                    from: buyer1,
                    timestamp: String(Math.floor(Date.now() / 1000)),
                    type: 'image',
                    image: { id: 'media_confirm_1', mime_type: 'image/jpeg' },
                  },
                ],
              },
            },
          ],
        },
      ],
    };
    const signed1 = signMetaBody(waPayload1);
    sentTexts.length = 0;

    await request(app.getHttpServer())
      .post('/webhooks/whatsapp')
      .set('Content-Type', 'application/json')
      .set('x-hub-signature-256', signed1.sig)
      .send(signed1.raw)
      .expect(200);

    const confirmedProof = await waitFor(async () => {
      const p = await prisma.proof.findUnique({ where: { channelMessageId: wamid1 } });
      return p?.status === ProofStatus.CONFIRMED ? p : null;
    });
    expect(confirmedProof.extractedAmountPiasters).toBe(125000n);

    // 3) 10-minute SUPERSEDED buyer retry (same buyer re-sends identical image -> SUPERSEDED)
    const wamidRetry = `wamid.retry.${runId}`;
    const waRetry = {
      object: 'whatsapp_business_account',
      entry: [
        {
          changes: [
            {
              field: 'messages',
              value: {
                metadata: { phone_number_id: dedicatedPhoneNumberId },
                contacts: [{ wa_id: buyer1, profile: { name: 'Karim Ali' } }],
                messages: [
                  {
                    id: wamidRetry,
                    from: buyer1,
                    timestamp: String(Math.floor(Date.now() / 1000)),
                    type: 'image',
                    image: { id: 'media_confirm_1', mime_type: 'image/jpeg' },
                  },
                ],
              },
            },
          ],
        },
      ],
    };
    const signedRetry = signMetaBody(waRetry);
    await request(app.getHttpServer())
      .post('/webhooks/whatsapp')
      .set('Content-Type', 'application/json')
      .set('x-hub-signature-256', signedRetry.sig)
      .send(signedRetry.raw)
      .expect(200);

    await waitFor(async () => {
      const p = await prisma.proof.findUnique({ where: { channelMessageId: wamidRetry } });
      return p?.status === ProofStatus.SUPERSEDED ? p : null;
    });

    // 4) SUSPICIOUS duplicate ref from a DIFFERENT buyer (new image reusing ref1)
    const imgDupRef = await makeUniqueReceiptJpeg(22);
    const shaDupRef = createHash('sha256').update(imgDupRef).digest('hex');
    mediaBuffers.set('media_dupref', imgDupRef);
    visionBySha.set(shaDupRef, {
      isPaymentReceipt: true,
      isReadable: true,
      receiptConfidence: 0.95,
      amountEgp: '1250.00',
      reference: ref1,
      timestampLocal: nowCairoLocal,
      senderName: 'Other Buyer',
      paymentMethod: PaymentMethod.INSTAPAY,
      visualAnomalies: [],
    });

    const buyerFraud = '201099998888';
    const wamidSus = `wamid.sus.${runId}`;
    const waSus = {
      object: 'whatsapp_business_account',
      entry: [
        {
          changes: [
            {
              field: 'messages',
              value: {
                metadata: { phone_number_id: dedicatedPhoneNumberId },
                contacts: [{ wa_id: buyerFraud, profile: { name: 'Other Buyer' } }],
                messages: [
                  {
                    id: wamidSus,
                    from: buyerFraud,
                    timestamp: String(Math.floor(Date.now() / 1000)),
                    type: 'image',
                    image: { id: 'media_dupref', mime_type: 'image/jpeg' },
                  },
                ],
              },
            },
          ],
        },
      ],
    };
    const signedSus = signMetaBody(waSus);
    await request(app.getHttpServer())
      .post('/webhooks/whatsapp')
      .set('Content-Type', 'application/json')
      .set('x-hub-signature-256', signedSus.sig)
      .send(signedSus.raw)
      .expect(200);

    const susProof = await waitFor(async () => {
      const p = await prisma.proof.findUnique({ where: { channelMessageId: wamidSus } });
      return p?.status === ProofStatus.SUSPICIOUS ? p : null;
    });
    expect(susProof.statusReason).toBe('DUPLICATE_REF');

    // Manual dashboard REJECT with isFraud: true (and trustScore floor check)
    await prisma.customer.update({
      where: { id: susProof.customerId! },
      data: { trustScore: 10 },
    });
    await request(app.getHttpServer())
      .post(`/proofs/${susProof.id}/reject`)
      .set('Cookie', ownerCookie)
      .set('Origin', CORS_ORIGIN)
      .send({ isFraud: true, note: 'Reused ref screenshot' })
      .expect(201);

    const rejectedCustomer = await prisma.customer.findUnique({
      where: { id: susProof.customerId! },
    });
    expect(rejectedCustomer?.trustScore).toBe(0);

    // 5) Delayed evidence WAITING -> CONFIRMED (using legacy secret auth without deviceId)
    const refWait = `VFC${runId.toUpperCase()}02`;
    const imgWait = await makeUniqueReceiptJpeg(33);
    const shaWait = createHash('sha256').update(imgWait).digest('hex');
    mediaBuffers.set('media_wait', imgWait);
    visionBySha.set(shaWait, {
      isPaymentReceipt: true,
      isReadable: true,
      receiptConfidence: 0.96,
      amountEgp: '650.00',
      reference: refWait,
      timestampLocal: nowCairoLocal,
      senderName: 'Mona Tarek',
      paymentMethod: PaymentMethod.VODAFONE_CASH,
      visualAnomalies: [],
    });

    const wamidWait = `wamid.wait.${runId}`;
    const waWait = {
      object: 'whatsapp_business_account',
      entry: [
        {
          changes: [
            {
              field: 'messages',
              value: {
                metadata: { phone_number_id: dedicatedPhoneNumberId },
                contacts: [{ wa_id: '201022223333', profile: { name: 'Mona Tarek' } }],
                messages: [
                  {
                    id: wamidWait,
                    from: '201022223333',
                    timestamp: String(Math.floor(Date.now() / 1000)),
                    type: 'image',
                    image: { id: 'media_wait', mime_type: 'image/jpeg' },
                  },
                ],
              },
            },
          ],
        },
      ],
    };
    const signedWait = signMetaBody(waWait);
    await request(app.getHttpServer())
      .post('/webhooks/whatsapp')
      .set('Content-Type', 'application/json')
      .set('x-hub-signature-256', signedWait.sig)
      .send(signedWait.raw)
      .expect(200);

    await waitFor(async () => {
      const p = await prisma.proof.findUnique({ where: { channelMessageId: wamidWait } });
      return p?.status === ProofStatus.WAITING ? p : null;
    });

    // Now send matching SMS via legacy secret
    await request(app.getHttpServer())
      .post(`/webhooks/evidence/${seller.id}`)
      .set('Authorization', `Bearer ${legacySecret}`)
      .send({
        source: 'SMS_FORWARD',
        senderApp: 'VF-Cash',
        rawText: `تم استلام مبلغ 650.00 جنيه من 01022223333 رقم العملية ${refWait}`,
        receivedAt: new Date().toISOString(),
      })
      .expect(202);

    await waitFor(async () => {
      const p = await prisma.proof.findUnique({ where: { channelMessageId: wamidWait } });
      return p?.status === ProofStatus.CONFIRMED ? p : null;
    });

    // 6) 24h UNMATCHED recovery when delayed SMS arrives with matching ref
    const refRecover = `CIB${runId.toUpperCase()}03`;
    const unmatchedProof = await prisma.proof.create({
      data: {
        sellerId: seller.id,
        channelMessageId: `wamid.unmatched.${runId}`,
        imageSha256: `sha_unmatched_${runId}`,
        extractedAmountPiasters: 42000n,
        extractedRef: refRecover,
        extractedTime: new Date(Date.now() - 2 * 3600 * 1000),
        extractedMethod: PaymentMethod.BANK_TRANSFER,
        extractionConfidence: 0.97,
        status: ProofStatus.UNMATCHED,
        statusReason: 'EVIDENCE_TIMEOUT',
      },
    });

    await request(app.getHttpServer())
      .post(`/webhooks/evidence/${seller.id}`)
      .set('Authorization', `Bearer ${legacySecret}`)
      .send({
        source: 'SMS_FORWARD',
        senderApp: 'CIB',
        rawText: `CIB: Account credited with EGP 420.00 Ref ${refRecover}`,
        receivedAt: new Date().toISOString(),
      })
      .expect(202);

    await waitFor(async () => {
      const p = await prisma.proof.findUnique({ where: { id: unmatchedProof.id } });
      return p?.status === ProofStatus.CONFIRMED ? p : null;
    });

    // 7) WHATSAPP_FORWARD channel ingestion
    const refFwd = `FWD${runId.toUpperCase()}04`;
    const imgFwd = await makeUniqueReceiptJpeg(44);
    const shaFwd = createHash('sha256').update(imgFwd).digest('hex');
    mediaBuffers.set('media_fwd', imgFwd);
    visionBySha.set(shaFwd, {
      isPaymentReceipt: true,
      isReadable: true,
      receiptConfidence: 0.94,
      amountEgp: '300.00',
      reference: refFwd,
      timestampLocal: nowCairoLocal,
      senderName: 'Omar Forward',
      paymentMethod: PaymentMethod.INSTAPAY,
      visualAnomalies: [],
    });

    const wamidFwd = `wamid.fwd.${runId}`;
    const waFwd = {
      object: 'whatsapp_business_account',
      entry: [
        {
          changes: [
            {
              field: 'messages',
              value: {
                metadata: { phone_number_id: ALERT_PHONE_ID },
                messages: [
                  {
                    id: wamidFwd,
                    from: ownerPhone.replace(/^\+/, ''),
                    timestamp: String(Math.floor(Date.now() / 1000)),
                    type: 'image',
                    image: {
                      id: 'media_fwd',
                      mime_type: 'image/jpeg',
                      caption: 'Customer 01055556666',
                    },
                  },
                ],
              },
            },
          ],
        },
      ],
    };
    const signedFwd = signMetaBody(waFwd);
    await request(app.getHttpServer())
      .post('/webhooks/whatsapp')
      .set('Content-Type', 'application/json')
      .set('x-hub-signature-256', signedFwd.sig)
      .send(signedFwd.raw)
      .expect(200);

    const fwdProof = await waitFor(() =>
      prisma.proof.findUnique({ where: { channelMessageId: wamidFwd } }),
    );
    expect(fwdProof.isForwarded).toBe(true);
    expect(fwdProof.replyToPhone).toBe(ownerPhone);

    // 8) WHATSAPP_COEXISTENCE echo sets 15m Redis suppression key
    const coexCustomer = '201077778888';
    const waEcho = {
      object: 'whatsapp_business_account',
      entry: [
        {
          changes: [
            {
              field: 'smb_message_echoes',
              value: {
                metadata: { phone_number_id: coexistencePhoneNumberId },
                message_echoes: [
                  {
                    id: `wamid.echo.${runId}`,
                    from: '201000000000',
                    to: coexCustomer,
                    timestamp: String(Math.floor(Date.now() / 1000)),
                    type: 'text',
                  },
                ],
              },
            },
          ],
        },
      ],
    };
    const signedEcho = signMetaBody(waEcho);
    await request(app.getHttpServer())
      .post('/webhooks/whatsapp')
      .set('Content-Type', 'application/json')
      .set('x-hub-signature-256', signedEcho.sig)
      .send(signedEcho.raw)
      .expect(200);

    const echoKey = await redis.get(`coexistence:echo:${seller.id}:+${coexCustomer}`);
    expect(echoKey).toBe('1');

    // 9) Dashboard routes: /proofs, /proofs/:id (signed MinIO URL), /summary/daily, /evidence, /audit-logs, /billing/usage
    const listRes = await request(app.getHttpServer())
      .get('/proofs')
      .set('Cookie', ownerCookie)
      .expect(200);
    expect(listRes.body.items.length).toBeGreaterThanOrEqual(4);

    const detailRes = await request(app.getHttpServer())
      .get(`/proofs/${confirmedProof.id}`)
      .set('Cookie', ownerCookie)
      .expect(200);
    expect(detailRes.body.proof.imageUrl).toContain(process.env.S3_BUCKET);
    expect(detailRes.body.proof.status).toBe('CONFIRMED');

    const summaryRes = await request(app.getHttpServer())
      .get('/summary/daily')
      .set('Cookie', ownerCookie)
      .expect(200);
    // 1250 + 650 + 420 = 2320.00 EGP = 232000 piasters
    expect(summaryRes.body.confirmedAmountPiasters).toBe('232000');

    const auditRes = await request(app.getHttpServer())
      .get('/audit-logs?limit=20')
      .set('Cookie', ownerCookie)
      .expect(200);
    expect(auditRes.body.items.length).toBeGreaterThan(0);

    const usageRes = await request(app.getHttpServer())
      .get('/billing/usage')
      .set('Cookie', ownerCookie)
      .expect(200);
    expect(usageRes.body.usage.proofCount).toBeGreaterThanOrEqual(3);
  });
});
