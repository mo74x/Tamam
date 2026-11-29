'use client';

import {
  FileSpreadsheet,
  Inbox,
  LogOut,
  Menu,
  Settings,
  Smartphone,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { clientApi } from '@/lib/api';
import { PLAN_LABELS, ROLE_LABELS } from '@/lib/format';
import type { SessionMember } from '@/lib/types';

interface NavItem {
  href: string;
  label: string;
  icon: typeof Inbox;
  ownerOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'طابور الإيصالات', icon: Inbox },
  { href: '/evidence', label: 'رسائل التحويلات', icon: FileSpreadsheet },
  { href: '/onboarding', label: 'الربط والأجهزة', icon: Smartphone },
  { href: '/settings', label: 'الإعدادات والفريق', icon: Settings, ownerOnly: true },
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
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {/* Top sticky utility bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="القائمة الرئيسية"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            <Link href="/" className="flex items-center gap-2.5">
              <img
                src="/tamam-logo-dark.svg"
                alt="شعار تمام"
                className="h-8 w-8 rounded-[6px] shrink-0"
              />
              <div className="leading-tight">
                <div className="flex items-center gap-2">
                  <span className="text-base font-bold tracking-tight">تمام</span>
                  <span className="hidden rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ink-secondary)] sm:inline-block">
                    {PLAN_LABELS[member.seller.plan]}
                  </span>
                </div>
                <p className="max-w-[180px] truncate text-xs text-[var(--ink-muted)] sm:max-w-[240px]">
                  {member.seller.businessName}
                </p>
              </div>
            </Link>
          </div>

          {/* Desktop horizontal nav */}
          <nav aria-label="التنقل الرئيسي" className="hidden items-center gap-1 lg:flex">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex h-10 items-center gap-2 rounded-md px-3.5 text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-[var(--ink-primary)] text-white'
                      : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Account & logout */}
          <div className="flex items-center gap-3">
            <div className="hidden text-left sm:block">
              <p className="text-sm font-semibold leading-tight text-[var(--ink-primary)]">
                {member.name}
              </p>
              <p className="text-xs text-[var(--ink-muted)]">{ROLE_LABELS[member.role]}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex h-10 items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">{loggingOut ? 'جاري الخروج...' : 'خروج'}</span>
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {mobileOpen && (
          <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 lg:hidden">
            <div className="mb-3 flex items-center justify-between border-b border-[var(--border-hairline)] pb-2.5 text-xs text-[var(--ink-muted)]">
              <span>
                {member.name} — {ROLE_LABELS[member.role]}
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
                        ? 'bg-[var(--ink-primary)] text-white'
                        : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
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
