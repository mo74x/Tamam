import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] px-4">
      <div className="surface-panel w-full max-w-md p-8 text-center">
        <p className="text-xs font-bold text-[var(--ink-muted)] tabular-nums">404</p>
        <h1 className="mt-2 text-xl font-bold text-[var(--ink-primary)]">
          الصفحة المطلوبة غير موجودة
        </h1>
        <p className="mt-2 text-sm text-[var(--ink-secondary)]">
          تأكد من الرابط أو ارجع إلى طابور الإيصالات اليومي.
        </p>
        <Link href="/" className="btn-primary mt-6">
          العودة للوحة التحكم
        </Link>
      </div>
    </div>
  );
}
