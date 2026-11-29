'use client';

import {
  BarChart3,
  Check,
  Copy,
  KeyRound,
  MessageCircle,
  Save,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { TonePill } from '@/components/status-badge';
import { ApiError, clientApi } from '@/lib/api';
import {
  DEFAULT_AR_TEMPLATES,
  normalizeDigits,
  PLAN_LABELS,
  ROLE_LABELS,
  TEMPLATE_FIELDS,
} from '@/lib/format';
import type {
  BillingUsageResponse,
  MemberRole,
  SellerReplyTemplates,
  SellerSettings,
  TeamMemberItem,
} from '@/lib/types';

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
  currentMemberId,
}: {
  initialSettings: SellerSettings;
  initialTeam: TeamMemberItem[];
  initialUsage: BillingUsageResponse | null;
  currentMemberId: string;
}) {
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
      setSettingsSaved('تم حفظ الإعدادات وقوالب الردود بنجاح.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر حفظ الإعدادات');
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
      setError(err instanceof ApiError ? err.message : 'تعذر تدوير مفتاح استقبال الإشعارات');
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
      setError('أدخل اسم العضو ورقم الموبايل بشكل صحيح');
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
      setError(err instanceof ApiError ? err.message : 'تعذر إضافة عضو الفريق');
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
      setError(err instanceof ApiError ? err.message : 'تعذر إيقاف صلاحية العضو');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
          الإعدادات والفريق والاستهلاك
        </h1>
        <p className="mt-1 text-sm text-[var(--ink-secondary)]">
          تحكّم في نوافذ المطابقة الزمنية، رسائل الرد على واتساب، صلاحيات الفريق، ومتابعة باقتك
          الشهرية.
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
        <section className="surface-panel p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[var(--ink-primary)]" />
              <h2 className="text-base font-bold text-[var(--ink-primary)]">
                الاستهلاك الشهري والباقة
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <TonePill tone="slate">{PLAN_LABELS[initialUsage.plan]}</TonePill>
              <span dir="ltr" className="text-xs font-semibold text-[var(--ink-muted)] tabular-nums">
                {initialUsage.monthKey}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <UsageBar
              label="الإيصالات الشهرية"
              used={initialUsage.usage.proofCount}
              limit={initialUsage.limits.proofs}
            />
            <UsageBar
              label="قراءة الصور (Vision)"
              used={initialUsage.usage.visionCalls}
              limit={initialUsage.limits.visionCalls}
            />
            <UsageBar
              label="تحليل رسائل احتياطي (LLM)"
              used={initialUsage.usage.llmFallbackCalls}
              limit={initialUsage.limits.llmFallbackCalls}
            />
            <UsageBar
              label="تنبيهات قوالب واتساب"
              used={initialUsage.usage.templateAlertsSent}
              limit={initialUsage.limits.templateAlerts}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
            <span className="tabular-nums">
              التكلفة التقديرية لقراءة الصور هذا الشهر:{' '}
              <strong dir="ltr" className="text-[var(--ink-primary)]">
                ${(initialUsage.usage.visionCostMicroUsd / 1_000_000).toFixed(4)}
              </strong>
            </span>
            {initialUsage.usage.quotaAlertSent ? (
              <TonePill tone="crimson">تم الوصول للحد الشهري</TonePill>
            ) : initialUsage.usage.quotaWarningSent ? (
              <TonePill tone="amber">تم تجاوز 80% من الباقة</TonePill>
            ) : null}
          </div>
        </section>
      )}

      {/* 2. Store Settings, Windows & Arabic Reply Templates */}
      <form onSubmit={handleSaveSettings} className="space-y-6">
        <section className="surface-panel p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] pb-3">
            <SlidersHorizontal className="h-4 w-4 text-[var(--ink-primary)]" />
            <h2 className="text-base font-bold text-[var(--ink-primary)]">
              إعدادات المتجر ونوافذ المطابقة
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="sm:col-span-2 lg:col-span-3">
              <label
                htmlFor="settingsBusinessName"
                className="mb-1 block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                اسم المتجر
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
                نافذة المطابقة قبل الإيصال (دقيقة)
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
                نافذة الانتظار بعد الإيصال (دقيقة)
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
                مهلة تأخير رد الانتظار (ثانية)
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
                مدة الاحتفاظ بصور الإيصالات (يوم: 7–90)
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

        <section className="surface-panel p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
            <div className="flex items-center gap-2">
              <MessageCircle className="h-4 w-4 text-[var(--ink-primary)]" />
              <h2 className="text-base font-bold text-[var(--ink-primary)]">
                قوالب الردود التلقائية على واتساب (مصري)
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setTemplates({ ...DEFAULT_AR_TEMPLATES })}
              className="text-xs font-semibold text-[var(--ink-secondary)] underline underline-offset-2 hover:text-[var(--ink-primary)]"
            >
              استعادة النصوص الافتراضية
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {TEMPLATE_FIELDS.map((field) => (
              <div key={field.key}>
                <label
                  htmlFor={`tpl-${field.key}`}
                  className="mb-1 block text-xs font-semibold text-[var(--ink-primary)]"
                >
                  {field.label}
                </label>
                <p className="mb-1.5 text-[11px] text-[var(--ink-muted)]">{field.hint}</p>
                <textarea
                  id={`tpl-${field.key}`}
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
              <span>{savingSettings ? 'جاري الحفظ...' : 'حفظ الإعدادات والقوالب'}</span>
            </button>
          </div>
        </section>
      </form>

      {/* 3. Legacy Evidence Secret Rotation */}
      <section className="surface-panel p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[var(--ink-primary)]" />
              <h2 className="text-base font-bold text-[var(--ink-primary)]">
                مفتاح استقبال الإشعارات الاحتياطي (Webhook / Legacy Secret)
              </h2>
            </div>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              يُستخدم لتوليد مفتاح جديد لربط أنظمة الإشعارات الخارجية. تدوير المفتاح يلغي المفتاح
              القديم فوراً.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleRotateSecret()}
            disabled={rotatingSecret}
            className="btn-secondary shrink-0"
          >
            <KeyRound className="h-4 w-4" />
            <span>{rotatingSecret ? 'جاري التوليد...' : 'تدوير المفتاح الآن'}</span>
          </button>
        </div>

        {rotatedSecret && (
          <div className="rounded-md border border-[var(--tone-amber-border)] bg-[var(--tone-amber-bg)] p-4">
            <p className="text-xs font-bold text-[var(--tone-amber-fg)]">
              انسخ المفتاح الجديد الآن — لن يظهر مرة أخرى بعد مغادرة الصفحة
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <code
                dir="ltr"
                className="flex-1 overflow-x-auto rounded border border-[var(--border-strong)] bg-white px-3 py-2 text-xs font-bold tabular-nums"
              >
                {rotatedSecret}
              </code>
              <button
                type="button"
                onClick={() => void handleCopySecret(rotatedSecret)}
                className="btn-primary h-10 min-h-0 px-3 text-xs"
              >
                {copiedSecret ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span>{copiedSecret ? 'تم النسخ' : 'نسخ'}</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 4. Team RBAC Management */}
      <section className="surface-panel p-5 space-y-5">
        <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] pb-3">
          <Users className="h-4 w-4 text-[var(--ink-primary)]" />
          <h2 className="text-base font-bold text-[var(--ink-primary)]">
            فريق العمل والصلاحيات (RBAC)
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
                      {ROLE_LABELS[member.role]}
                    </TonePill>
                    {isSelf && <span className="text-[11px] text-[var(--ink-muted)]">(أنت)</span>}
                  </div>
                  <p dir="ltr" className="mt-0.5 text-xs text-[var(--ink-muted)] tabular-nums text-right">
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
                    <span>إيقاف الصلاحية</span>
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
              الاسم
            </label>
            <input
              id="teamName"
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="مثال: سارة محمود"
              className="field-input"
            />
          </div>
          <div className="sm:col-span-3">
            <label
              htmlFor="teamPhone"
              className="mb-1 block text-xs font-semibold text-[var(--ink-secondary)]"
            >
              رقم الموبايل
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
              الصلاحية
            </label>
            <select
              id="teamRole"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as MemberRole)}
              className="field-input"
            >
              <option value="MODERATOR">مراجع</option>
              <option value="VIEWER">مشاهد</option>
              <option value="OWNER">مالك</option>
            </select>
          </div>
          <div className="flex items-end sm:col-span-3">
            <button type="submit" disabled={addingMember} className="btn-primary w-full">
              <UserPlus className="h-4 w-4" />
              <span>{addingMember ? 'جاري الإضافة...' : 'إضافة عضو'}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
