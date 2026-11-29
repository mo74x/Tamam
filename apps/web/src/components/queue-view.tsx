'use client';

import {
  AlertTriangle,
  ArrowUpLeft,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldAlert,
  Smartphone,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StatusBadge, TonePill } from '@/components/status-badge';
import { ApiError, clientApi } from '@/lib/api';
import {
  formatCairoDateTime,
  formatEgpFromPiasters,
  formatReasonAr,
  formatRelativeTimeAr,
  isDeviceOnline,
  PAYMENT_METHOD_LABELS,
} from '@/lib/format';
import type { DailySummaryResponse, ProofListItem, ProofStatus } from '@/lib/types';

const STATUS_TABS: Array<{ value: ProofStatus | ''; label: string }> = [
  { value: '', label: 'الكل' },
  { value: 'WAITING', label: 'في الانتظار' },
  { value: 'SUSPICIOUS', label: 'مشبوه' },
  { value: 'UNMATCHED', label: 'غير مطابق' },
  { value: 'CONFIRMED', label: 'مؤكد' },
  { value: 'REJECTED', label: 'مرفوض' },
];

export function QueueView({
  initialSummary,
  initialProofs,
  initialCursor,
  initialError,
}: {
  initialSummary: DailySummaryResponse | null;
  initialProofs: ProofListItem[];
  initialCursor: string | null;
  initialError?: string | null;
}) {
  const [summary, setSummary] = useState<DailySummaryResponse | null>(initialSummary);
  const [proofs, setProofs] = useState<ProofListItem[]>(initialProofs);
  const [nextCursor, setNextCursor] = useState<string | null>(initialCursor);
  const [statusFilter, setStatusFilter] = useState<ProofStatus | ''>('');
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date>(() => new Date());

  const hasWaiting =
    (summary?.counts.WAITING ?? 0) > 0 ||
    (summary?.counts.PROCESSING ?? 0) > 0 ||
    proofs.some((p) => p.status === 'WAITING' || p.status === 'PROCESSING');

  const statusFilterRef = useRef(statusFilter);
  statusFilterRef.current = statusFilter;

  const refreshQueue = useCallback(async (filter: ProofStatus | '', silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const [sumRes, listRes] = await Promise.all([
        clientApi.getDailySummary(),
        clientApi.listProofs({ status: filter, limit: 20 }),
      ]);
      // Avoid overwriting if user switched tabs while request was in flight
      if (statusFilterRef.current !== filter) return;
      setSummary(sumRes);
      setProofs(listRes.items);
      setNextCursor(listRes.nextCursor);
      setLastSyncedAt(new Date());
    } catch (err) {
      if (!silent) {
        setError(err instanceof ApiError ? err.message : 'تعذر تحديث قائمة الإيصالات');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  // Poll every 5 seconds while there are WAITING or PROCESSING proofs
  useEffect(() => {
    if (!hasWaiting) return;
    const timer = setInterval(() => {
      void refreshQueue(statusFilterRef.current, true);
    }, 5000);
    return () => clearInterval(timer);
  }, [hasWaiting, refreshQueue]);

  function handleSelectStatus(next: ProofStatus | '') {
    setStatusFilter(next);
    void refreshQueue(next, false);
  }

  async function handleLoadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setError(null);
    try {
      const res = await clientApi.listProofs({
        status: statusFilter,
        cursor: nextCursor,
        limit: 20,
      });
      setProofs((prev) => [...prev, ...res.items]);
      setNextCursor(res.nextCursor);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تحميل المزيد من الإيصالات');
    } finally {
      setLoadingMore(false);
    }
  }

  const confirmedCount = summary?.counts.CONFIRMED ?? 0;
  const waitingCount = (summary?.counts.WAITING ?? 0) + (summary?.counts.PROCESSING ?? 0);
  const suspiciousCount = summary?.counts.SUSPICIOUS ?? 0;
  const unmatchedCount = summary?.counts.UNMATCHED ?? 0;

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
            طابور الإيصالات اليومي
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            متابعة التحويلات الواردة اليوم بتوقيت القاهرة{' '}
            {summary?.date && (
              <span dir="ltr" className="font-semibold text-[var(--ink-primary)] tabular-nums">
                ({summary.date})
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasWaiting && (
            <TonePill tone="amber">
              <span className="live-dot h-2 w-2 rounded-full bg-[var(--tone-amber-fg)]" />
              تحديث تلقائي كل 5 ثوانٍ
            </TonePill>
          )}
          <button
            type="button"
            onClick={() => void refreshQueue(statusFilter, false)}
            disabled={loading}
            className="btn-secondary text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            تحديث الآن
          </button>
        </div>
      </div>

      {/* Daily KPI strip */}
      <section aria-label="ملخص اليوم" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="surface-panel p-4 sm:col-span-2 lg:col-span-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--ink-muted)]">
              إجمالي المؤكد اليوم
            </span>
            <CheckCircle2 className="h-4 w-4 text-[var(--tone-emerald-fg)]" />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-[var(--ink-primary)] tabular-nums">
            {summary ? formatEgpFromPiasters(summary.confirmedAmountPiasters) : '0.00 ج.م'}
          </p>
          <p className="mt-1 text-xs text-[var(--ink-secondary)] tabular-nums">
            {confirmedCount} تحويل مؤكد اليوم
          </p>
        </div>

        <div className="surface-panel p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--ink-muted)]">في الانتظار</span>
            <Clock className="h-4 w-4 text-[var(--tone-amber-fg)]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[var(--ink-primary)] tabular-nums">
            {waitingCount}
          </p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">بانتظار إشعار البنك</p>
        </div>

        <div className="surface-panel p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--ink-muted)]">مشبوه للمراجعة</span>
            <ShieldAlert className="h-4 w-4 text-[var(--tone-crimson-fg)]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[var(--ink-primary)] tabular-nums">
            {suspiciousCount}
          </p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">يحتاج قراراً يدوياً</p>
        </div>

        <div className="surface-panel p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--ink-muted)]">غير مطابق</span>
            <AlertTriangle className="h-4 w-4 text-[var(--tone-slate-fg)]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[var(--ink-primary)] tabular-nums">
            {unmatchedCount}
          </p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">لم يرتبط بتحويل</p>
        </div>
      </section>

      {/* Connected devices health strip */}
      <section className="surface-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)]">
            <Smartphone className="h-4 w-4 text-[var(--ink-muted)]" />
            <span>حالة أجهزة المتجر:</span>
          </div>
          {summary && summary.devices.length > 0 ? (
            summary.devices.map((dev) => {
              const online = isDeviceOnline(dev.lastHeartbeatAt, dev.offlineAlerted);
              return (
                <TonePill key={dev.id} tone={online ? 'emerald' : 'crimson'}>
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      online
                        ? 'live-dot bg-[var(--tone-emerald-fg)]'
                        : 'bg-[var(--tone-crimson-fg)]'
                    }`}
                  />
                  <span>{dev.deviceLabel}</span>
                  <span className="opacity-75">
                    ({online ? formatRelativeTimeAr(dev.lastHeartbeatAt) : 'غير متصل'})
                  </span>
                </TonePill>
              );
            })
          ) : (
            <span className="text-xs text-[var(--ink-muted)]">
              لا توجد أجهزة أندرويد مسجلة بعد —{' '}
              <Link
                href="/onboarding"
                className="font-semibold text-[var(--ink-primary)] underline underline-offset-2"
              >
                سجّل جهاز المتجر الآن
              </Link>
            </span>
          )}
        </div>
        <span className="text-[11px] text-[var(--ink-muted)] tabular-nums">
          آخر تحديث:{' '}
          {lastSyncedAt.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
        </span>
      </section>

      {/* Status filter tabs & Queue table */}
      <section className="surface-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-4 py-3">
          <div role="tablist" aria-label="تصفية الإيصالات" className="flex flex-wrap gap-1.5">
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.value;
              const count = tab.value ? summary?.counts[tab.value] : undefined;
              return (
                <button
                  key={tab.value || 'ALL'}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectStatus(tab.value)}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-white'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <span>{tab.label}</span>
                  {count !== undefined && count > 0 && (
                    <span
                      className={`rounded px-1.5 py-0.2 text-[11px] tabular-nums ${
                        active ? 'bg-white/20 text-white' : 'bg-[var(--bg-subtle)] text-[var(--ink-primary)]'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <Link
            href="/evidence"
            className="text-xs font-semibold text-[var(--ink-secondary)] underline-offset-2 hover:text-[var(--ink-primary)] hover:underline"
          >
            لصق رسالة بنك يدوياً ←
          </Link>
        </div>

        {error && (
          <div className="border-b border-[var(--tone-crimson-border)] bg-[var(--tone-crimson-bg)] px-4 py-3 text-sm font-medium text-[var(--tone-crimson-fg)]">
            {error}
          </div>
        )}

        {proofs.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-base font-bold text-[var(--ink-primary)]">
              لا توجد إيصالات في هذه القائمة حالياً
            </p>
            <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
              عندما يرسل عميل صورة إيصال عبر واتساب، ستظهر هنا تلقائياً خلال ثوانٍ.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-right text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-inset)] text-xs font-semibold text-[var(--ink-muted)]">
                    <th className="px-4 py-3">الحالة</th>
                    <th className="px-4 py-3">المبلغ</th>
                    <th className="px-4 py-3">الطريقة والمرجع</th>
                    <th className="px-4 py-3">العميل / المرسل</th>
                    <th className="px-4 py-3">السبب / الملاحظة</th>
                    <th className="px-4 py-3">الوقت</th>
                    <th className="px-4 py-3 text-left">مراجعة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {proofs.map((proof) => {
                    const reasonText = formatReasonAr(proof.statusReason);
                    return (
                      <tr
                        key={proof.id}
                        className="transition-colors hover:bg-[var(--bg-inset)]"
                      >
                        <td className="px-4 py-3.5 align-middle">
                          <StatusBadge status={proof.status} />
                        </td>
                        <td className="px-4 py-3.5 align-middle font-bold text-[var(--ink-primary)] tabular-nums whitespace-nowrap">
                          {formatEgpFromPiasters(proof.extractedAmountPiasters)}
                        </td>
                        <td className="px-4 py-3.5 align-middle">
                          <div className="font-medium text-[var(--ink-primary)]">
                            {proof.extractedMethod
                              ? PAYMENT_METHOD_LABELS[proof.extractedMethod]
                              : 'غير محدد'}
                          </div>
                          {proof.extractedRef && (
                            <div
                              dir="ltr"
                              className="mt-0.5 text-xs text-[var(--ink-muted)] tabular-nums text-right"
                            >
                              #{proof.extractedRef}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 align-middle">
                          <div className="font-medium text-[var(--ink-primary)]">
                            {proof.customer?.displayName ||
                              proof.extractedSender ||
                              'عميل غير مسجل'}
                          </div>
                          {proof.customer?.phone && (
                            <div
                              dir="ltr"
                              className="mt-0.5 text-xs text-[var(--ink-muted)] tabular-nums text-right"
                            >
                              {proof.customer.phone}
                            </div>
                          )}
                        </td>
                        <td className="max-w-[260px] px-4 py-3.5 align-middle text-xs text-[var(--ink-secondary)]">
                          {reasonText ? (
                            <span className="line-clamp-2">{reasonText}</span>
                          ) : proof.match ? (
                            <span className="text-[var(--tone-emerald-fg)] tabular-nums">
                              مطابقة تلقائية ({proof.match.score}%)
                            </span>
                          ) : (
                            <span className="text-[var(--ink-muted)]">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 align-middle text-xs text-[var(--ink-muted)] tabular-nums whitespace-nowrap">
                          {formatCairoDateTime(proof.createdAt)}
                        </td>
                        <td className="px-4 py-3.5 align-middle text-left">
                          <Link
                            href={`/proofs/${proof.id}`}
                            className="inline-flex h-9 items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                          >
                            <span>فتح</span>
                            <ArrowUpLeft className="h-3.5 w-3.5" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile stacked cards */}
            <div className="divide-y divide-[var(--border-hairline)] md:hidden">
              {proofs.map((proof) => {
                const reasonText = formatReasonAr(proof.statusReason);
                return (
                  <Link
                    key={proof.id}
                    href={`/proofs/${proof.id}`}
                    className="block p-4 transition-colors hover:bg-[var(--bg-inset)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge status={proof.status} />
                      <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                        {formatCairoDateTime(proof.createdAt)}
                      </span>
                    </div>
                    <div className="mt-2.5 flex items-baseline justify-between gap-2">
                      <span className="text-lg font-bold text-[var(--ink-primary)] tabular-nums">
                        {formatEgpFromPiasters(proof.extractedAmountPiasters)}
                      </span>
                      <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                        {proof.extractedMethod
                          ? PAYMENT_METHOD_LABELS[proof.extractedMethod]
                          : 'غير محدد'}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-xs text-[var(--ink-muted)]">
                      <span className="truncate">
                        {proof.customer?.displayName || proof.extractedSender || 'عميل'}
                      </span>
                      {proof.extractedRef && (
                        <span dir="ltr" className="tabular-nums">
                          #{proof.extractedRef}
                        </span>
                      )}
                    </div>
                    {reasonText && (
                      <p className="mt-2 rounded bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs text-[var(--ink-secondary)]">
                        {reasonText}
                      </p>
                    )}
                  </Link>
                );
              })}
            </div>

            {nextCursor && (
              <div className="border-t border-[var(--border-hairline)] p-4 text-center">
                <button
                  type="button"
                  onClick={() => void handleLoadMore()}
                  disabled={loadingMore}
                  className="btn-secondary"
                >
                  {loadingMore ? 'جاري التحميل...' : 'تحميل المزيد من الإيصالات'}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
