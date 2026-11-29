import type {
  ChannelType,
  EvidenceSource,
  MemberRole,
  PaymentMethod,
  PlanTier,
  ProofStatus,
  SellerReplyTemplates,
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
  options?: { showCurrency?: boolean },
): string {
  if (piasters === null || piasters === undefined || piasters === '') {
    return 'غير محدد';
  }

  let value: bigint;
  try {
    value = typeof piasters === 'bigint' ? piasters : BigInt(piasters.trim());
  } catch {
    return 'غير محدد';
  }

  const isNegative = value < 0n;
  const abs = isNegative ? -value : value;
  const whole = abs / 100n;
  const frac = (abs % 100n).toString().padStart(2, '0');
  const wholeWithCommas = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const signed = `${isNegative ? '-' : ''}${wholeWithCommas}.${frac}`;

  return options?.showCurrency === false ? signed : `${signed} ج.م`;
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

export function formatCairoDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('ar-EG', {
    timeZone: 'Africa/Cairo',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatCairoTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('ar-EG', {
    timeZone: 'Africa/Cairo',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatRelativeTimeAr(
  iso: string | null | undefined,
  nowMs: number = Date.now(),
): string {
  if (!iso) return 'لم يتصل بعد';
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return 'غير معروف';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return 'الآن';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `منذ ${diffMin} د`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `منذ ${diffHr} س`;
  const diffDays = Math.floor(diffHr / 24);
  return `منذ ${diffDays} يوم`;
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
  { label: string; tone: 'emerald' | 'amber' | 'crimson' | 'slate' }
> = {
  CONFIRMED: { label: 'مؤكد', tone: 'emerald' },
  WAITING: { label: 'في الانتظار', tone: 'amber' },
  SUSPICIOUS: { label: 'مشبوه', tone: 'crimson' },
  UNMATCHED: { label: 'غير مطابق', tone: 'slate' },
  REJECTED: { label: 'مرفوض', tone: 'crimson' },
  PROCESSING: { label: 'قيد القراءة', tone: 'slate' },
  SUPERSEDED: { label: 'مُستبدل', tone: 'slate' },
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

export const CHANNEL_TYPE_LABELS: Record<ChannelType, string> = {
  WHATSAPP_FORWARD: 'تحويل الصور لرقم تمام',
  WHATSAPP_DEDICATED: 'رقم واتساب API مخصص',
  WHATSAPP_COEXISTENCE: 'تعايش واتساب بيزنس',
};

export const EVIDENCE_SOURCE_LABELS: Record<EvidenceSource, string> = {
  ANDROID_NOTIFICATION: 'إشعار موبايل',
  ANDROID_SMS: 'رسالة SMS',
  MANUAL_PASTE: 'لصق يدوي',
  BANK_EMAIL: 'بريد بنكي',
  WEBHOOK: 'ربط مباشر',
};

export const ROLE_LABELS: Record<MemberRole, string> = {
  OWNER: 'المالك',
  MODERATOR: 'مراجع',
  VIEWER: 'مشاهد',
};

export const PLAN_LABELS: Record<PlanTier, string> = {
  STARTER: 'باقة البداية',
  GROWTH: 'باقة النمو',
  PRO: 'باقة الأعمال',
};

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
  hint: string;
}> = [
  { key: 'confirmed', label: 'رد التأكيد التلقائي', hint: 'يُرسل فور مطابقة التحويل بنجاح' },
  { key: 'waiting', label: 'رد قيد الانتظار', hint: 'يُرسل عند وصول الإيصال قبل إشعار البنك' },
  { key: 'waitingLonger', label: 'تأخر وصول التحويل', hint: 'يُرسل إذا تأخر إشعار التحويل' },
  { key: 'suspicious', label: 'إيصال تحت المراجعة', hint: 'يُرسل بهدوء دون اتهام العميل عند الاشتباه' },
  { key: 'unreadable', label: 'صورة غير واضحة', hint: 'يطلب من العميل إعادة إرسال لقطة شاشة واضحة' },
];

export function formatReasonAr(reason: string | null | undefined): string | null {
  if (!reason) return null;
  return REASON_LABELS_AR[reason] ?? reason;
}
