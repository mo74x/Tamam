'use client';

export default function DashboardError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="surface-panel mx-auto max-w-lg p-8 text-center">
      <h1 className="text-lg font-bold text-[var(--ink-primary)]">
        حدث خطأ غير متوقع أثناء تحميل الصفحة
      </h1>
      <p className="mt-2 text-sm text-[var(--ink-secondary)]">
        تأكد من أن خادم تمام يعمل ثم أعد المحاولة.
      </p>
      <button type="button" onClick={() => reset()} className="btn-primary mt-5">
        إعادة المحاولة
      </button>
    </div>
  );
}
