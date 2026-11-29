'use client';

import {
  CheckCircle2,
  Clock,
  FileCheck2,
  MessageSquareText,
  ShieldAlert,
  Smartphone,
} from 'lucide-react';
import { useState } from 'react';
import type { LandingCopy, ScenarioId } from './landing-copy';

const BADGE_STYLES: Record<'emerald' | 'crimson' | 'amber', string> = {
  emerald:
    'border-[var(--tone-emerald-border)] bg-[var(--tone-emerald-bg)] text-[var(--tone-emerald-fg)]',
  crimson:
    'border-[var(--tone-crimson-border)] bg-[var(--tone-crimson-bg)] text-[var(--tone-crimson-fg)]',
  amber:
    'border-[var(--tone-amber-border)] bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]',
};

export function HeroReconciler({
  copy,
  isDark,
}: {
  copy: LandingCopy['reconciler'];
  isDark: boolean;
}) {
  const [activeId, setActiveId] = useState<ScenarioId>('confirmed');
  const current = copy.scenarios.find((s) => s.id === activeId) ?? copy.scenarios[0];

  return (
    <div
      id="simulator"
      className="hero-enter-delay relative overflow-hidden rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[0_18px_40px_-28px_rgba(16,18,20,0.28)] transition-shadow duration-300 hover:shadow-[0_24px_48px_-26px_rgba(16,18,20,0.34)]"
    >
      {/* Subtle live scanning shimmer line along top edge */}
      <div
        aria-hidden="true"
        className="relative h-[2px] w-full overflow-hidden bg-[var(--border-hairline)]"
      >
        <div
          className={`scan-bar h-full w-1/3 ${
            current.statusTone === 'emerald'
              ? 'bg-[var(--tone-emerald-fg)]'
              : current.statusTone === 'crimson'
                ? 'bg-[var(--tone-crimson-fg)]'
                : 'bg-[var(--tone-amber-fg)]'
          }`}
        />
      </div>

      {/* App frame top chrome */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-inset)] px-4 py-3">
        <div className="flex items-center gap-2">
          <img
            src={isDark ? '/tamam-logo-light.svg' : '/tamam-logo-dark.svg'}
            alt=""
            aria-hidden="true"
            className="h-5 w-5 rounded-[4px] transition-transform duration-200 hover:scale-110"
          />
          <span className="text-xs font-bold text-[var(--ink-primary)]">{copy.frameTitle}</span>
        </div>

        <div
          role="tablist"
          aria-label={copy.tabListLabel}
          className="flex flex-wrap items-center gap-1"
        >
          {copy.scenarios.map((sc) => {
            const active = sc.id === activeId;
            return (
              <button
                key={sc.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveId(sc.id)}
                className={`min-h-[34px] rounded px-2.5 text-xs font-semibold transition-all duration-150 cursor-pointer ${
                  active
                    ? isDark
                      ? 'bg-[#f4f5f7] text-[#0b0d10] shadow-xs'
                      : 'bg-[var(--ink-primary)] text-white shadow-xs'
                    : 'text-[var(--ink-secondary)] hover:-translate-y-0.5 hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {sc.tabLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* App frame body — animates cleanly on scenario change */}
      <div key={`${current.id}-${copy.frameTitle}`} className="panel-swap space-y-4 p-4 sm:p-5">
        {/* Status & extracted amount strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-inset)] px-4 py-3 transition-colors duration-150 hover:border-[var(--border-strong)]">
          <div>
            <span className="block text-[11px] font-semibold text-[var(--ink-muted)]">
              {copy.extractedAmountLabel}
            </span>
            <span className="mt-0.5 block text-2xl font-bold tracking-tight text-[var(--ink-primary)] tabular-nums">
              {current.amount}
            </span>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-bold ${BADGE_STYLES[current.statusTone]}`}
          >
            {current.statusTone === 'emerald' && <CheckCircle2 className="h-3.5 w-3.5" />}
            {current.statusTone === 'crimson' && <ShieldAlert className="h-3.5 w-3.5" />}
            {current.statusTone === 'amber' && <Clock className="h-3.5 w-3.5" />}
            {current.statusLabel}
          </span>
        </div>

        {/* Two side-by-side inputs: Receipt extraction vs Bank SMS */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 transition-all duration-150 hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:shadow-xs">
            <div className="flex items-center justify-between text-xs font-bold text-[var(--ink-primary)]">
              <span className="inline-flex items-center gap-1.5">
                <FileCheck2 className="h-3.5 w-3.5 text-[var(--ink-secondary)]" />
                {copy.receiptTitle}
              </span>
              <span className="text-[11px] font-semibold text-[var(--tone-emerald-fg)] tabular-nums">
                {copy.confidencePrefix} {current.confidence}
              </span>
            </div>

            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--ink-muted)]">{copy.methodLabel}</dt>
                <dd className="font-semibold text-[var(--ink-primary)]">{current.method}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--ink-muted)]">{copy.refLabel}</dt>
                <dd dir="ltr" className="font-bold text-[var(--ink-primary)] tabular-nums">
                  #{current.reference}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--ink-muted)]">{copy.senderLabel}</dt>
                <dd className="font-semibold text-[var(--ink-primary)]">{current.sender}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 transition-all duration-150 hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:shadow-xs">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--ink-primary)]">
              <Smartphone className="h-3.5 w-3.5 text-[var(--ink-secondary)]" />
              <span>{current.smsLabel}</span>
            </div>
            <p className="mt-2.5 rounded bg-[var(--bg-inset)] p-2.5 text-xs leading-5 text-[var(--ink-secondary)]">
              {current.smsBody}
            </p>
            <p className="mt-2 text-[11px] font-semibold text-[var(--ink-primary)]">
              {current.decisionTitle}
            </p>
          </div>
        </div>

        {/* Outgoing WhatsApp reply preview */}
        <div
          className={`rounded-md border px-4 py-3 text-white transition-transform duration-150 hover:-translate-y-0.5 ${
            isDark
              ? 'border-[#2b323e] bg-[#0b0d10]'
              : 'border-[var(--border-hairline)] bg-[#101214]'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-[11px] text-neutral-400">
            <span className="inline-flex items-center gap-1.5 font-semibold text-neutral-200">
              <MessageSquareText className="h-3.5 w-3.5 text-[#52d1a8]" />
              {copy.replyHeader}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="live-dot h-1.5 w-1.5 rounded-full bg-[#52d1a8]" />
              {copy.instantLabel}
            </span>
          </div>
          <p className="mt-1.5 text-sm font-medium leading-6 text-white">
            “{current.whatsappReply}”
          </p>
          <p className="mt-1 text-[11px] text-neutral-400">{current.decisionDetail}</p>
        </div>
      </div>
    </div>
  );
}
