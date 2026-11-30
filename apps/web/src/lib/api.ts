import type {
  AuditLogListResponse,
  BillingUsageResponse,
  ChannelItem,
  ChannelType,
  DailySummaryResponse,
  EvidenceListResponse,
  MemberRole,
  ProofDetailResponse,
  ProofListResponse,
  ProofStatus,
  RegisteredDevice,
  SellerReplyTemplates,
  SellerSettings,
  SessionMember,
  TeamMemberItem,
  VerifyOtpResponse,
} from './types';

export class ApiError extends Error {
  readonly status: number;
  readonly details: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export function getApiInternalUrl(): string {
  return (process.env.API_INTERNAL_URL || 'http://localhost:3000').replace(/\/$/, '');
}

export function extractErrorMessage(payload: unknown, fallbackStatus: number): string {
  if (typeof payload === 'string' && payload.trim().length > 0) {
    return payload.trim();
  }
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    if (typeof obj.message === 'string' && obj.message.trim().length > 0) {
      return obj.message;
    }
    if (Array.isArray(obj.message) && obj.message.length > 0) {
      return obj.message.map(String).join(' — ');
    }
    if (obj.fieldErrors && typeof obj.fieldErrors === 'object') {
      const firstField = Object.values(obj.fieldErrors as Record<string, unknown>).find(
        (v) => Array.isArray(v) && v.length > 0,
      ) as string[] | undefined;
      if (firstField?.[0]) return firstField[0];
    }
  }
  return `حدث خطأ في الطلب (${fallbackStatus})`;
}

export async function parseApiResponse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!res.ok) {
    throw new ApiError(res.status, extractErrorMessage(parsed, res.status), parsed);
  }

  return parsed as T;
}

/**
 * Browser-side same-origin fetch through Next.js /api/* rewrites.
 * Sends the HttpOnly tamam_session cookie automatically.
 */
export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
  fetchImpl: typeof fetch = fetch,
): Promise<T> {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  const url = normalized.startsWith('/api/') ? normalized : `/api${normalized}`;

  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetchImpl(url, {
    ...init,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });

  return parseApiResponse<T>(res);
}

/**
 * Pure server-side request helper that forwards the incoming Cookie header to API_INTERNAL_URL.
 */
export async function serverApiRequest<T>(
  path: string,
  cookieHeader: string | undefined,
  init: RequestInit = {},
  fetchImpl: typeof fetch = fetch,
): Promise<T> {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  const url = `${getApiInternalUrl()}${normalized}`;

  const headers = new Headers(init.headers);
  if (cookieHeader) {
    headers.set('cookie', cookieHeader);
  }
  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetchImpl(url, {
    ...init,
    headers,
    cache: 'no-store',
    signal: init.signal ?? AbortSignal.timeout(4000),
  });

  return parseApiResponse<T>(res);
}

export function buildProofsExportUrl(params?: {
  status?: ProofStatus | '';
  from?: string;
  to?: string;
}): string {
  const qs = new URLSearchParams();
  if (params?.status) qs.set('status', params.status);
  if (params?.from) qs.set('from', params.from);
  if (params?.to) qs.set('to', params.to);
  const query = qs.toString();
  return `/api/proofs/export.csv${query ? `?${query}` : ''}`;
}

export const clientApi = {
  // Auth
  signup(input: { businessName: string; ownerPhone: string; ownerName: string }) {
    return apiFetch<{ ok: true }>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  requestOtp(phone: string) {
    return apiFetch<{ ok: true }>('/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({ phone }),
    });
  },
  verifyOtp(input: {
    phone?: string;
    code?: string;
    selectionToken?: string;
    sellerId?: string;
  }) {
    return apiFetch<VerifyOtpResponse>('/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  getMe() {
    return apiFetch<{ member: SessionMember }>('/auth/me');
  },
  logout() {
    return apiFetch<{ ok: true }>('/auth/logout', { method: 'POST' });
  },

  // Dashboard
  getDailySummary() {
    return apiFetch<DailySummaryResponse>('/summary/daily');
  },
  listProofs(params?: {
    status?: ProofStatus | '';
    from?: string;
    to?: string;
    cursor?: string;
    limit?: number;
  }) {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    if (params?.cursor) qs.set('cursor', params.cursor);
    if (params?.limit) qs.set('limit', String(params.limit));
    const query = qs.toString();
    return apiFetch<ProofListResponse>(`/proofs${query ? `?${query}` : ''}`);
  },
  getProofDetail(id: string) {
    return apiFetch<ProofDetailResponse>(`/proofs/${encodeURIComponent(id)}`);
  },
  confirmProof(
    id: string,
    input: { evidenceId?: string; manualAmountPiasters?: string; note?: string },
  ) {
    return apiFetch<{ ok: true; status: 'CONFIRMED' }>(`/proofs/${encodeURIComponent(id)}/confirm`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  rejectProof(id: string, input: { isFraud?: boolean; note?: string }) {
    return apiFetch<{ ok: true; status: 'REJECTED' }>(`/proofs/${encodeURIComponent(id)}/reject`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  listEvidence(params?: { claimed?: boolean; cursor?: string; limit?: number }) {
    const qs = new URLSearchParams();
    if (params?.claimed !== undefined) qs.set('claimed', String(params.claimed));
    if (params?.cursor) qs.set('cursor', params.cursor);
    if (params?.limit) qs.set('limit', String(params.limit));
    const query = qs.toString();
    return apiFetch<EvidenceListResponse>(`/evidence${query ? `?${query}` : ''}`);
  },
  ingestManualEvidence(input: { rawText: string; receivedAt?: string }) {
    return apiFetch<{ accepted: boolean; dedupeHash?: string; reason?: string }>('/evidence', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  // Onboarding: channels, devices, synthetic test
  listChannels() {
    return apiFetch<ChannelItem[]>('/channels');
  },
  createChannel(input: {
    type: ChannelType;
    phoneNumberId?: string;
    wabaId?: string;
    accessToken?: string;
  }) {
    return apiFetch<ChannelItem>('/channels', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  deleteChannel(id: string) {
    return apiFetch<{ ok: true }>(`/channels/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
  listDevices() {
    return apiFetch<RegisteredDevice[]>('/devices');
  },
  registerDevice(input: { deviceLabel: string; appVersion?: string }) {
    return apiFetch<{ device: RegisteredDevice; token: string }>('/devices/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  deleteDevice(id: string) {
    return apiFetch<{ ok: true }>(`/devices/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
  runTestRoundtrip() {
    return apiFetch<{ ok: true; proofId: string; evidenceId: string; ref: string }>(
      '/sellers/test-roundtrip',
      { method: 'POST' },
    );
  },

  // Settings, secrets, team, billing
  getSettings() {
    return apiFetch<SellerSettings>('/settings');
  },
  updateSettings(input: {
    businessName?: string;
    matchWindowBeforeMs?: number;
    matchWindowAfterMs?: number;
    waitingDebounceMs?: number;
    retentionDays?: number;
    replyTemplates?: Partial<SellerReplyTemplates>;
  }) {
    return apiFetch<SellerSettings>('/settings', {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },
  rotateEvidenceSecret() {
    return apiFetch<{ ok: true; secret: string }>('/sellers/evidence-secret/rotate', {
      method: 'POST',
    });
  },
  listTeam() {
    return apiFetch<TeamMemberItem[]>('/team');
  },
  addTeamMember(input: { name: string; phone: string; role: MemberRole }) {
    return apiFetch<TeamMemberItem>('/team', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  removeTeamMember(memberId: string) {
    return apiFetch<{ ok: true }>(`/team/${encodeURIComponent(memberId)}`, {
      method: 'DELETE',
    });
  },
  getBillingUsage() {
    return apiFetch<BillingUsageResponse>('/billing/usage');
  },
  listAuditLogs(params?: { entityType?: string; cursor?: string; limit?: number }) {
    const qs = new URLSearchParams();
    if (params?.entityType) qs.set('entityType', params.entityType);
    if (params?.cursor) qs.set('cursor', params.cursor);
    if (params?.limit) qs.set('limit', String(params.limit));
    const query = qs.toString();
    return apiFetch<AuditLogListResponse>(`/audit-logs${query ? `?${query}` : ''}`);
  },
};
