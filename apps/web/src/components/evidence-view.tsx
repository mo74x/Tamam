'use client';

import { ArrowUpLeft, ArrowUpRight, CheckCircle2, ClipboardPaste, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { TonePill } from '@/components/status-badge';
import { useUiPreferences } from '@/components/ui-preferences-provider';
import { ApiError, clientApi } from '@/lib/api';
import {
  formatCairoDateTime,
  formatEgpFromPiasters,
  getEvidenceSourceLabel,
} from '@/lib/format';
import type { EvidenceRecord, MemberRole } from '@/lib/types';

type ClaimedFilter = 'all' | 'unclaimed' | 'claimed';

export function EvidenceView({
  initialItems,
  initialCursor,
  memberRole,
  initialError,
}: {
  initialItems: EvidenceRecord[];
  initialCursor: string | null;
  memberRole: MemberRole;
  initialError?: string | null;
}) {
  const { lang, isRtl } = useUiPreferences();
  const isEn = lang === 'en';
  const OpenArrow = isRtl ? ArrowUpLeft : ArrowUpRight;

  const [items, setItems] = useState<EvidenceRecord[]>(initialItems);
  const [nextCursor, setNextCursor] = useState<string | null>(initialCursor);
  const [claimedFilter, setClaimedFilter] = useState<ClaimedFilter>('all');
  const [unparsedOnly, setUnparsedOnly] = useState(false);

  const [rawText, setRawText] = useState('');
  const [pasting, setPasting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const canPaste = memberRole === 'OWNER' || memberRole === 'MODERATOR';

  async function fetchList(filter: ClaimedFilter) {
    setLoading(true);
    setError(null);
    try {
      const claimed = filter === 'all' ? undefined : filter === 'claimed';
      const res = await clientApi.listEvidence({ claimed, limit: 25 });
      setItems(res.items);
      setNextCursor(res.nextCursor);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : isEn
            ? 'Could not load evidence log.'
            : 'تعذر تحميل سجل رسائل التحويلات',
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleFilterChange(next: ClaimedFilter) {
    setClaimedFilter(next);
    await fetchList(next);
  }

  async function handleLoadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setError(null);
    try {
      const claimed = claimedFilter === 'all' ? undefined : claimedFilter === 'claimed';
      const res = await clientApi.listEvidence({ claimed, cursor: nextCursor, limit: 25 });
      setItems((prev) => [...prev, ...res.items]);
      setNextCursor(res.nextCursor);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : isEn
            ? 'Could not load more evidence items.'
            : 'تعذر تحميل المزيد من الرسائل',
      );
    } finally {
      setLoadingMore(false);
    }
  }

  async function handlePasteSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    const trimmed = rawText.trim();
    if (trimmed.length < 8) {
      setError(
        isEn
          ? 'Paste the full bank or wallet transfer SMS (at least 8 characters).'
          : 'أدخل نص رسالة التحويل البنكي أو المحفظة بالكامل (8 أحرف على الأقل)',
      );
      return;
    }

    setPasting(true);
    try {
      const res = await clientApi.ingestManualEvidence({ rawText: trimmed });
      if (res.accepted) {
        setRawText('');
        setFeedback(
          isEn
            ? 'SMS accepted and queued for parsing & automatic matching.'
            : 'تم استلام الرسالة وإرسالها للتحليل والمطابقة التلقائية.',
        );
        setTimeout(() => {
          void fetchList(claimedFilter);
        }, 600);
      } else {
        setFeedback(
          res.reason === 'DUPLICATE'
            ? isEn
              ? 'This transfer SMS was already recorded.'
              : 'هذه الرسالة مسجلة بالفعل من قبل.'
            : isEn
              ? `Message ignored (${res.reason ?? 'unsupported'}).`
              : `تم تجاهل الرسالة (${res.reason ?? 'غير مدعومة'}).`,
        );
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : isEn
            ? 'Could not ingest manual SMS.'
            : 'تعذر حفظ رسالة التحويل',
      );
    } finally {
      setPasting(false);
    }
  }

  const visibleItems = unparsedOnly
    ? items.filter((item) => item.parsedAmountPiasters === null)
    : items;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
            {isEn ? 'Transfer Evidence & Alerts' : 'رسائل وإشعارات التحويلات'}
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            {isEn
              ? 'Bank and wallet alerts captured from your store Android phone or pasted manually.'
              : 'سجل الإشعارات المستلمة من موبايل المتجر أو الملصوقة يدوياً لمطابقتها مع إيصالات العملاء.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void fetchList(claimedFilter)}
          disabled={loading}
          className="btn-secondary text-xs"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          {isEn ? 'Refresh log' : 'تحديث السجل'}
        </button>
      </div>

      {/* Manual SMS Paste Card */}
      {canPaste && (
        <section className="surface-panel p-5">
          <div className="flex items-center gap-2">
            <ClipboardPaste className="h-4 w-4 text-[var(--ink-primary)]" />
            <h2 className="text-sm font-bold text-[var(--ink-primary)]">
              {isEn ? 'Paste Bank / Wallet SMS Manually' : 'لصق رسالة بنك أو محفظة يدوياً'}
            </h2>
          </div>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
            {isEn
              ? 'Paste an InstaPay, Vodafone Cash, CIB, or NBE alert to parse the amount and auto-match waiting proofs.'
              : 'انسخ نص رسالة SMS أو إشعار إنستاباي / فودافون كاش وألصقه هنا، وسيقوم تمام بتحليل المبلغ والمرجع ومطابقته مع أي إيصال منتظر.'}
          </p>

          <form onSubmit={handlePasteSubmit} className="mt-4 space-y-3">
            <textarea
              rows={3}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={
                isEn
                  ? 'e.g. Credited 1,250.00 EGP via InstaPay from 01012345678 Ref 987654321...'
                  : 'مثال: تم استلام مبلغ 1250.00 جنيه من 01012345678 رقم العملية 987654321 ...'
              }
              className="field-input min-h-[96px] py-2.5 leading-relaxed"
            />

            {feedback && (
              <div className="flex items-center gap-2 rounded-md border border-[var(--tone-emerald-border)] bg-[var(--tone-emerald-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--tone-emerald-fg)]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{feedback}</span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-md border border-[var(--tone-crimson-border)] bg-[var(--tone-crimson-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--tone-crimson-fg)]"
              >
                {error}
              </div>
            )}

            <div className="flex items-center justify-end">
              <button type="submit" disabled={pasting} className="btn-primary">
                {pasting
                  ? isEn
                    ? 'Parsing...'
                    : 'جاري التحليل...'
                  : isEn
                    ? 'Ingest & match SMS'
                    : 'إضافة ومطابقة الرسالة'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Filter bar + Evidence table */}
      <section className="surface-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-4 py-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { value: 'all', labelAr: 'الكل', labelEn: 'All' },
                { value: 'unclaimed', labelAr: 'غير مرتبطة', labelEn: 'Unclaimed' },
                { value: 'claimed', labelAr: 'مرتبطة بإيصال', labelEn: 'Claimed' },
              ] as const
            ).map((tab) => {
              const active = claimedFilter === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => void handleFilterChange(tab.value)}
                  className={`min-h-[38px] rounded-md border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--brand-solid)] bg-[var(--brand-solid)] text-[var(--bg-canvas)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  {isEn ? tab.labelEn : tab.labelAr}
                </button>
              );
            })}
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--ink-secondary)]">
            <input
              type="checkbox"
              checked={unparsedOnly}
              onChange={(e) => setUnparsedOnly(e.target.checked)}
              className="h-4 w-4 rounded accent-[var(--tone-emerald-fg)]"
            />
            <span>{isEn ? 'Show unparsed only' : 'إظهار غير مقروءة المبلغ فقط'}</span>
          </label>
        </div>

        {visibleItems.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-base font-bold text-[var(--ink-primary)]">
              {isEn
                ? 'No transfer alerts match this filter'
                : 'لا توجد رسائل تحويلات مطابقة للتصفية الحالية'}
            </p>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              {isEn
                ? 'Alerts arrive automatically from your store Android phone or manual paste above.'
                : 'تصل الرسائل تلقائياً من جهاز المتجر أو عبر اللصق اليدوي أعلاه.'}
            </p>
          </div>
        ) : (
          <>
            <div className="divide-y divide-[var(--border-hairline)]">
              {visibleItems.map((ev) => {
                const isUnparsed = ev.parsedAmountPiasters === null;
                const isClaimed = Boolean(ev.claimedByProofId);
                return (
                  <div
                    key={ev.id}
                    className="flex flex-col gap-3 p-4 transition-colors hover:bg-[var(--bg-inset)] sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-bold text-[var(--ink-primary)] tabular-nums">
                          {isUnparsed
                            ? isEn
                              ? 'Unparsed amount'
                              : 'لم يُقرأ المبلغ'
                            : formatEgpFromPiasters(ev.parsedAmountPiasters, { lang })}
                        </span>
                        {isClaimed ? (
                          <TonePill tone="emerald">{isEn ? 'Claimed' : 'مرتبط'}</TonePill>
                        ) : (
                          <TonePill tone="slate">{isEn ? 'Available' : 'متاح للربط'}</TonePill>
                        )}
                        {isUnparsed && (
                          <TonePill tone="amber">{isEn ? 'Unparsed' : 'غير مقروء'}</TonePill>
                        )}
                        <span className="text-xs text-[var(--ink-muted)]">
                          {getEvidenceSourceLabel(ev.source, lang)}
                          {ev.senderApp ? ` (${ev.senderApp})` : ''}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--ink-secondary)]">
                        {ev.parsedRef && (
                          <span>
                            {isEn ? 'Ref: ' : 'المرجع: '}
                            <strong dir="ltr" className="tabular-nums">
                              #{ev.parsedRef}
                            </strong>
                          </span>
                        )}
                        {ev.parsedSender && (
                          <span>
                            {isEn ? 'Sender: ' : 'المرسل: '}
                            <strong>{ev.parsedSender}</strong>
                          </span>
                        )}
                        <span>
                          {isEn ? 'Parser: ' : 'المحلل: '}
                          <strong dir="ltr">{ev.parserName}</strong>
                        </span>
                        <span className="tabular-nums text-[var(--ink-muted)]">
                          {formatCairoDateTime(ev.receivedAt, lang)}
                        </span>
                      </div>

                      {ev.rawText && (
                        <p className="rounded border border-[var(--border-hairline)] bg-[var(--bg-inset)] px-3 py-2 text-xs leading-6 text-[var(--ink-secondary)]">
                          {ev.rawText}
                        </p>
                      )}
                    </div>

                    {ev.claimedByProofId && (
                      <Link
                        href={`/proofs/${ev.claimedByProofId}`}
                        className="inline-flex h-9 shrink-0 items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                      >
                        <span>{isEn ? 'Open proof' : 'فتح الإيصال'}</span>
                        <OpenArrow className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>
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
                  {loadingMore
                    ? isEn
                      ? 'Loading...'
                      : 'جاري التحميل...'
                    : isEn
                      ? 'Load more'
                      : 'تحميل المزيد'}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
