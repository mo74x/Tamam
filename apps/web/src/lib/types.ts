export type UiLang = 'ar' | 'en';
export type UiTheme = 'light' | 'dark';

export type MemberRole = 'OWNER' | 'MODERATOR';
export type PlanTier = 'STARTER' | 'GROWTH' | 'PRO';
export type ProofStatus =
  | 'PROCESSING'
  | 'WAITING'
  | 'CONFIRMED'
  | 'SUSPICIOUS'
  | 'UNMATCHED'
  | 'REJECTED'
  | 'SUPERSEDED';
export type PaymentMethod =
  | 'INSTAPAY'
  | 'VODAFONE_CASH'
  | 'ORANGE_CASH'
  | 'ETISALAT_CASH'
  | 'WE_PAY'
  | 'BANK_TRANSFER'
  | 'UNKNOWN';
export type ChannelType =
  | 'WHATSAPP_FORWARD'
  | 'WHATSAPP_DEDICATED'
  | 'WHATSAPP_COEXISTENCE';
export type EvidenceSource = 'ANDROID_NOTIF' | 'SMS_FORWARD' | 'MANUAL_PASTE' | 'EMAIL';

export interface SessionSeller {
  id: string;
  businessName: string;
  ownerPhone: string;
  plan: PlanTier;
}

export interface SessionMember {
  id: string;
  name: string;
  phone: string;
  role: MemberRole;
  seller: SessionSeller;
}

export interface SellerChoice {
  id: string;
  businessName: string;
  role: MemberRole;
}

export type VerifyOtpResponse =
  | {
      requiresSelection: true;
      selectionToken: string;
      sellers: SellerChoice[];
    }
  | {
      requiresSelection?: false;
      ok: true;
      member: SessionMember;
    };

export interface ProofCustomerSummary {
  id: string;
  phone: string;
  displayName: string | null;
  trustScore: number;
}

export interface ProofMatchSummary {
  id: string;
  score: number;
  decidedBy: string;
  evidenceId: string;
  createdAt: string;
}

export interface ProofListItem {
  id: string;
  status: ProofStatus;
  statusReason: string | null;
  isForwarded: boolean;
  replyToPhone: string | null;
  extractedAmountPiasters: string | null;
  extractedRef: string | null;
  extractedTime: string | null;
  extractedSender: string | null;
  extractedMethod: PaymentMethod | null;
  extractionConfidence: number | null;
  createdAt: string;
  expiresAt: string | null;
  customer: ProofCustomerSummary | null;
  match: ProofMatchSummary | null;
}

export interface ProofListResponse {
  items: ProofListItem[];
  nextCursor: string | null;
}

export interface EvidenceRecord {
  id: string;
  source: EvidenceSource;
  senderApp: string | null;
  rawText: string | null;
  parsedAmountPiasters: string | null;
  parsedRef: string | null;
  parsedTime: string | null;
  parsedSender: string | null;
  parserName: string;
  parseConfidence?: number;
  claimedByProofId?: string | null;
  receivedAt: string;
}

export interface ProofDetailMatch {
  id: string;
  score: number;
  reasons: unknown;
  decidedBy: string;
  note: string | null;
  createdAt: string;
  evidence: EvidenceRecord;
}

export interface ProofDetail {
  id: string;
  status: ProofStatus;
  statusReason: string | null;
  isForwarded: boolean;
  replyToPhone: string | null;
  imageUrl: string | null;
  extractedAmountPiasters: string | null;
  extractedRef: string | null;
  extractedTime: string | null;
  extractedSender: string | null;
  extractedMethod: PaymentMethod | null;
  extractionConfidence: number | null;
  createdAt: string;
  expiresAt: string | null;
  customer: ProofCustomerSummary | null;
  match: ProofDetailMatch | null;
}

export interface ProofDetailResponse {
  proof: ProofDetail;
  candidates: EvidenceRecord[];
}

export interface EvidenceListResponse {
  items: EvidenceRecord[];
  nextCursor: string | null;
}

export interface DeviceStatusItem {
  id: string;
  deviceLabel: string;
  lastHeartbeatAt: string | null;
  offlineAlerted: boolean;
}

export interface DailySummaryResponse {
  date: string;
  counts: Record<string, number>;
  confirmedAmountPiasters: string;
  devices: DeviceStatusItem[];
}

export interface RegisteredDevice extends DeviceStatusItem {
  appVersion: string;
  createdAt: string;
  hasToken: boolean;
}

export interface ChannelItem {
  id: string;
  type: ChannelType;
  phoneNumberId: string | null;
  wabaId: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface SellerReplyTemplates {
  waiting: string;
  confirmed: string;
  waitingLonger: string;
  suspicious: string;
  unreadable: string;
}

export interface SellerSettings {
  id: string;
  businessName: string;
  ownerPhone: string;
  plan: PlanTier;
  matchWindowBeforeMs: number;
  matchWindowAfterMs: number;
  waitingDebounceMs: number;
  retentionDays: number;
  replyTemplates: Partial<SellerReplyTemplates> | null;
  createdAt?: string;
}

export interface TeamMemberItem {
  id: string;
  name: string;
  phone: string;
  role: MemberRole;
  isActive: boolean;
  createdAt: string;
}

export interface BillingUsageResponse {
  plan: PlanTier;
  monthKey: string;
  usage: {
    proofCount: number;
    visionCalls: number;
    llmFallbackCalls: number;
    visionCostMicroUsd: number;
    templateAlertsSent: number;
    quotaWarningSent: boolean;
    quotaAlertSent: boolean;
  };
  limits: {
    proofs: number;
    visionCalls: number;
    llmFallbackCalls: number;
    templateAlerts: number;
  };
}

export type AuditEntityType =
  | 'PROOF'
  | 'EVIDENCE'
  | 'MATCH'
  | 'DEVICE'
  | 'SELLER'
  | 'TEAM_MEMBER'
  | 'BILLING';

export interface AuditLogItem {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  actorType: string;
  actorId: string | null;
  payload: unknown;
  createdAt: string;
}

export interface AuditLogListResponse {
  items: AuditLogItem[];
  nextCursor: string | null;
}
