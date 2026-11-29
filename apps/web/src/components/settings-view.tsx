'use client';

import {
  BarChart3,
  Check,
  Copy,
  History,
  KeyRound,
  MessageCircle,
  RefreshCw,
  Save,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { TonePill } from '@/components/status-badge';
import { useUiPreferences } from '@/components/ui-preferences-provider';
import { ApiError, clientApi } from '@/lib/api';
import {
  DEFAULT_AR_TEMPLATES,
  formatCairoDateTime,
  getAuditActionLabel,
  getAuditEntityLabel,
  getPlanLabel,
  getRoleLabel,
  normalizeDigits,
  TEMPLATE_FIELDS,
} from '@/lib/format';
import type {
  AuditEntityType,
  AuditLogItem,
  AuditLogListResponse,
  BillingUsageResponse,
  MemberRole,
  SellerReplyTemplates,
  SellerSettings,
  TeamMemberItem,
} from '@/lib/types';

const AUDIT_ENTITY_FILTERS: Array<{
  value: AuditEntityType | '';
  labelAr: string;
  labelEn: string;
}> = [
  { value: '', labelAr: 'الكل', labelEn: 'All' },
  { value: 'PROOF', labelAr: 'الإيصالات', labelEn: 'Proofs' },
  { value: 'EVIDENCE', labelAr: 'الإشعارات', labelEn: 'Evidence' },
  { value: 'TEAM_MEMBER', labelAr: 'الفريق', labelEn: 'Team' },
  { value: 'SELLER', labelAr: 'المتجر', labelEn: 'Store' },
  { value: 'DEVICE', labelAr: 'الأجهزة', labelEn: 'Devices' },
  { value: 'BILLING', labelAr: 'الباقة', labelEn: 'Billing' },
];

function UsageBar({
  label,
  used,
  limit,
}: {
  label: string;
  used: number;
  limit: number;
}) {
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const barTone =
    pct >= 100
      ? 'bg-[var(--tone-crimson-fg)]'
      : pct >= 80
        ? 'bg-[var(--tone-amber-fg)]'
        : 'bg-[var(--tone-emerald-fg)]';

  return (
    <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-inset)] p-3.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-[var(--ink-secondary)]">{label}</span>
        <span className="font-bold text-[var(--ink-primary)] tabular-nums">
          {used.toLocaleString('en-US')} / {limit.toLocaleString('en-US')} ({pct}%)
        </span>
      </div>
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--border-hairline)]">
        <div className={`h-full rounded-full ${barTone}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function SettingsView({
  initialSettings,
  initialTeam,
  initialUsage,
  initialAuditLogs,
  currentMemberId,
}: {
  initialSettings: SellerSettings;
  initialTeam: TeamMemberItem[];
  initialUsage: BillingUsageResponse | null;
  initialAuditLogs: AuditLogListResponse;
  currentMemberId: string;
}) {
  const { lang } = useUiPreferences();
  const isEn = lang === 'en';

  // General & matching windows state
  const [businessName, setBusinessName] = useState(initialSettings.businessName);
  const [beforeMinutes, setBeforeMinutes] = useState(
    Math.round(initialSettings.matchWindowBeforeMs / 60_000),
  );
  const [afterMinutes, setAfterMinutes] = useState(
    Math.round(initialSettings.matchWindowAfterMs / 60_000),
  );
  const [debounceSeconds, setDebounceSeconds] = useState(
    Math.round(initialSettings.waitingDebounceMs / 1000),
  );
  const [retentionDays, setRetentionDays] = useState(initialSettings.retentionDays);

  // Reply templates state
  const [templates, setTemplates] = useState<SellerReplyTemplates>({
    waiting: initialSettings.replyTemplates?.waiting || DEFAULT_AR_TEMPLATES.waiting,
    confirmed: initialSettings.replyTemplates?.confirmed || DEFAULT_AR_TEMPLATES.confirmed,
    waitingLonger:
      initialSettings.replyTemplates?.waitingLonger || DEFAULT_AR_TEMPLATES.waitingLonger,
    suspicious: initialSettings.replyTemplates?.suspicious || DEFAULT_AR_TEMPLATES.suspicious,
    unreadable: initialSettings.replyTemplates?.unreadable || DEFAULT_AR_TEMPLATES.unreadable,
  });

  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState<string | null>(null);

  // Secret rotation state
  const [rotatingSecret, setRotatingSecret] = useState(false);
  const [rotatedSecret, setRotatedSecret] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);

  // Team RBAC state
  const [team, setTeam] = useState<TeamMemberItem[]>(initialTeam);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newRole, setNewRole] = useState<MemberRole>('MODERATOR');
  const [addingMember, setAddingMember] = useState(false);

  // Audit Log state
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>(initialAuditLogs.items);
  const [auditCursor, setAuditCursor] = useState<string | null>(initialAuditLogs.nextCursor);
  const [auditFilter, setAuditFilter] = useState<AuditEntityType | ''>('');
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [loadingMoreAudit, setLoadingMoreAudit] = useState(false);

  const [error, setError] = useState<string | null>(null);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSettingsSaved(null);
    setSavingSettings(true);
    try {
      await clientApi.updateSettings({
        businessName: businessName.trim(),
        matchWindowBeforeMs: Math.max(1, Math.min(60, beforeMinutes)) * 60_000,
        matchWindowAfterMs: Math.max(1, Math.min(120, afterMinutes)) * 60_000,
        waitingDebounceMs: Math.max(0, Math.min(120, debounceSeconds)) * 1000,
        retentionDays: Math.max(7, Math.min(90, retentionDays)),
        replyTemplates: templates,
      });
      setSettingsSaved(
        isEn ? 'Settings and reply templates saved.' : 'تم حفظ الإعدادات وقوالب الردود بنجاح.',
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : isEn
            ? 'Could not save settings.'
            : 'تعذر حفظ الإعدادات',
      );
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleRotateSecret() {
    setError(null);
    setRotatingSecret(true);
    try {
      const res = await clientApi.rotateEvidenceSecret();
      setRotatedSecret(res.secret);
      setCopiedSecret(false);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : isEn
            ? 'Could not rotate evidence webhook secret.'
            : 'تعذر تدوير مفتاح استقبال الإشعارات',
      );
    } finally {
      setRotatingSecret(false);
    }
  }

  async function handleCopySecret(secret: string) {
    try {
      await navigator.clipboard.writeText(secret);
      setCopiedSecret(true);
    } catch {
      setCopiedSecret(false);
    }
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const cleanedPhone = normalizeDigits(newPhone).trim();
    if (newName.trim().length < 2 || cleanedPhone.length < 8) {
      setError(
        isEn
          ? 'Enter a valid team member name and phone number.'
          : 'أدخل اسم العضو ورقم الموبايل بشكل صحيح',
      );
      return;
    }

    setAddingMember(true);
    try {
      const created = await clientApi.addTeamMember({
        name: newName.trim(),
        phone: cleanedPhone,
        role: newRole,
      });
      setTeam((prev) => {
        const filtered = prev.filter((m) => m.id !== created.id);
        return [...filtered, created];
      });
      setNewName('');
      setNewPhone('');
      setNewRole('MODERATOR');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : isEn
            ? 'Could not add team member.'
            : 'تعذر إضافة عضو الفريق',
      );
    } finally {
      setAddingMember(false);
    }
  }

  async function handleRemoveMember(memberId: string) {
    setError(null);
    try {
      await clientApi.removeTeamMember(memberId);
      setTeam((prev) => prev.filter((m) => m.id !== memberId));
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : isEn
            ? 'Could not deactivate team member.'
            : 'تعذر إيقاف صلاحية العضو',
      );
    }
  }

  async function fetchAuditLogs(entityType: AuditEntityType | '') {
    setLoadingAudit(true);
    setError(null);
    try {
      const res = await clientApi.listAuditLogs({
        entityType: entityType || undefined,
        limit: 20,
      });
      setAuditLogs(res.items);
      setAuditCursor(res.nextCursor);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : isEn
            ? 'Could not load audit log.'
            : 'تعذر تحميل سجل التدقيق',
      );
    } finally {
      setLoadingAudit(false);
    }
  }

  async function handleLoadMoreAudit() {
    if (!auditCursor || loadingMoreAudit) return;
    setLoadingMoreAudit(true);
    setError(null);
    try {
      const res = await clientApi.listAuditLogs({
        entityType: auditFilter || undefined,
        cursor: auditCursor,
        limit: 20,
      });
      setAuditLogs((prev) => [...prev, ...res.items]);
      setAuditCursor(res.nextCursor);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : isEn
            ? 'Could not load more audit entries.'
            : 'تعذر تحميل المزيد من سجل التدقيق',
      );
    } finally {
      setLoadingMoreAudit(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
          {isEn ? 'Settings, Team, Usage & Audit Log' : 'الإعدادات والفريق والاستهلاك وسجل التدقيق'}
        </h1>
        <p className="mt-1 text-sm text-[var(--ink-secondary)]">
          {isEn
            ? 'Configure match windows, WhatsApp reply templates, Owner/Moderator access, monthly quotas, and inspect the append-only audit trail.'
            : 'تحكّم في نوافذ المطابقة الزمنية، رسائل الرد على واتساب، صلاحيات الفريق، متابعة باقتك الشهرية، ومراجعة سجل التدقيق.'}
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-[var(--tone-crimson-border)] bg-[var(--tone-crimson-bg)] px-4 py-3 text-sm font-medium text-[var(--tone-crimson-fg)]"
        >
          {error}
        </div>
      )}

      {settingsSaved && (
        <div className="rounded-md border border-[var(--tone-emerald-border)] bg-[var(--tone-emerald-bg)] px-4 py-3 text-sm font-semibold text-[var(--tone-emerald-fg)]">
          {settingsSaved}
        </div>
      )}

      {/* 1. Billing & Monthly Usage */}
      {initialUsage && (
        <section className="surface-panel space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[var(--ink-primary)]" />
              <h2 className="text-base font-bold text-[var(--ink-primary)]">
                {isEn ? 'Monthly Plan & Quotas' : 'الاستهلاك الشهري والباقة'}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <TonePill tone="slate">{getPlanLabel(initialUsage.plan, lang)}</TonePill>
              <span
                dir="ltr"
                className="text-xs font-semibold text-[var(--ink-muted)] tabular-nums"
              >
                {initialUsage.monthKey}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <UsageBar
              label={isEn ? 'Monthly proofs' : 'الإيصالات الشهرية'}
              used={initialUsage.usage.proofCount}
              limit={initialUsage.limits.proofs}
            />
            <UsageBar
              label={isEn ? 'AI Vision calls' : 'قراءة الصور (Vision)'}
              used={initialUsage.usage.visionCalls}
              limit={initialUsage.limits.visionCalls}
            />
            <UsageBar
              label={isEn ? 'LLM fallback parses' : 'تحليل رسائل احتياطي (LLM)'}
              used={initialUsage.usage.llmFallbackCalls}
              limit={initialUsage.limits.llmFallbackCalls}
            />
            <UsageBar
              label={isEn ? 'WhatsApp template alerts' : 'تنبيهات قوالب واتساب'}
              used={initialUsage.usage.templateAlertsSent}
              limit={initialUsage.limits.templateAlerts}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
            <span className="tabular-nums">
              {isEn
                ? 'Estimated Vision cost this month: '
                : 'التكلفة التقديرية لقراءة الصور هذا الشهر: '}
              <strong dir="ltr" className="text-[var(--ink-primary)]">
                ${(initialUsage.usage.visionCostMicroUsd / 1_000_000).toFixed(4)}
              </strong>
            </span>
            {initialUsage.usage.quotaAlertSent ? (
              <TonePill tone="crimson">
                {isEn ? 'Monthly limit reached' : 'تم الوصول للحد الشهري'}
              </TonePill>
            ) : initialUsage.usage.quotaWarningSent ? (
              <TonePill tone="amber">
                {isEn ? 'Above 80% of monthly quota' : 'تم تجاوز 80% من الباقة'}
              </TonePill>
            ) : null}
          </div>
        </section>
      )}

      {/* 2. Store Settings, Windows & Arabic Reply Templates */}
      <form onSubmit={handleSaveSettings} className="space-y-6">
        <section className="surface-panel space-y-4 p-5">
          <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] pb-3">
            <SlidersHorizontal className="h-4 w-4 text-[var(--ink-primary)]" />
            <h2 className="text-base font-bold text-[var(--ink-primary)]">
              {isEn ? 'Store Settings & Match Windows' : 'إعدادات المتجر ونوافذ المطابقة'}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="sm:col-span-2 lg:col-span-3">
              <label
                htmlFor="settingsBusinessName"
                className="mb-1 block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                {isEn ? 'Store name' : 'اسم المتجر'}
              </label>
              <input
                id="settingsBusinessName"
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="field-input max-w-md"
              />
            </div>

            <div>
              <label
                htmlFor="beforeMinutes"
                className="mb-1 block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                {isEn
                  ? 'Match window before proof (minutes)'
                  : 'نافذة المطابقة قبل الإيصال (دقيقة)'}
              </label>
              <input
                id="beforeMinutes"
                type="number"
                dir="ltr"
                min={1}
                max={60}
                value={beforeMinutes}
                onChange={(e) => setBeforeMinutes(Number(e.target.value))}
                className="field-input text-left tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="afterMinutes"
                className="mb-1 block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                {isEn
                  ? 'Waiting window after proof (minutes)'
                  : 'نافذة الانتظار بعد الإيصال (دقيقة)'}
              </label>
              <input
                id="afterMinutes"
                type="number"
                dir="ltr"
                min={1}
                max={120}
                value={afterMinutes}
                onChange={(e) => setAfterMinutes(Number(e.target.value))}
                className="field-input text-left tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="debounceSeconds"
                className="mb-1 block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                {isEn ? 'Waiting reply debounce (seconds)' : 'مهلة تأخير رد الانتظار (ثانية)'}
              </label>
              <input
                id="debounceSeconds"
                type="number"
                dir="ltr"
                min={0}
                max={120}
                value={debounceSeconds}
                onChange={(e) => setDebounceSeconds(Number(e.target.value))}
                className="field-input text-left tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="retentionDays"
                className="mb-1 block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                {isEn
                  ? 'Receipt image retention (days: 7–90)'
                  : 'مدة الاحتفاظ بصور الإيصالات (يوم: 7–90)'}
              </label>
              <input
                id="retentionDays"
                type="number"
                dir="ltr"
                min={7}
                max={90}
                value={retentionDays}
                onChange={(e) => setRetentionDays(Number(e.target.value))}
                className="field-input text-left tabular-nums"
              />
            </div>
          </div>
        </section>

        <section className="surface-panel space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
            <div className="flex items-center gap-2">
              <MessageCircle className="h-4 w-4 text-[var(--ink-primary)]" />
              <h2 className="text-base font-bold text-[var(--ink-primary)]">
                {isEn
                  ? 'WhatsApp Auto-Reply Templates (Egyptian Arabic)'
                  : 'قوالب الردود التلقائية على واتساب (مصري)'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setTemplates({ ...DEFAULT_AR_TEMPLATES })}
              className="text-xs font-semibold text-[var(--ink-secondary)] underline underline-offset-2 hover:text-[var(--ink-primary)] cursor-pointer"
            >
              {isEn ? 'Reset to defaults' : 'استعادة النصوص الافتراضية'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {TEMPLATE_FIELDS.map((field) => (
              <div key={field.key}>
                <label
                  htmlFor={`tpl-${field.key}`}
                  className="mb-1 block text-xs font-semibold text-[var(--ink-primary)]"
                >
                  {isEn ? field.labelEn : field.label}
                </label>
                <p className="mb-1.5 text-[11px] text-[var(--ink-muted)]">
                  {isEn ? field.hintEn : field.hint}
                </p>
                <textarea
                  id={`tpl-${field.key}`}
                  dir="rtl"
                  rows={2}
                  maxLength={1000}
                  value={templates[field.key]}
                  onChange={(e) =>
                    setTemplates((prev) => ({ ...prev, [field.key]: e.target.value }))
                  }
                  className="field-input min-h-[76px] py-2 text-sm leading-6"
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end border-t border-[var(--border-hairline)] pt-4">
            <button type="submit" disabled={savingSettings} className="btn-primary">
              <Save className="h-4 w-4" />
              <span>
                {savingSettings
                  ? isEn
                    ? 'Saving...'
                    : 'جاري الحفظ...'
                  : isEn
                    ? 'Save settings & templates'
                    : 'حفظ الإعدادات والقوالب'}
              </span>
            </button>
          </div>
        </section>
      </form>

      {/* 3. Legacy Evidence Secret Rotation */}
      <section className="surface-panel space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[var(--ink-primary)]" />
              <h2 className="text-base font-bold text-[var(--ink-primary)]">
                {isEn
                  ? 'Legacy Evidence Webhook Secret'
                  : 'مفتاح استقبال الإشعارات الاحتياطي (Webhook / Legacy Secret)'}
              </h2>
            </div>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              {isEn
                ? 'Generate a new shared secret for external evidence forwarders. Rotating immediately invalidates the old secret.'
                : 'يُستخدم لتوليد مفتاح جديد لربط أنظمة الإشعارات الخارجية. تدوير المفتاح يلغي المفتاح القديم فوراً.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleRotateSecret()}
            disabled={rotatingSecret}
            className="btn-secondary shrink-0"
          >
            <KeyRound className="h-4 w-4" />
            <span>
              {rotatingSecret
                ? isEn
                  ? 'Rotating...'
                  : 'جاري التوليد...'
                : isEn
                  ? 'Rotate secret'
                  : 'تدوير المفتاح الآن'}
            </span>
          </button>
        </div>

        {rotatedSecret && (
          <div className="rounded-md border border-[var(--tone-amber-border)] bg-[var(--tone-amber-bg)] p-4">
            <p className="text-xs font-bold text-[var(--tone-amber-fg)]">
              {isEn
                ? 'Copy this secret now — it will not be displayed again after leaving this page'
                : 'انسخ المفتاح الجديد الآن — لن يظهر مرة أخرى بعد مغادرة الصفحة'}
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <code
                dir="ltr"
                className="flex-1 overflow-x-auto rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-bold text-[var(--ink-primary)] tabular-nums"
              >
                {rotatedSecret}
              </code>
              <button
                type="button"
                onClick={() => void handleCopySecret(rotatedSecret)}
                className="btn-primary h-10 min-h-0 px-3 text-xs"
              >
                {copiedSecret ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span>{copiedSecret ? (isEn ? 'Copied' : 'تم النسخ') : isEn ? 'Copy' : 'نسخ'}</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 4. Team RBAC Management (OWNER & MODERATOR) */}
      <section className="surface-panel space-y-5 p-5">
        <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] pb-3">
          <Users className="h-4 w-4 text-[var(--ink-primary)]" />
          <h2 className="text-base font-bold text-[var(--ink-primary)]">
            {isEn ? 'Team Members & RBAC' : 'فريق العمل والصلاحيات (RBAC)'}
          </h2>
        </div>

        <div className="divide-y divide-[var(--border-hairline)] rounded-md border border-[var(--border-hairline)]">
          {team.map((member) => {
            const isSelf = member.id === currentMemberId;
            return (
              <div
                key={member.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[var(--ink-primary)]">
                      {member.name}
                    </span>
                    <TonePill tone={member.role === 'OWNER' ? 'emerald' : 'slate'}>
                      {getRoleLabel(member.role, lang)}
                    </TonePill>
                    {isSelf && (
                      <span className="text-[11px] text-[var(--ink-muted)]">
                        {isEn ? '(You)' : '(أنت)'}
                      </span>
                    )}
                  </div>
                  <p
                    dir="ltr"
                    className="mt-0.5 text-xs text-[var(--ink-muted)] tabular-nums text-start"
                  >
                    {member.phone}
                  </p>
                </div>

                {!isSelf && (
                  <button
                    type="button"
                    onClick={() => void handleRemoveMember(member.id)}
                    className="btn-danger h-9 min-h-0 px-3 text-xs"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{isEn ? 'Deactivate' : 'إيقاف الصلاحية'}</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <form onSubmit={handleAddMember} className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="sm:col-span-4">
            <label
              htmlFor="teamName"
              className="mb-1 block text-xs font-semibold text-[var(--ink-secondary)]"
            >
              {isEn ? 'Name' : 'الاسم'}
            </label>
            <input
              id="teamName"
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={isEn ? 'e.g. Sara Mahmoud' : 'مثال: سارة محمود'}
              className="field-input"
            />
          </div>
          <div className="sm:col-span-3">
            <label
              htmlFor="teamPhone"
              className="mb-1 block text-xs font-semibold text-[var(--ink-secondary)]"
            >
              {isEn ? 'Mobile number' : 'رقم الموبايل'}
            </label>
            <input
              id="teamPhone"
              type="tel"
              dir="ltr"
              required
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="01012345678"
              className="field-input text-left tabular-nums"
            />
          </div>
          <div className="sm:col-span-2">
            <label
              htmlFor="teamRole"
              className="mb-1 block text-xs font-semibold text-[var(--ink-secondary)]"
            >
              {isEn ? 'Role' : 'الصلاحية'}
            </label>
            <select
              id="teamRole"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as MemberRole)}
              className="field-input"
            >
              <option value="MODERATOR">{isEn ? 'Moderator' : 'مراجع'}</option>
              <option value="OWNER">{isEn ? 'Owner' : 'مالك'}</option>
            </select>
          </div>
          <div className="flex items-end sm:col-span-3">
            <button type="submit" disabled={addingMember} className="btn-primary w-full">
              <UserPlus className="h-4 w-4" />
              <span>
                {addingMember
                  ? isEn
                    ? 'Adding...'
                    : 'جاري الإضافة...'
                  : isEn
                    ? 'Add member'
                    : 'إضافة عضو'}
              </span>
            </button>
          </div>
        </form>
      </section>

      {/* 5. Owner Append-Only Audit Log Viewer */}
      <section className="surface-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-5 py-4">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-[var(--ink-primary)]" />
            <div>
              <h2 className="text-base font-bold text-[var(--ink-primary)]">
                {isEn ? 'Append-Only Audit Log' : 'سجل التدقيق غير القابل للتعديل'}
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                {isEn
                  ? 'Permanent record of confirmations, fraud rejections, secret rotations, and team changes.'
                  : 'سجل دائم لقرارات التأكيد والرفض وتدوير المفاتيح وتغييرات فريق العمل.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void fetchAuditLogs(auditFilter)}
            disabled={loadingAudit}
            className="btn-secondary h-9 min-h-0 px-3 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingAudit ? 'animate-spin' : ''}`} />
            <span>{isEn ? 'Refresh' : 'تحديث'}</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 border-b border-[var(--border-hairline)] bg-[var(--bg-inset)] px-5 py-3">
          {AUDIT_ENTITY_FILTERS.map((f) => {
            const active = auditFilter === f.value;
            return (
              <button
                key={f.value || 'ALL'}
                type="button"
                onClick={() => {
                  setAuditFilter(f.value);
                  void fetchAuditLogs(f.value);
                }}
                className={`min-h-[34px] rounded-md border px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--brand-solid)] bg-[var(--brand-solid)] text-[var(--bg-canvas)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                {isEn ? f.labelEn : f.labelAr}
              </button>
            );
          })}
        </div>

        {auditLogs.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-[var(--ink-muted)]">
            {isEn ? 'No audit events recorded for this filter yet.' : 'لا توجد أحداث مسجلة لهذه التصفية حتى الآن.'}
          </div>
        ) : (
          <>
            <div className="divide-y divide-[var(--border-hairline)]">
              {auditLogs.map((entry) => {
                const tone =
                  entry.action.includes('REJECT') ||
                  entry.action.includes('DUPLICATE') ||
                  entry.action.includes('SUSPICIOUS') ||
                  entry.action.includes('OFFLINE') ||
                  entry.action.includes('EXCEEDED')
                    ? 'crimson'
                    : entry.action.includes('CONFIRMED') || entry.action.includes('CONFIRM')
                      ? 'emerald'
                      : entry.action.includes('WARNING') || entry.action.includes('ROTATED')
                        ? 'amber'
                        : 'slate';

                return (
                  <div
                    key={entry.id}
                    className="flex flex-col justify-between gap-2 px-5 py-3.5 text-xs sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <TonePill tone={tone}>{getAuditActionLabel(entry.action, lang)}</TonePill>
                        <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-semibold text-[var(--ink-secondary)]">
                          {getAuditEntityLabel(entry.entityType, lang)}
                        </span>
                        <span className="text-[var(--ink-muted)]">
                          {isEn ? 'By: ' : 'بواسطة: '}
                          <strong className="text-[var(--ink-primary)]">
                            {getRoleLabel(entry.actorType, lang)}
                          </strong>
                        </span>
                      </div>
                      <p className="truncate text-[11px] text-[var(--ink-muted)] tabular-nums">
                        {isEn ? 'Entity: ' : 'المعرف: '}
                        <span dir="ltr">{entry.entityId}</span>
                      </p>
                    </div>
                    <span className="shrink-0 text-[11px] text-[var(--ink-muted)] tabular-nums">
                      {formatCairoDateTime(entry.createdAt, lang)}
                    </span>
                  </div>
                );
              })}
            </div>

            {auditCursor && (
              <div className="border-t border-[var(--border-hairline)] p-4 text-center">
                <button
                  type="button"
                  onClick={() => void handleLoadMoreAudit()}
                  disabled={loadingMoreAudit}
                  className="btn-secondary text-xs"
                >
                  {loadingMoreAudit
                    ? isEn
                      ? 'Loading...'
                      : 'جاري التحميل...'
                    : isEn
                      ? 'Load more audit entries'
                      : 'تحميل المزيد من السجل'}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
