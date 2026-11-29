import type {
  ChannelType,
  EvidenceSource,
  MemberRole,
  PaymentMethod,
  PlanTier,
  ProofStatus,
  SellerReplyTemplates,
  UiLang,
} from './types';

const ARABIC_INDIC_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '٬': ',',
  '٫': '.',
};

export function normalizeDigits(raw: string): string {
  return raw.replace(/[٠-٩٬٫]/g, (ch) => ARABIC_INDIC_MAP[ch] ?? ch);
}

/**
 * Formats integer piasters (as string or bigint) into an exact EGP string without floating-point rounding.
 */
export function formatEgpFromPiasters(
  piasters: string | bigint | null | undefined,
  options?: { showCurrency?: boolean; lang?: UiLang },
): string {
  const lang = options?.lang ?? 'ar';
  const missing = lang === 'en' ? 'Unspecified' : 'غير محدد';

  if (piasters === null || piasters === undefined || piasters === '') {
    return missing;
  }

  let value: bigint;
  try {
    value = typeof piasters === 'bigint' ? piasters : BigInt(piasters.trim());
  } catch {
    return missing;
  }

  const isNegative = value < 0n;
  const abs = isNegative ? -value : value;
  const whole = abs / 100n;
  const frac = (abs % 100n).toString().padStart(2, '0');
  const wholeWithCommas = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const signed = `${isNegative ? '-' : ''}${wholeWithCommas}.${frac}`;

  if (options?.showCurrency === false) return signed;
  return lang === 'en' ? `${signed} EGP` : `${signed} ج.م`;
}

/**
 * Converts a user-entered EGP decimal string (e.g. "1250.5", "١٢٥٠.٥٠", "1,500")
 * into a positive integer piasters string using exact string math.
 */
export function egpToPiastersString(rawInput: string): string | null {
  const normalized = normalizeDigits(rawInput).replace(/[\s,]/g, '');
  if (!normalized || !/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  const [wholePart, fracPart = ''] = normalized.split('.');
  const fracPadded = fracPart.padEnd(2, '0');
  const piasters = BigInt(wholePart) * 100n + BigInt(fracPadded);
  if (piasters <= 0n) return null;
  return piasters.toString();
}

export function formatCairoDateTime(iso: string | null | undefined, lang: UiLang = 'ar'): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'ar-EG', {
    timeZone: 'Africa/Cairo',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatCairoTime(iso: string | null | undefined, lang: UiLang = 'ar'): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'ar-EG', {
    timeZone: 'Africa/Cairo',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatRelativeTime(
  iso: string | null | undefined,
  lang: UiLang = 'ar',
  nowMs: number = Date.now(),
): string {
  if (!iso) return lang === 'en' ? 'Never connected' : 'لم يتصل بعد';
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return lang === 'en' ? 'Unknown' : 'غير معروف';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return lang === 'en' ? 'Just now' : 'الآن';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return lang === 'en' ? `${diffMin}m ago` : `منذ ${diffMin} د`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return lang === 'en' ? `${diffHr}h ago` : `منذ ${diffHr} س`;
  const diffDays = Math.floor(diffHr / 24);
  return lang === 'en' ? `${diffDays}d ago` : `منذ ${diffDays} يوم`;
}

export function formatRelativeTimeAr(
  iso: string | null | undefined,
  nowMs: number = Date.now(),
): string {
  return formatRelativeTime(iso, 'ar', nowMs);
}

export function isDeviceOnline(
  lastHeartbeatAt: string | null,
  offlineAlerted: boolean,
  nowMs: number = Date.now(),
): boolean {
  if (offlineAlerted || !lastHeartbeatAt) return false;
  const ts = new Date(lastHeartbeatAt).getTime();
  if (Number.isNaN(ts)) return false;
  return nowMs - ts <= 35 * 60 * 1000;
}

export const PROOF_STATUS_META: Record<
  ProofStatus,
  { label: string; labelEn: string; tone: 'emerald' | 'amber' | 'crimson' | 'slate' }
> = {
  CONFIRMED: { label: 'مؤكد', labelEn: 'Confirmed', tone: 'emerald' },
  WAITING: { label: 'في الانتظار', labelEn: 'Waiting', tone: 'amber' },
  SUSPICIOUS: { label: 'مشبوه', labelEn: 'Suspicious', tone: 'crimson' },
  UNMATCHED: { label: 'غير مطابق', labelEn: 'Unmatched', tone: 'slate' },
  REJECTED: { label: 'مرفوض', labelEn: 'Rejected', tone: 'crimson' },
  PROCESSING: { label: 'قيد القراءة', labelEn: 'Processing', tone: 'slate' },
  SUPERSEDED: { label: 'مُستبدل', labelEn: 'Superseded', tone: 'slate' },
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  INSTAPAY: 'إنستاباي',
  VODAFONE_CASH: 'فودافون كاش',
  ORANGE_CASH: 'أورنج كاش',
  ETISALAT_CASH: 'اتصالات كاش',
  WE_PAY: 'وي باي',
  BANK_TRANSFER: 'تحويل بنكي',
  UNKNOWN: 'غير محدد',
};

export const PAYMENT_METHOD_LABELS_EN: Record<PaymentMethod, string> = {
  INSTAPAY: 'InstaPay',
  VODAFONE_CASH: 'Vodafone Cash',
  ORANGE_CASH: 'Orange Cash',
  ETISALAT_CASH: 'Etisalat Cash',
  WE_PAY: 'WE Pay',
  BANK_TRANSFER: 'Bank Transfer',
  UNKNOWN: 'Unknown',
};

export function getPaymentMethodLabel(method: PaymentMethod | null, lang: UiLang = 'ar'): string {
  if (!method) return lang === 'en' ? 'Unspecified' : 'غير محدد';
  return lang === 'en' ? PAYMENT_METHOD_LABELS_EN[method] : PAYMENT_METHOD_LABELS[method];
}

export const CHANNEL_TYPE_LABELS: Record<ChannelType, string> = {
  WHATSAPP_FORWARD: 'تحويل الصور لرقم تمام',
  WHATSAPP_DEDICATED: 'رقم واتساب API مخصص',
  WHATSAPP_COEXISTENCE: 'تعايش واتساب بيزنس',
};

export const CHANNEL_TYPE_LABELS_EN: Record<ChannelType, string> = {
  WHATSAPP_FORWARD: 'Forward to Tamam Number',
  WHATSAPP_DEDICATED: 'Dedicated WhatsApp Cloud API',
  WHATSAPP_COEXISTENCE: 'WhatsApp Business Coexistence',
};

export function getChannelTypeLabel(type: ChannelType, lang: UiLang = 'ar'): string {
  return lang === 'en' ? CHANNEL_TYPE_LABELS_EN[type] : CHANNEL_TYPE_LABELS[type];
}

export const EVIDENCE_SOURCE_LABELS: Record<EvidenceSource, string> = {
  ANDROID_NOTIF: 'إشعار موبايل',
  SMS_FORWARD: 'رسالة SMS',
  MANUAL_PASTE: 'لصق يدوي',
  EMAIL: 'بريد بنكي',
};

export const EVIDENCE_SOURCE_LABELS_EN: Record<EvidenceSource, string> = {
  ANDROID_NOTIF: 'Android Notification',
  SMS_FORWARD: 'SMS Forward',
  MANUAL_PASTE: 'Manual Paste',
  EMAIL: 'Bank Email',
};

export function getEvidenceSourceLabel(source: EvidenceSource, lang: UiLang = 'ar'): string {
  const map = lang === 'en' ? EVIDENCE_SOURCE_LABELS_EN : EVIDENCE_SOURCE_LABELS;
  return map[source] ?? source;
}

export const ROLE_LABELS: Record<MemberRole, string> = {
  OWNER: 'المالك',
  MODERATOR: 'مراجع',
};

export const ROLE_LABELS_EN: Record<MemberRole, string> = {
  OWNER: 'Owner',
  MODERATOR: 'Moderator',
};

export function getRoleLabel(role: MemberRole | string, lang: UiLang = 'ar'): string {
  if (role === 'SYSTEM') return lang === 'en' ? 'System' : 'النظام';
  const map = lang === 'en' ? ROLE_LABELS_EN : ROLE_LABELS;
  return map[role as MemberRole] ?? role;
}

export const PLAN_LABELS: Record<PlanTier, string> = {
  STARTER: 'باقة البداية',
  GROWTH: 'باقة النمو',
  PRO: 'باقة الأعمال',
};

export const PLAN_LABELS_EN: Record<PlanTier, string> = {
  STARTER: 'Starter Plan',
  GROWTH: 'Growth Plan',
  PRO: 'Pro Plan',
};

export function getPlanLabel(plan: PlanTier, lang: UiLang = 'ar'): string {
  return lang === 'en' ? PLAN_LABELS_EN[plan] : PLAN_LABELS[plan];
}

export const REASON_LABELS_AR: Record<string, string> = {
  DUPLICATE_REF: 'الرقم المرجعي مستخدم من قبل',
  DUPLICATE_IMAGE_EXACT: 'نفس صورة الإيصال أُرسلت من قبل',
  DUPLICATE_IMAGE_PHASH: 'صورة إيصال مكررة أو مقصوصة',
  AMBIGUOUS_MULTIPLE_EVIDENCE: 'يوجد أكثر من تحويل بنفس المبلغ في نفس التوقيت',
  AMOUNT_FEE_MISMATCH: 'فرق بسيط في المبلغ بين الإيصال والتحويل',
  AMOUNT_MISMATCH: 'المبلغ مختلف عن إشعار التحويل',
  VISUAL_TAMPER_WARNING: 'مؤشر تعديل على صورة الإيصال',
  REF_MISMATCH: 'الرقم المرجعي مختلف عن إشعار البنك',
  SENDER_OR_CONFIDENCE_CHECK: 'اسم المرسل مختلف أو دقة القراءة منخفضة',
  MISSING_REF_UNCORROBORATED: 'لا يوجد رقم مرجعي ولا تطابق كافٍ لاسم المرسل',
  EVIDENCE_TIMEOUT: 'انتهت مهلة الانتظار ولم يصل إشعار تحويل',
  VISION_UNAVAILABLE: 'تعذر قراءة الصورة تلقائياً — يرجى المراجعة اليدوية',
  UNREADABLE_IMAGE: 'الصورة غير واضحة أو تعذر قراءة المبلغ',
  TEST_ROUNDTRIP: 'إيصال اختبار تجريبي',
  FRAUD_CONFIRMED: 'تم تأكيد وجود تلاعب في الإيصال',
};

export const REASON_LABELS_EN: Record<string, string> = {
  DUPLICATE_REF: 'Reference ID was already claimed',
  DUPLICATE_IMAGE_EXACT: 'Exact duplicate receipt image',
  DUPLICATE_IMAGE_PHASH: 'Near-duplicate or cropped receipt image',
  AMBIGUOUS_MULTIPLE_EVIDENCE: 'Multiple transfers with the same amount in window',
  AMOUNT_FEE_MISMATCH: 'Small fee difference between receipt and alert',
  AMOUNT_MISMATCH: 'Amount does not match incoming transfer alert',
  VISUAL_TAMPER_WARNING: 'Visual editing or tamper signal detected',
  REF_MISMATCH: 'Reference ID conflicts with bank alert',
  SENDER_OR_CONFIDENCE_CHECK: 'Sender mismatch or low extraction confidence',
  MISSING_REF_UNCORROBORATED: 'Missing reference without corroborated sender',
  EVIDENCE_TIMEOUT: 'Waiting window expired without a transfer alert',
  VISION_UNAVAILABLE: 'Automatic vision extraction failed — review manually',
  UNREADABLE_IMAGE: 'Screenshot is blurry or amount is unreadable',
  TEST_ROUNDTRIP: 'Synthetic test round-trip',
  FRAUD_CONFIRMED: 'Marked as fraudulent receipt',
};

export function formatReason(reason: string | null | undefined, lang: UiLang = 'ar'): string | null {
  if (!reason) return null;
  const map = lang === 'en' ? REASON_LABELS_EN : REASON_LABELS_AR;
  return map[reason] ?? reason;
}

export function formatReasonAr(reason: string | null | undefined): string | null {
  return formatReason(reason, 'ar');
}

export const AUDIT_ACTION_LABELS_AR: Record<string, string> = {
  PROOF_AUTO_CONFIRMED: 'تأكيد تلقائي لإيصال',
  MANUAL_OVERRIDE_CONFIRM: 'تأكيد يدوي لإيصال',
  MANUAL_OVERRIDE_REJECT: 'رفض يدوي لإيصال',
  PROOF_FLAGGED_DUPLICATE: 'رصد إيصال مكرر',
  PROOF_FLAGGED_SUSPICIOUS: 'تصنيف إيصال كمشبوه',
  PROOF_EXPIRED_UNMATCHED: 'انتهاء مهلة انتظار إيصال',
  PROOF_SELF_RETRY_SUPERSEDED: 'استبدال محاولة إعادة إرسال',
  EVIDENCE_PARSE_FAILED: 'تعذر تحليل رسالة تحويل',
  EVIDENCE_SEMANTIC_DEDUPE: 'تجاهل إشعار تحويل مكرر بالمرجع',
  EVIDENCE_CROSS_SOURCE_DEDUPE: 'تجاهل إشعار مكرر بين مصدرين',
  EVIDENCE_PERSONAL_SENDER_IGNORED: 'تجاهل رسالة من رقم شخصي',
  EVIDENCE_LLM_CAP_REACHED: 'بلوغ الحد الشهري لمحلل LLM',
  EVIDENCE_SECRET_ROTATED: 'تدوير مفتاح استقبال الإشعارات',
  DEVICE_OFFLINE_ALERTED: 'تنبيه انقطاع جهاز المتجر',
  TEAM_MEMBER_DEACTIVATED: 'إيقاف صلاحية عضو فريق',
  QUOTA_WARNING_80_PCT: 'تحذير بلوغ 80% من الباقة',
  VISION_QUOTA_EXCEEDED: 'بلوغ الحد الشهري لقراءة الصور',
  VISION_RATE_LIMITED: 'تجاوز حد إرسال الصور للعميل',
  CUSTOMER_WINDOW_EXPIRED: 'انتهاء نافذة الرد المجانية (24 ساعة)',
};

export const AUDIT_ACTION_LABELS_EN: Record<string, string> = {
  PROOF_AUTO_CONFIRMED: 'Proof auto-confirmed',
  MANUAL_OVERRIDE_CONFIRM: 'Manual proof confirmation',
  MANUAL_OVERRIDE_REJECT: 'Manual proof rejection',
  PROOF_FLAGGED_DUPLICATE: 'Duplicate proof flagged',
  PROOF_FLAGGED_SUSPICIOUS: 'Proof flagged suspicious',
  PROOF_EXPIRED_UNMATCHED: 'Proof timed out unmatched',
  PROOF_SELF_RETRY_SUPERSEDED: 'Buyer retry superseded',
  EVIDENCE_PARSE_FAILED: 'Evidence SMS parse failed',
  EVIDENCE_SEMANTIC_DEDUPE: 'Duplicate evidence ignored (semantic)',
  EVIDENCE_CROSS_SOURCE_DEDUPE: 'Cross-source duplicate ignored',
  EVIDENCE_PERSONAL_SENDER_IGNORED: 'Personal MSISDN sender ignored',
  EVIDENCE_LLM_CAP_REACHED: 'Monthly LLM fallback cap reached',
  EVIDENCE_SECRET_ROTATED: 'Evidence webhook secret rotated',
  DEVICE_OFFLINE_ALERTED: 'Store Android device offline alert',
  TEAM_MEMBER_DEACTIVATED: 'Team member deactivated',
  QUOTA_WARNING_80_PCT: '80% monthly proof quota warning',
  VISION_QUOTA_EXCEEDED: 'Monthly Vision quota exceeded',
  VISION_RATE_LIMITED: 'Buyer Vision rate limit hit',
  CUSTOMER_WINDOW_EXPIRED: 'WhatsApp 24h customer window expired',
};

export const AUDIT_ENTITY_LABELS_AR: Record<string, string> = {
  PROOF: 'إيصال',
  EVIDENCE: 'إشعار تحويل',
  MATCH: 'مطابقة',
  DEVICE: 'جهاز',
  SELLER: 'المتجر',
  TEAM_MEMBER: 'فريق العمل',
  BILLING: 'الاستهلاك',
};

export const AUDIT_ENTITY_LABELS_EN: Record<string, string> = {
  PROOF: 'Proof',
  EVIDENCE: 'Evidence',
  MATCH: 'Match',
  DEVICE: 'Device',
  SELLER: 'Seller',
  TEAM_MEMBER: 'Team',
  BILLING: 'Billing',
};

export function getAuditActionLabel(action: string, lang: UiLang = 'ar'): string {
  const map = lang === 'en' ? AUDIT_ACTION_LABELS_EN : AUDIT_ACTION_LABELS_AR;
  return map[action] ?? action;
}

export function getAuditEntityLabel(entityType: string, lang: UiLang = 'ar'): string {
  const map = lang === 'en' ? AUDIT_ENTITY_LABELS_EN : AUDIT_ENTITY_LABELS_AR;
  return map[entityType] ?? entityType;
}

export const DEFAULT_AR_TEMPLATES: SellerReplyTemplates = {
  waiting: 'استلمنا الإيصال ✅ بنتأكد من وصول المبلغ، هنرد عليك خلال دقايق.',
  confirmed: 'تمام ✅ المبلغ وصل وطلبك اتأكد، جاري التجهيز. شكراً ليك!',
  waitingLonger: 'لسه المبلغ ماوصلش، ممكن التحويل يتأخر شوية. هنتابع معاك ونرد عليك.',
  suspicious: 'استلمنا الصورة، بنراجع الإيصال يدوي وصاحب المحل هيتواصل معاك قريب.',
  unreadable: 'الصورة مش واضحة، ممكن تبعت لقطة شاشة واضحة من التطبيق فيها المبلغ والرقم المرجعي؟',
};

export const TEMPLATE_FIELDS: Array<{
  key: keyof SellerReplyTemplates;
  label: string;
  labelEn: string;
  hint: string;
  hintEn: string;
}> = [
  {
    key: 'confirmed',
    label: 'رد التأكيد التلقائي',
    labelEn: 'Auto-confirmation reply',
    hint: 'يُرسل فور مطابقة التحويل بنجاح',
    hintEn: 'Sent immediately when a transfer matches',
  },
  {
    key: 'waiting',
    label: 'رد قيد الانتظار',
    labelEn: 'Waiting reply',
    hint: 'يُرسل عند وصول الإيصال قبل إشعار البنك',
    hintEn: 'Sent when the screenshot arrives before the bank alert',
  },
  {
    key: 'waitingLonger',
    label: 'تأخر وصول التحويل',
    labelEn: 'Delayed transfer reassurance',
    hint: 'يُرسل إذا تأخر إشعار التحويل',
    hintEn: 'Sent when the waiting window expires without an alert',
  },
  {
    key: 'suspicious',
    label: 'إيصال تحت المراجعة',
    labelEn: 'Suspicious manual-review reply',
    hint: 'يُرسل بهدوء دون اتهام العميل عند الاشتباه',
    hintEn: 'Neutral holding reply without accusing the buyer',
  },
  {
    key: 'unreadable',
    label: 'صورة غير واضحة',
    labelEn: 'Unreadable screenshot prompt',
    hint: 'يطلب من العميل إعادة إرسال لقطة شاشة واضحة',
    hintEn: 'Asks the buyer for a clearer transfer screenshot',
  },
];
