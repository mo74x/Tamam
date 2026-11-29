import type { Metadata } from 'next';
import { Cairo } from 'next/font/google';
import { UiPreferencesProvider } from '@/components/ui-preferences-provider';
import './globals.css';

const cairo = Cairo({
  subsets: ['arabic', 'latin'],
  variable: '--font-cairo',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'تمام — لوحة مطابقة التحويلات',
  description: 'مطابقة فورية لإيصالات إنستاباي والمحافظ الإلكترونية لمتاجر واتساب في مصر',
  icons: {
    icon: [{ url: '/tamam-logo-dark.svg', type: 'image/svg+xml' }],
    shortcut: '/tamam-logo-dark.svg',
    apple: '/tamam-logo-dark.svg',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className={cairo.variable}>
      <body className="min-h-screen bg-[var(--bg-canvas)] font-sans text-[var(--ink-primary)] antialiased selection:bg-[var(--ink-primary)] selection:text-[var(--bg-canvas)]">
        <UiPreferencesProvider>{children}</UiPreferencesProvider>
      </body>
    </html>
  );
}
