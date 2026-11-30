import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  apiFetch,
  buildProofsExportUrl,
  extractErrorMessage,
  getApiInternalUrl,
  serverApiRequest,
} from './api';
import {
  AUDIT_ACTION_LABELS_AR,
  AUDIT_ACTION_LABELS_EN,
  egpToPiastersString,
  EVIDENCE_SOURCE_LABELS,
  EVIDENCE_SOURCE_LABELS_EN,
  formatEgpFromPiasters,
  isDeviceOnline,
  normalizeDigits,
  ROLE_LABELS,
  ROLE_LABELS_EN,
} from './format';

describe('format helpers', () => {
  it('formats integer piasters strings and BigInt values accurately without float loss', () => {
    expect(formatEgpFromPiasters('125050')).toBe('1,250.50 ج.م');
    expect(formatEgpFromPiasters(10000n)).toBe('100.00 ج.م');
    expect(formatEgpFromPiasters('0')).toBe('0.00 ج.م');
    expect(formatEgpFromPiasters('5', { showCurrency: false })).toBe('0.05');
    // Exceeds Number.MAX_SAFE_INTEGER (9007199254740991)
    expect(formatEgpFromPiasters('900719925474099399', { showCurrency: false })).toBe(
      '9,007,199,254,740,993.99',
    );
    expect(formatEgpFromPiasters(null)).toBe('غير محدد');
    expect(formatEgpFromPiasters('not-a-number')).toBe('غير محدد');
  });

  it('converts EGP user input (including Arabic-Indic digits) into exact piasters strings', () => {
    expect(egpToPiastersString('1250')).toBe('125000');
    expect(egpToPiastersString('1,250.5')).toBe('125050');
    expect(egpToPiastersString('1250.05')).toBe('125005');
    expect(egpToPiastersString('١٢٥٠٫٧٥')).toBe('125075');
    expect(egpToPiastersString('0')).toBeNull();
    expect(egpToPiastersString('0.00')).toBeNull();
    expect(egpToPiastersString('-10')).toBeNull();
    expect(egpToPiastersString('10.123')).toBeNull();
    expect(egpToPiastersString('abc')).toBeNull();
  });

  it('normalizes Arabic-Indic digits', () => {
    expect(normalizeDigits('٠١٠١٢٣٤٥٦٧٨')).toBe('01012345678');
  });

  it('computes device online state based on heartbeat window and alert flag', () => {
    const now = Date.parse('2026-11-29T10:00:00.000Z');
    expect(isDeviceOnline('2026-11-29T09:45:00.000Z', false, now)).toBe(true);
    expect(isDeviceOnline('2026-11-29T09:10:00.000Z', false, now)).toBe(false);
    expect(isDeviceOnline('2026-11-29T09:59:00.000Z', true, now)).toBe(false);
    expect(isDeviceOnline(null, false, now)).toBe(false);
  });

  it('aligns EvidenceSource, MemberRole, English currency, and AuditLog labels with Prisma enums', () => {
    expect(Object.keys(EVIDENCE_SOURCE_LABELS).sort()).toEqual([
      'ANDROID_NOTIF',
      'EMAIL',
      'MANUAL_PASTE',
      'SMS_FORWARD',
    ]);
    expect(Object.keys(EVIDENCE_SOURCE_LABELS_EN).sort()).toEqual([
      'ANDROID_NOTIF',
      'EMAIL',
      'MANUAL_PASTE',
      'SMS_FORWARD',
    ]);
    expect(Object.keys(ROLE_LABELS).sort()).toEqual(['MODERATOR', 'OWNER']);
    expect(Object.keys(ROLE_LABELS_EN).sort()).toEqual(['MODERATOR', 'OWNER']);
    expect(formatEgpFromPiasters('125050', { lang: 'en' })).toBe('1,250.50 EGP');
    expect(formatEgpFromPiasters(null, { lang: 'en' })).toBe('Unspecified');
    expect(AUDIT_ACTION_LABELS_AR.MANUAL_OVERRIDE_CONFIRM).toBeTruthy();
    expect(AUDIT_ACTION_LABELS_EN.MANUAL_OVERRIDE_CONFIRM).toBeTruthy();
  });
});

describe('API client (CSR & SSR)', () => {
  const originalInternalUrl = process.env.API_INTERNAL_URL;

  afterEach(() => {
    if (originalInternalUrl === undefined) {
      delete process.env.API_INTERNAL_URL;
    } else {
      process.env.API_INTERNAL_URL = originalInternalUrl;
    }
  });

  it('browser apiFetch routes through /api/* with credentials include', async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const data = await apiFetch<{ ok: true }>(
      '/auth/otp/request',
      { method: 'POST', body: JSON.stringify({ phone: '01012345678' }) },
      mockFetch,
    );

    expect(data).toEqual({ ok: true });
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe('/api/auth/otp/request');
    expect(init?.credentials).toBe('include');
    expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json');
  });

  it('browser apiFetch does not double-prefix /api/*', async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ items: [], nextCursor: null }), { status: 200 }),
    );

    await apiFetch('/api/proofs?status=WAITING', {}, mockFetch);
    expect(mockFetch.mock.calls[0][0]).toBe('/api/proofs?status=WAITING');
  });

  it('SSR serverApiRequest calls API_INTERNAL_URL and forwards Cookie header', async () => {
    process.env.API_INTERNAL_URL = 'http://api.internal:3000/';
    expect(getApiInternalUrl()).toBe('http://api.internal:3000');

    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ member: { id: 'm1' } }), { status: 200 }),
    );

    const res = await serverApiRequest<{ member: { id: string } }>(
      '/auth/me',
      'tamam_session=signed.cookie.value',
      {},
      mockFetch,
    );

    expect(res.member.id).toBe('m1');
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe('http://api.internal:3000/auth/me');
    expect(new Headers(init?.headers).get('cookie')).toBe('tamam_session=signed.cookie.value');
    expect(init?.cache).toBe('no-store');
  });

  it('throws ApiError with extracted backend message on HTTP errors', async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ message: 'Cannot deactivate the last active owner' }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    await expect(apiFetch('/team/member-1', { method: 'DELETE' }, mockFetch)).rejects.toEqual(
      expect.objectContaining({
        name: 'ApiError',
        status: 409,
        message: 'Cannot deactivate the last active owner',
      }),
    );
  });

  it('extracts field errors from Zod flatten payloads', () => {
    expect(
      extractErrorMessage(
        { fieldErrors: { rawText: ['String must contain at least 5 character(s)'] } },
        400,
      ),
    ).toBe('String must contain at least 5 character(s)');
    expect(new ApiError(401, 'Unauthorized').status).toBe(401);
  });

  it('builds CSV export URLs with optional status and Cairo date range filters', () => {
    expect(buildProofsExportUrl()).toBe('/api/proofs/export.csv');
    expect(
      buildProofsExportUrl({
        status: 'CONFIRMED',
        from: '2026-11-01',
        to: '2026-11-30',
      }),
    ).toBe('/api/proofs/export.csv?status=CONFIRMED&from=2026-11-01&to=2026-11-30');
  });
});
