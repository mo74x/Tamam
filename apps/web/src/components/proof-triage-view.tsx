'use client';

import {
  AlertOctagon,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  ImageOff,
  Link2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { StatusBadge, TonePill } from '@/components/status-badge';
import { useUiPreferences } from '@/components/ui-preferences-provider';
import { ApiError, clientApi } from '@/lib/api';
import {
  egpToPiastersString,
  formatCairoDateTime,
  formatEgpFromPiasters,
  formatReason,
  getEvidenceSourceLabel,
  getPaymentMethodLabel,
  getRoleLabel,
} from '@/lib/format';
import type { EvidenceRecord, MemberRole, ProofDetailResponse } from '@/lib/types';

export function ProofTriageView({
  initialData,
  memberRole,
}: {
  initialData: ProofDetailResponse;
  memberRole: MemberRole;
}) {
  const { lang, isRtl } = useUiPreferences();
  const isEn = lang === 'en';
  const BackArrow = isRtl ? ArrowRight : ArrowLeft;

  const [data, setData] = useState<ProofDetailResponse>(initialData);
  const [selectedEvidenceId, setSelectedEvidenceId] = useState<string>('');
  const [manualEgp, setManualEgp] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [isFraud, setIsFraud] = useState<boolean>(false);

  const [refreshingUrl, setRefreshingUrl] = useState(false);
  const [imgRetried, setImgRetried] = useState(false);
  const [imgBroken, setImgBroken] = useState(false);

  const [submitting, setSubmitting] = useState<'confirm' | 'reject' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const { proof, candidates } = data;
  const canDecide =
    (memberRole === 'OWNER' || memberRole === 'MODERATOR') &&
    proof.status !== 'CONFIRMED' &&
    proof.status !== 'REJECTED' &&
    proof.status !== 'SUPERSEDED';

  const selectedCandidate: EvidenceRecord | undefined = candidates.find(
    (c) => c.id === selectedEvidenceId,
  );
  const needsManualAmount = Boolean(
    selectedCandidate && selectedCandidate.parsedAmountPiasters === null,
  );

  async function reloadProofDetail() {
    setRefreshingUrl(true);
    setError(null);
    try {
      const fresh = await clientApi.getProofDetail(proof.id);
      setData(fresh);
      setImgBroken(false);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : isEn
            ? 'Could not refresh proof details.'
            : 'تعذر تحديث بيانات الإيصال',
      );
    } finally {
      setRefreshingUrl(false);
    }
  }

  async function handleImageError() {
    if (!imgRetried) {
      setImgRetried(true);
      await reloadProofDetail();
    } else {
      setImgBroken(true);
    }
  }

  async function handleConfirm() {
    setError(null);
    setSuccess(null);

    let manualAmountPiasters: string | undefined;
    if (needsManualAmount) {
      const converted = egpToPiastersString(manualEgp);
      if (!converted) {
        setError(
          isEn
            ? 'Enter a valid EGP amount (e.g. 450 or 450.50).'
            : 'أدخل مبلغ التحويل بالجنيه بشكل صحيح (مثال: 450 أو 450.50)',
        );
        return;
      }
      manualAmountPiasters = converted;
    }

    setSubmitting('confirm');
    try {
      await clientApi.confirmProof(proof.id, {
        ...(selectedEvidenceId ? { evidenceId: selectedEvidenceId } : {}),
        ...(manualAmountPiasters ? { manualAmountPiasters } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      await reloadProofDetail();
      setSelectedEvidenceId('');
      setManualEgp('');
      setNote('');
      setSuccess(
        isEn
          ? 'Proof confirmed and buyer confirmation queued.'
          : 'تم تأكيد الإيصال وإرسال إشعار التأكيد بنجاح.',
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : isEn
            ? 'Could not confirm proof.'
            : 'تعذر تأكيد الإيصال',
      );
    } finally {
      setSubmitting(null);
    }
  }

  async function handleReject() {
    setError(null);
    setSuccess(null);
    setSubmitting('reject');
    try {
      await clientApi.rejectProof(proof.id, {
        isFraud,
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      await reloadProofDetail();
      setNote('');
      setSuccess(
        isFraud
          ? isEn
            ? 'Proof rejected and marked as fraud to penalize buyer trust score.'
            : 'تم رفض الإيصال وتسجيله كمؤشر احتيال لخفض تقييم المرسل.'
          : isEn
            ? 'Proof rejected.'
            : 'تم رفض الإيصال بنجاح.',
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : isEn
            ? 'Could not reject proof.'
            : 'تعذر رفض الإيصال',
      );
    } finally {
      setSubmitting(null);
    }
  }

  const trustScore = proof.customer?.trustScore ?? null;
  const trustTone =
    trustScore === null
      ? 'slate'
      : trustScore >= 70
        ? 'emerald'
        : trustScore >= 40
          ? 'amber'
          : 'crimson';

  const reasonText = formatReason(proof.statusReason, lang);

  return (
    <div className="space-y-6">
      {/* Top breadcrumb + status */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
          >
            <BackArrow className="h-4 w-4" />
            {isEn ? 'Back to queue' : 'العودة للطابور'}
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold text-[var(--ink-primary)]">
                {isEn ? 'Proof Triage' : 'مراجعة الإيصال'}
              </h1>
              <StatusBadge status={proof.status} />
            </div>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)] tabular-nums">
              {isEn ? 'Submitted ' : 'أُرسل في '}
              {formatCairoDateTime(proof.createdAt, lang)} — {isEn ? 'ID: ' : 'المعرف: '}
              <span dir="ltr">{proof.id}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void reloadProofDetail()}
          disabled={refreshingUrl}
          className="btn-secondary text-xs"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshingUrl ? 'animate-spin' : ''}`} />
          {isEn ? 'Refresh data & image URL' : 'تحديث البيانات ورابط الصورة'}
        </button>
      </div>

      {reasonText && (
        <div className="rounded-md border border-[var(--tone-amber-border)] bg-[var(--tone-amber-bg)] px-4 py-3 text-sm font-semibold text-[var(--tone-amber-fg)]">
          {isEn ? 'Reason: ' : 'سبب الحالة: '}
          {reasonText}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-md border border-[var(--tone-crimson-border)] bg-[var(--tone-crimson-bg)] px-4 py-3 text-sm font-medium text-[var(--tone-crimson-fg)]"
        >
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-md border border-[var(--tone-emerald-border)] bg-[var(--tone-emerald-bg)] px-4 py-3 text-sm font-semibold text-[var(--tone-emerald-fg)]">
          {success}
        </div>
      )}

      {/* Main 2-column triage grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Receipt Image Panel */}
        <section className="surface-panel flex flex-col overflow-hidden lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 py-3">
            <h2 className="text-sm font-bold text-[var(--ink-primary)]">
              {isEn ? 'Receipt Screenshot' : 'صورة الإيصال'}
            </h2>
            <div className="flex items-center gap-2.5">
              {proof.imageUrl && (
                <a
                  href={proof.imageUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                >
                  <span>{isEn ? 'Open full' : 'تكبير'}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  setImgRetried(false);
                  void reloadProofDetail();
                }}
                className="text-xs font-semibold text-[var(--ink-secondary)] underline underline-offset-2 hover:text-[var(--ink-primary)] cursor-pointer"
              >
                {isEn ? 'Refresh URL' : 'تجديد الرابط'}
              </button>
            </div>
          </div>

          <div className="flex min-h-[380px] flex-1 items-center justify-center bg-[var(--bg-inset)] p-4">
            {proof.imageUrl && !imgBroken ? (
              <img
                src={proof.imageUrl}
                alt={isEn ? 'Transfer receipt screenshot' : 'صورة إيصال التحويل'}
                onError={() => void handleImageError()}
                className="max-h-[580px] w-auto max-w-full rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] object-contain"
              />
            ) : (
              <div className="py-12 text-center">
                <ImageOff className="mx-auto h-10 w-10 text-[var(--ink-muted)]" />
                <p className="mt-3 text-sm font-semibold text-[var(--ink-secondary)]">
                  {imgBroken
                    ? isEn
                      ? 'Signed image URL expired'
                      : 'انتهت صلاحية رابط الصورة المؤقت'
                    : isEn
                      ? 'No image attached to this proof'
                      : 'لا توجد صورة مرفقة لهذا الإيصال'}
                </p>
                {imgBroken && (
                  <button
                    type="button"
                    onClick={() => {
                      setImgRetried(false);
                      void reloadProofDetail();
                    }}
                    className="btn-secondary mt-3 text-xs"
                  >
                    {isEn ? 'Reload image' : 'إعادة تحميل الصورة'}
                  </button>
                )}
              </div>
            )}
          </div>
          <p className="border-t border-[var(--border-hairline)] px-4 py-2.5 text-[11px] text-[var(--ink-muted)]">
            {isEn
              ? 'Receipt URLs are private and expire after 5 minutes to protect customer PII.'
              : 'روابط صور الإيصالات محمية ومؤقتة لمدة 5 دقائق فقط لحماية بيانات العملاء.'}
          </p>
        </section>

        {/* Extracted Fields, Trust Score, Candidates & Actions */}
        <div className="space-y-6 lg:col-span-7">
          {/* Extracted data */}
          <section className="surface-panel p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
              <h2 className="text-sm font-bold text-[var(--ink-primary)]">
                {isEn ? 'Extracted Receipt Fields' : 'البيانات المستخرجة من الإيصال'}
              </h2>
              <div className="flex items-center gap-2">
                {proof.isForwarded && (
                  <TonePill tone="slate">{isEn ? 'Forwarded' : 'رسالة محوّلة'}</TonePill>
                )}
                {proof.extractionConfidence !== null && (
                  <TonePill tone={proof.extractionConfidence >= 0.8 ? 'emerald' : 'amber'}>
                    {isEn ? 'Confidence: ' : 'دقة القراءة: '}
                    {Math.round(proof.extractionConfidence * 100)}%
                  </TonePill>
                )}
              </div>
            </div>

            <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-md bg-[var(--bg-inset)] p-3">
                <dt className="text-xs font-semibold text-[var(--ink-muted)]">
                  {isEn ? 'Extracted amount' : 'المبلغ المقروء'}
                </dt>
                <dd className="mt-1 text-xl font-bold text-[var(--ink-primary)] tabular-nums">
                  {formatEgpFromPiasters(proof.extractedAmountPiasters, { lang })}
                </dd>
              </div>
              <div className="rounded-md bg-[var(--bg-inset)] p-3">
                <dt className="text-xs font-semibold text-[var(--ink-muted)]">
                  {isEn ? 'Payment rail' : 'وسيلة الدفع'}
                </dt>
                <dd className="mt-1 text-base font-bold text-[var(--ink-primary)]">
                  {getPaymentMethodLabel(proof.extractedMethod, lang)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-[var(--ink-muted)]">
                  {isEn ? 'Reference ID' : 'الرقم المرجعي'}
                </dt>
                <dd dir="ltr" className="mt-0.5 text-sm font-semibold tabular-nums text-start">
                  {proof.extractedRef || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-[var(--ink-muted)]">
                  {isEn ? 'Sender name' : 'اسم المرسل'}
                </dt>
                <dd className="mt-0.5 text-sm font-semibold text-[var(--ink-primary)]">
                  {proof.extractedSender || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-[var(--ink-muted)]">
                  {isEn ? 'Transfer time' : 'توقيت التحويل'}
                </dt>
                <dd className="mt-0.5 text-sm text-[var(--ink-secondary)] tabular-nums">
                  {formatCairoDateTime(proof.extractedTime, lang)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-[var(--ink-muted)]">
                  {isEn ? 'WhatsApp reply phone' : 'رقم الرد على واتساب'}
                </dt>
                <dd
                  dir="ltr"
                  className="mt-0.5 text-sm text-[var(--ink-secondary)] tabular-nums text-start"
                >
                  {proof.replyToPhone || proof.customer?.phone || '—'}
                </dd>
              </div>
            </dl>
          </section>

          {/* Buyer trust score */}
          {proof.customer && (
            <section className="surface-panel p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[var(--ink-secondary)]" />
                  <h2 className="text-sm font-bold text-[var(--ink-primary)]">
                    {isEn ? 'Buyer Trust Score' : 'تقييم ثقة العميل'}
                  </h2>
                </div>
                <TonePill tone={trustTone}>
                  <span className="tabular-nums">{proof.customer.trustScore} / 100</span>
                </TonePill>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
                <span>{proof.customer.displayName || (isEn ? 'WhatsApp buyer' : 'عميل واتساب')}</span>
                <span dir="ltr" className="tabular-nums">
                  {proof.customer.phone}
                </span>
              </div>
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className={`h-full rounded-full transition-all ${
                    trustTone === 'emerald'
                      ? 'bg-[var(--tone-emerald-fg)]'
                      : trustTone === 'amber'
                        ? 'bg-[var(--tone-amber-fg)]'
                        : 'bg-[var(--tone-crimson-fg)]'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, proof.customer.trustScore))}%` }}
                />
              </div>
            </section>
          )}

          {/* Already matched evidence summary */}
          {proof.match && (
            <section className="surface-panel border-[var(--tone-emerald-border)] bg-[var(--tone-emerald-bg)] p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[var(--tone-emerald-fg)]">
                  <CheckCircle2 className="h-4 w-4" />
                  <h2 className="text-sm font-bold">
                    {isEn ? 'Linked Transfer Evidence' : 'تم ربط الإيصال بتحويل بنكي'}
                  </h2>
                </div>
                <TonePill tone="emerald">
                  {isEn ? `Match score: ${proof.match.score}%` : `درجة المطابقة: ${proof.match.score}%`}
                </TonePill>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-[var(--ink-muted)]">
                    {isEn ? 'Alert amount: ' : 'المبلغ في الإشعار: '}
                  </span>
                  <strong className="tabular-nums">
                    {formatEgpFromPiasters(proof.match.evidence.parsedAmountPiasters, { lang })}
                  </strong>
                </div>
                <div>
                  <span className="text-[var(--ink-muted)]">
                    {isEn ? 'Reference: ' : 'المرجع: '}
                  </span>
                  <strong dir="ltr" className="tabular-nums">
                    {proof.match.evidence.parsedRef || '—'}
                  </strong>
                </div>
                <div>
                  <span className="text-[var(--ink-muted)]">
                    {isEn ? 'Source: ' : 'المصدر: '}
                  </span>
                  <strong>{getEvidenceSourceLabel(proof.match.evidence.source, lang)}</strong>
                </div>
                <div>
                  <span className="text-[var(--ink-muted)]">
                    {isEn ? 'Decided by: ' : 'قرار بواسطة: '}
                  </span>
                  <strong>{getRoleLabel(proof.match.decidedBy, lang)}</strong>
                </div>
              </div>
              {proof.match.evidence.rawText && (
                <p className="mt-3 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 text-xs leading-6 text-[var(--ink-secondary)]">
                  {proof.match.evidence.rawText}
                </p>
              )}
              {proof.match.note && (
                <p className="mt-2 text-xs font-medium text-[var(--ink-primary)]">
                  {isEn ? 'Reviewer note: ' : 'ملاحظة المراجع: '}
                  {proof.match.note}
                </p>
              )}
            </section>
          )}

          {/* Manual Triage Controls */}
          {canDecide && (
            <section className="surface-panel space-y-5 p-5">
              <div>
                <h2 className="text-sm font-bold text-[var(--ink-primary)]">
                  {isEn ? 'Manual Decision & Evidence Linking' : 'قرار المراجعة وربط إشعار التحويل'}
                </h2>
                <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                  {isEn
                    ? 'Select an unclaimed transfer alert to link with this proof, or confirm manually after verifying your account.'
                    : 'اختر إشعار تحويل غير مرتبط لمطابقته مع هذا الإيصال، أو أكّد يدوياً بعد التحقق من حسابك.'}
                </p>
              </div>

              {/* Candidate unclaimed evidence list */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                    {isEn
                      ? `Unclaimed transfer alerts (${candidates.length})`
                      : `إشعارات تحويل غير مرتبطة (${candidates.length})`}
                  </span>
                  {selectedEvidenceId && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedEvidenceId('');
                        setManualEgp('');
                      }}
                      className="text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                    >
                      {isEn ? 'Clear selection' : 'إلغاء الاختيار'}
                    </button>
                  )}
                </div>

                {candidates.length === 0 ? (
                  <div className="rounded-md border border-dashed border-[var(--border-strong)] bg-[var(--bg-inset)] p-4 text-xs text-[var(--ink-muted)]">
                    {isEn ? 'No unclaimed transfer alerts right now. You can ' : 'لا توجد إشعارات تحويل غير مرتبطة حالياً. يمكنك '}
                    <Link
                      href="/evidence"
                      className="font-semibold text-[var(--ink-primary)] underline underline-offset-2"
                    >
                      {isEn ? 'paste a bank SMS manually' : 'لصق رسالة البنك يدوياً'}
                    </Link>{' '}
                    {isEn ? 'or confirm directly below.' : 'أو التأكيد اليدوي المباشر أدناه.'}
                  </div>
                ) : (
                  <div className="max-h-[280px] space-y-2 overflow-y-auto pe-1">
                    {candidates.map((cand) => {
                      const selected = selectedEvidenceId === cand.id;
                      const isUnparsed = cand.parsedAmountPiasters === null;
                      const exactAmountMatch =
                        !isUnparsed &&
                        proof.extractedAmountPiasters !== null &&
                        cand.parsedAmountPiasters === proof.extractedAmountPiasters;

                      return (
                        <button
                          key={cand.id}
                          type="button"
                          onClick={() => {
                            setSelectedEvidenceId(selected ? '' : cand.id);
                            setManualEgp('');
                          }}
                          className={`w-full rounded-md border p-3 text-start transition-colors cursor-pointer ${
                            selected
                              ? 'border-[var(--ink-primary)] bg-[var(--bg-subtle)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Link2 className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                              <span className="font-bold text-[var(--ink-primary)] tabular-nums">
                                {isUnparsed
                                  ? isEn
                                    ? 'Unparsed alert amount'
                                    : 'رسالة غير مقروءة المبلغ'
                                  : formatEgpFromPiasters(cand.parsedAmountPiasters, { lang })}
                              </span>
                              {exactAmountMatch && (
                                <TonePill tone="emerald">
                                  {isEn ? 'Exact amount' : 'نفس المبلغ'}
                                </TonePill>
                              )}
                              {isUnparsed && (
                                <TonePill tone="amber">
                                  {isEn ? 'Enter amount' : 'أدخل المبلغ يدوياً'}
                                </TonePill>
                              )}
                            </div>
                            <span className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                              {formatCairoDateTime(cand.receivedAt, lang)}
                            </span>
                          </div>

                          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--ink-secondary)]">
                            <span>{getEvidenceSourceLabel(cand.source, lang)}</span>
                            {cand.parsedRef && (
                              <span dir="ltr" className="tabular-nums">
                                #{cand.parsedRef}
                              </span>
                            )}
                            {cand.parsedSender && (
                              <span>
                                {isEn ? 'Sender: ' : 'المرسل: '}
                                {cand.parsedSender}
                              </span>
                            )}
                          </div>

                          {cand.rawText && (
                            <p className="mt-2 line-clamp-2 text-xs text-[var(--ink-muted)]">
                              {cand.rawText}
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Manual EGP entry when linking an unparsed SMS */}
              {needsManualAmount && (
                <div className="rounded-md border border-[var(--tone-amber-border)] bg-[var(--tone-amber-bg)] p-4">
                  <label
                    htmlFor="manualEgp"
                    className="block text-xs font-bold text-[var(--tone-amber-fg)]"
                  >
                    {isEn
                      ? 'Actual transfer amount in EGP (required to link unparsed SMS)'
                      : 'مبلغ التحويل الفعلي بالجنيه (مطلوب لربط الرسالة غير المقروءة)'}
                  </label>
                  <input
                    id="manualEgp"
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={manualEgp}
                    onChange={(e) => setManualEgp(e.target.value)}
                    placeholder="750.00"
                    className="field-input mt-2 max-w-xs text-left tabular-nums"
                  />
                </div>
              )}

              {/* Optional triage note */}
              <div>
                <label
                  htmlFor="triageNote"
                  className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  {isEn ? 'Internal note (optional)' : 'ملاحظة داخلية (اختياري)'}
                </label>
                <input
                  id="triageNote"
                  type="text"
                  maxLength={300}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={
                    isEn
                      ? 'e.g. Verified in InstaPay statement'
                      : 'مثال: تم التأكد من كشف حساب إنستاباي'
                  }
                  className="field-input"
                />
              </div>

              {/* Fraud checkbox + action buttons */}
              <div className="flex flex-col gap-4 border-t border-[var(--border-hairline)] pt-4 sm:flex-row sm:items-center sm:justify-between">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--tone-crimson-fg)]">
                  <input
                    type="checkbox"
                    checked={isFraud}
                    onChange={(e) => setIsFraud(e.target.checked)}
                    className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--tone-crimson-fg)]"
                  />
                  <AlertOctagon className="h-4 w-4" />
                  <span>
                    {isEn
                      ? 'Flag as forged / fraudulent on rejection'
                      : 'تسجيل الإيصال كمزوّر / احتيال عند الرفض'}
                  </span>
                </label>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={submitting !== null}
                    onClick={() => void handleReject()}
                    className="btn-danger"
                  >
                    <XCircle className="h-4 w-4" />
                    <span>
                      {submitting === 'reject'
                        ? isEn
                          ? 'Rejecting...'
                          : 'جاري الرفض...'
                        : isEn
                          ? 'Reject proof'
                          : 'رفض الإيصال'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={submitting !== null}
                    onClick={() => void handleConfirm()}
                    className="btn-emerald"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      {submitting === 'confirm'
                        ? isEn
                          ? 'Confirming...'
                          : 'جاري التأكيد...'
                        : selectedEvidenceId
                          ? isEn
                            ? 'Link & confirm'
                            : 'ربط وتأكيد الإيصال'
                          : isEn
                            ? 'Confirm manually'
                            : 'تأكيد يدوي'}
                    </span>
                  </button>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
