'use client';

import {
  FileSpreadsheet,
  Globe,
  Inbox,
  LogOut,
  Menu,
  Moon,
  Settings,
  Smartphone,
  Sun,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useUiPreferences } from '@/components/ui-preferences-provider';
import { clientApi } from '@/lib/api';
import { getPlanLabel, getRoleLabel } from '@/lib/format';
import type { SessionMember } from '@/lib/types';

interface NavItem {
  href: string;
  labelAr: string;
  labelEn: string;
  icon: typeof Inbox;
  ownerOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/', labelAr: 'طابور الإيصالات', labelEn: 'Proof Queue', icon: Inbox },
  { href: '/evidence', labelAr: 'رسائل التحويلات', labelEn: 'Evidence', icon: FileSpreadsheet },
  { href: '/onboarding', labelAr: 'الربط والأجهزة', labelEn: 'Onboarding', icon: Smartphone },
  {
    href: '/settings',
    labelAr: 'الإعدادات والفريق',
    labelEn: 'Settings',
    icon: Settings,
    ownerOnly: true,
  },
];

export function DashboardShell({
  member,
  children,
}: {
  member: SessionMember;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, isDark, toggleLang, toggleTheme } = useUiPreferences();
  const isEn = lang === 'en';
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) => !item.ownerOnly || member.role === 'OWNER');

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await clientApi.logout();
    } catch {
      // Redirect even if cookie was already invalidated
    } finally {
      router.replace('/login');
      router.refresh();
    }
  }

  function isActive(href: string) {
    if (href === '/') {
      return pathname === '/' || pathname.startsWith('/proofs/');
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--ink-primary)] transition-colors duration-200">
      {/* Top sticky utility bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={isEn ? 'Main menu' : 'القائمة الرئيسية'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            <Link href="/" className="flex items-center gap-2.5">
              <img
                src={isDark ? '/tamam-logo-light.svg' : '/tamam-logo-dark.svg'}
                alt={isEn ? 'Tamam logo' : 'شعار تمام'}
                className="h-8 w-8 shrink-0 rounded-[6px]"
              />
              <div className="leading-tight">
                <div className="flex items-center gap-2">
                  <span className="text-base font-bold tracking-tight">
                    {isEn ? 'Tamam' : 'تمام'}
                  </span>
                  <span className="hidden rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ink-secondary)] sm:inline-block">
                    {getPlanLabel(member.seller.plan, lang)}
                  </span>
                </div>
                <p className="max-w-[160px] truncate text-xs text-[var(--ink-muted)] sm:max-w-[220px]">
                  {member.seller.businessName}
                </p>
              </div>
            </Link>
          </div>

          {/* Desktop horizontal nav */}
          <nav aria-label={isEn ? 'Main navigation' : 'التنقل الرئيسي'} className="hidden items-center gap-1 lg:flex">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex h-10 items-center gap-2 rounded-md px-3.5 text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-[var(--brand-solid)] text-[var(--bg-canvas)]'
                      : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{isEn ? item.labelEn : item.labelAr}</span>
                </Link>
              );
            })}
          </nav>

          {/* Preferences, Account & logout */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLang}
              aria-label={isEn ? 'التبديل للعربية' : 'Switch to English'}
              className="inline-flex h-10 items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs font-bold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <Globe className="h-3.5 w-3.5 text-[var(--ink-secondary)]" />
              <span>{isEn ? 'عربي' : 'EN'}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                isDark
                  ? isEn
                    ? 'Switch to light mode'
                    : 'التبديل للوضع الفاتح'
                  : isEn
                    ? 'Switch to dark mode'
                    : 'التبديل للوضع الداكن'
              }
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <div className="hidden px-1 text-end sm:block">
              <p className="text-sm font-semibold leading-tight text-[var(--ink-primary)]">
                {member.name}
              </p>
              <p className="text-xs text-[var(--ink-muted)]">{getRoleLabel(member.role, lang)}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex h-10 items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] disabled:opacity-50 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">
                {loggingOut ? (isEn ? 'Signing out...' : 'جاري الخروج...') : isEn ? 'Sign out' : 'خروج'}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {mobileOpen && (
          <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 lg:hidden">
            <div className="mb-3 flex items-center justify-between border-b border-[var(--border-hairline)] pb-2.5 text-xs text-[var(--ink-muted)]">
              <span>
                {member.name} — {getRoleLabel(member.role, lang)}
              </span>
              <span dir="ltr" className="tabular-nums">
                {member.phone}
              </span>
            </div>
            <nav className="grid gap-1">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex min-h-[44px] items-center gap-2.5 rounded-md px-3 text-sm font-semibold ${
                      active
                        ? 'bg-[var(--brand-solid)] text-[var(--bg-canvas)]'
                        : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{isEn ? item.labelEn : item.labelAr}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
