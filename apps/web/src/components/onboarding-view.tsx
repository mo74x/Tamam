'use client';

import {
  ArrowUpLeft,
  Check,
  Copy,
  FlaskConical,
  MessageSquare,
  Plus,
  Smartphone,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { TonePill } from '@/components/status-badge';
import { ApiError, clientApi } from '@/lib/api';
import {
  CHANNEL_TYPE_LABELS,
  formatRelativeTimeAr,
  isDeviceOnline,
} from '@/lib/format';
import type { ChannelItem, ChannelType, MemberRole, RegisteredDevice } from '@/lib/types';

export function OnboardingView({
  initialChannels,
  initialDevices,
  memberRole,
  sellerId,
}: {
  initialChannels: ChannelItem[];
  initialDevices: RegisteredDevice[];
  memberRole: MemberRole;
  sellerId: string;
}) {
  const isOwner = memberRole === 'OWNER';
  const canRunTest = memberRole === 'OWNER' || memberRole === 'MODERATOR';

  const [channels, setChannels] = useState<ChannelItem[]>(initialChannels);
  const [devices, setDevices] = useState<RegisteredDevice[]>(initialDevices);

  // Channel form state
  const [channelType, setChannelType] = useState<ChannelType>('WHATSAPP_FORWARD');
  const [phoneNumberId, setPhoneNumberId] = useState('');
  const [wabaId, setWabaId] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [savingChannel, setSavingChannel] = useState(false);

  // Device form state
  const [deviceLabel, setDeviceLabel] = useState('');
  const [appVersion, setAppVersion] = useState('1.0.0');
  const [savingDevice, setSavingDevice] = useState(false);
  const [oneTimeDeviceToken, setOneTimeDeviceToken] = useState<{
    label: string;
    token: string;
  } | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);

  // Synthetic test round-trip state
  const [runningTest, setRunningTest] = useState(false);
  const [testResult, setTestResult] = useState<{
    proofId: string;
    evidenceId: string;
    ref: string;
  } | null>(null);

  const [error, setError] = useState<string | null>(null);

  async function handleAddChannel(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavingChannel(true);
    try {
      const created = await clientApi.createChannel({
        type: channelType,
        ...(channelType !== 'WHATSAPP_FORWARD'
          ? {
              phoneNumberId: phoneNumberId.trim(),
              wabaId: wabaId.trim() || undefined,
              accessToken: accessToken.trim(),
            }
          : {}),
      });
      setChannels((prev) => [...prev, created]);
      setPhoneNumberId('');
      setWabaId('');
      setAccessToken('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر ربط قناة واتساب');
    } finally {
      setSavingChannel(false);
    }
  }

  async function handleDeleteChannel(id: string) {
    setError(null);
    try {
      await clientApi.deleteChannel(id);
      setChannels((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر حذف القناة');
    }
  }

  async function handleRegisterDevice(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (deviceLabel.trim().length < 2) {
      setError('أدخل اسماً واضحاً للجهاز (حرفان على الأقل)');
      return;
    }

    setSavingDevice(true);
    try {
      const res = await clientApi.registerDevice({
        deviceLabel: deviceLabel.trim(),
        appVersion: appVersion.trim() || '1.0.0',
      });
      setDevices((prev) => [...prev, { ...res.device, hasToken: true }]);
      setOneTimeDeviceToken({ label: res.device.deviceLabel, token: res.token });
      setCopiedToken(false);
      setDeviceLabel('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تسجيل الجهاز');
    } finally {
      setSavingDevice(false);
    }
  }

  async function handleDeleteDevice(id: string) {
    setError(null);
    try {
      await clientApi.deleteDevice(id);
      setDevices((prev) => prev.filter((d) => d.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر إزالة الجهاز');
    }
  }

  async function handleCopyToken(token: string) {
    try {
      await navigator.clipboard.writeText(token);
      setCopiedToken(true);
    } catch {
      setCopiedToken(false);
    }
  }

  async function handleRunTest() {
    setError(null);
    setRunningTest(true);
    try {
      const res = await clientApi.runTestRoundtrip();
      setTestResult({ proofId: res.proofId, evidenceId: res.evidenceId, ref: res.ref });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تشغيل اختبار المطابقة');
    } finally {
      setRunningTest(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
          الربط والأجهزة والاختبار
        </h1>
        <p className="mt-1 text-sm text-[var(--ink-secondary)]">
          إعداد قناة واتساب، تسجيل موبايل الأندرويد المستقبل لإشعارات التحويل، واختبار دورة المطابقة
          كاملة.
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

      {/* 1. WhatsApp Channels (OWNER-only) */}
      <section className="surface-panel p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-[var(--ink-primary)]" />
            <h2 className="text-base font-bold text-[var(--ink-primary)]">
              1. قنوات واتساب المتصلة
            </h2>
          </div>
          {!isOwner && <TonePill tone="slate">للمالك فقط</TonePill>}
        </div>

        {!isOwner ? (
          <p className="text-sm text-[var(--ink-secondary)]">
            إضافة أو تعديل قنوات واتساب متاح لصاحب المتجر (المالك) فقط.
          </p>
        ) : (
          <>
            {channels.length > 0 && (
              <div className="divide-y divide-[var(--border-hairline)] rounded-md border border-[var(--border-hairline)]">
                {channels.map((ch) => (
                  <div
                    key={ch.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[var(--ink-primary)]">
                          {CHANNEL_TYPE_LABELS[ch.type]}
                        </span>
                        <TonePill tone={ch.isActive ? 'emerald' : 'slate'}>
                          {ch.isActive ? 'نشط' : 'متوقف'}
                        </TonePill>
                      </div>
                      {ch.phoneNumberId && (
                        <p className="mt-0.5 text-xs text-[var(--ink-muted)] tabular-nums">
                          Phone Number ID: <span dir="ltr">{ch.phoneNumberId}</span>
                          {ch.wabaId ? ` — WABA: ${ch.wabaId}` : ''}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteChannel(ch.id)}
                      className="btn-danger h-9 min-h-0 px-3 text-xs"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>إزالة</span>
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleAddChannel} className="space-y-4">
              <div>
                <label className="mb-2 block text-xs font-semibold text-[var(--ink-secondary)]">
                  اختر وضع التشغيل
                </label>
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                  {(
                    [
                      {
                        type: 'WHATSAPP_FORWARD',
                        title: 'تحويل الصور لرقم تمام',
                        desc: 'أسرع بداية بدون Meta API — حوّل صور الإيصالات من واتسابك لرقم تمام.',
                      },
                      {
                        type: 'WHATSAPP_DEDICATED',
                        title: 'رقم واتساب API مخصص',
                        desc: 'ربط مباشر مع Cloud API للرد التلقائي على العملاء.',
                      },
                      {
                        type: 'WHATSAPP_COEXISTENCE',
                        title: 'تعايش واتساب بيزنس',
                        desc: 'تشغيل Cloud API بجانب تطبيق WhatsApp Business على نفس الرقم.',
                      },
                    ] as const
                  ).map((opt) => {
                    const selected = channelType === opt.type;
                    return (
                      <button
                        key={opt.type}
                        type="button"
                        onClick={() => setChannelType(opt.type)}
                        className={`rounded-md border p-3.5 text-right transition-colors ${
                          selected
                            ? 'border-[var(--ink-primary)] bg-[var(--bg-subtle)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <p className="text-sm font-bold text-[var(--ink-primary)]">{opt.title}</p>
                        <p className="mt-1 text-xs leading-5 text-[var(--ink-secondary)]">
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {channelType !== 'WHATSAPP_FORWARD' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="phoneNumberId"
                      className="mb-1 block text-xs font-semibold text-[var(--ink-secondary)]"
                    >
                      Meta Phone Number ID
                    </label>
                    <input
                      id="phoneNumberId"
                      type="text"
                      dir="ltr"
                      required
                      value={phoneNumberId}
                      onChange={(e) => setPhoneNumberId(e.target.value)}
                      placeholder="123456789012345"
                      className="field-input text-left tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="wabaId"
                      className="mb-1 block text-xs font-semibold text-[var(--ink-secondary)]"
                    >
                      WABA ID (اختياري)
                    </label>
                    <input
                      id="wabaId"
                      type="text"
                      dir="ltr"
                      value={wabaId}
                      onChange={(e) => setWabaId(e.target.value)}
                      placeholder="987654321098765"
                      className="field-input text-left tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="accessToken"
                      className="mb-1 block text-xs font-semibold text-[var(--ink-secondary)]"
                    >
                      Permanent Access Token
                    </label>
                    <input
                      id="accessToken"
                      type="password"
                      dir="ltr"
                      required
                      value={accessToken}
                      onChange={(e) => setAccessToken(e.target.value)}
                      placeholder="EAAG..."
                      className="field-input text-left"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <button type="submit" disabled={savingChannel} className="btn-primary">
                  <Plus className="h-4 w-4" />
                  <span>{savingChannel ? 'جاري الربط والتحقق...' : 'إضافة القناة'}</span>
                </button>
              </div>
            </form>
          </>
        )}
      </section>

      {/* 2. Android Device Registration */}
      <section className="surface-panel p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-[var(--ink-primary)]" />
            <h2 className="text-base font-bold text-[var(--ink-primary)]">
              2. أجهزة أندرويد المستقبلة للإشعارات
            </h2>
          </div>
          <span className="text-xs text-[var(--ink-muted)] tabular-nums">
            معرّف المتجر: <span dir="ltr">{sellerId}</span>
          </span>
        </div>

        {/* One-time device token banner */}
        {oneTimeDeviceToken && (
          <div className="rounded-md border border-[var(--tone-amber-border)] bg-[var(--tone-amber-bg)] p-4">
            <p className="text-sm font-bold text-[var(--tone-amber-fg)]">
              تم تسجيل الجهاز «{oneTimeDeviceToken.label}» — احفظ رمز الجهاز الآن
            </p>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              يظهر هذا الرمز مرة واحدة فقط. ألصقه داخل تطبيق تمام للأندرويد لربط الإشعارات بأمان.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <code
                dir="ltr"
                className="flex-1 overflow-x-auto rounded border border-[var(--border-strong)] bg-white px-3 py-2 text-xs font-bold text-[var(--ink-primary)] tabular-nums"
              >
                {oneTimeDeviceToken.token}
              </code>
              <button
                type="button"
                onClick={() => void handleCopyToken(oneTimeDeviceToken.token)}
                className="btn-primary h-10 min-h-0 px-3.5 text-xs"
              >
                {copiedToken ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span>{copiedToken ? 'تم النسخ' : 'نسخ الرمز'}</span>
              </button>
            </div>
          </div>
        )}

        {devices.length > 0 ? (
          <div className="divide-y divide-[var(--border-hairline)] rounded-md border border-[var(--border-hairline)]">
            {devices.map((dev) => {
              const online = isDeviceOnline(dev.lastHeartbeatAt, dev.offlineAlerted);
              return (
                <div
                  key={dev.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[var(--ink-primary)]">
                        {dev.deviceLabel}
                      </span>
                      <TonePill tone={online ? 'emerald' : 'crimson'}>
                        {online ? 'متصل' : 'غير متصل'}
                      </TonePill>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--ink-muted)] tabular-nums">
                      آخر نبضة: {formatRelativeTimeAr(dev.lastHeartbeatAt)} — الإصدار{' '}
                      <span dir="ltr">{dev.appVersion}</span>
                    </p>
                  </div>

                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteDevice(dev.id)}
                      className="btn-danger h-9 min-h-0 px-3 text-xs"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>إلغاء الربط</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-[var(--ink-muted)]">لا توجد أجهزة مسجلة حتى الآن.</p>
        )}

        {isOwner && (
          <form onSubmit={handleRegisterDevice} className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-6">
              <label
                htmlFor="deviceLabel"
                className="mb-1 block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                اسم الجهاز
              </label>
              <input
                id="deviceLabel"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={deviceLabel}
                onChange={(e) => setDeviceLabel(e.target.value)}
                placeholder="مثال: موبايل الكاشير - فرع مدينة نصر"
                className="field-input"
              />
            </div>
            <div className="sm:col-span-3">
              <label
                htmlFor="appVersion"
                className="mb-1 block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                إصدار التطبيق
              </label>
              <input
                id="appVersion"
                type="text"
                dir="ltr"
                value={appVersion}
                onChange={(e) => setAppVersion(e.target.value)}
                className="field-input text-left tabular-nums"
              />
            </div>
            <div className="flex items-end sm:col-span-3">
              <button type="submit" disabled={savingDevice} className="btn-primary w-full">
                <Plus className="h-4 w-4" />
                <span>{savingDevice ? 'جاري التسجيل...' : 'تسجيل جهاز جديد'}</span>
              </button>
            </div>
          </form>
        )}
      </section>

      {/* 3. End-to-End Test Round-Trip */}
      {canRunTest && (
        <section className="surface-panel p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <FlaskConical className="h-4 w-4 text-[var(--ink-primary)]" />
                <h2 className="text-base font-bold text-[var(--ink-primary)]">
                  3. اختبار دورة المطابقة (تجريبي)
                </h2>
              </div>
              <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                ينشئ إيصالاً تجريبياً بقيمة 100.00 جنيه مع إشعار تحويل مطابق (لا يُحسب في إجمالي
                مبيعات اليوم) للتأكد من عمل محرك المطابقة.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void handleRunTest()}
              disabled={runningTest}
              className="btn-emerald shrink-0"
            >
              <FlaskConical className="h-4 w-4" />
              <span>{runningTest ? 'جاري الاختبار...' : 'تشغيل اختبار الآن'}</span>
            </button>
          </div>

          {testResult && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--tone-emerald-border)] bg-[var(--tone-emerald-bg)] px-4 py-3 text-xs">
              <div>
                <p className="font-bold text-[var(--tone-emerald-fg)]">
                  تم إرسال الاختبار لمحرك المطابقة بنجاح
                </p>
                <p className="mt-0.5 text-[var(--ink-secondary)] tabular-nums">
                  المرجع التجريبي: <strong dir="ltr">{testResult.ref}</strong>
                </p>
              </div>
              <Link
                href={`/proofs/${testResult.proofId}`}
                className="inline-flex h-9 items-center gap-1 rounded-md border border-[var(--tone-emerald-border)] bg-white px-3 font-semibold text-[var(--tone-emerald-fg)] hover:bg-[var(--bg-inset)]"
              >
                <span>معاينة الإيصال التجريبي</span>
                <ArrowUpLeft className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
