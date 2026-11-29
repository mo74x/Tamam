'use client';

import { useUiPreferences } from '@/components/ui-preferences-provider';
import { PROOF_STATUS_META } from '@/lib/format';
import type { ProofStatus } from '@/lib/types';

const TONE_CLASSES: Record<'emerald' | 'amber' | 'crimson' | 'slate', string> = {
  emerald:
    'bg-[var(--tone-emerald-bg)] text-[var(--tone-emerald-fg)] border-[var(--tone-emerald-border)]',
  amber:
    'bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)] border-[var(--tone-amber-border)]',
  crimson:
    'bg-[var(--tone-crimson-bg)] text-[var(--tone-crimson-fg)] border-[var(--tone-crimson-border)]',
  slate:
    'bg-[var(--tone-slate-bg)] text-[var(--tone-slate-fg)] border-[var(--tone-slate-border)]',
};

export function StatusBadge({ status }: { status: ProofStatus }) {
  const { lang } = useUiPreferences();
  const meta = PROOF_STATUS_META[status] ?? {
    label: status,
    labelEn: status,
    tone: 'slate' as const,
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${TONE_CLASSES[meta.tone]}`}
    >
      {status === 'WAITING' && (
        <span className="live-dot h-1.5 w-1.5 rounded-full bg-[var(--tone-amber-fg)]" />
      )}
      {lang === 'en' ? meta.labelEn : meta.label}
    </span>
  );
}

export function TonePill({
  tone,
  children,
}: {
  tone: 'emerald' | 'amber' | 'crimson' | 'slate';
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${TONE_CLASSES[tone]}`}
    >
      {children}
    </span>
  );
}
