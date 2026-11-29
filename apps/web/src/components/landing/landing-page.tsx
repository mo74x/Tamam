'use client';

import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Fingerprint,
  Globe,
  Lock,
  Menu,
  MessageSquare,
  Moon,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sun,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { HeroReconciler } from './hero-reconciler';
import { LANDING_COPY, type LandingLang } from './landing-copy';
import { TamamLogoBackdrop } from './tamam-logo-backdrop';

const FRAUD_ICONS = [Fingerprint, ShieldCheck, Lock, Users] as const;

export function LandingPage({ isAuthenticated }: { isAuthenticated: boolean }) {
  const [lang, setLang] = useState<LandingLang>('ar');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [menuOpen, setMenuOpen] = useState(false);

  // Restore saved preferences or optional query parameters (?lang=en&theme=dark)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const qLang = params.get('lang');
      const qTheme = params.get('theme');

      const storedLang = window.localStorage.getItem('tamam_landing_lang');
      const storedTheme = window.localStorage.getItem('tamam_landing_theme');

      if (qLang === 'en' || qLang === 'ar') {
        setLang(qLang);
      } else if (storedLang === 'en' || storedLang === 'ar') {
        setLang(storedLang);
      }

      if (qTheme === 'dark' || qTheme === 'light') {
        setTheme(qTheme);
      } else if (storedTheme === 'dark' || storedTheme === 'light') {
        setTheme(storedTheme);
      }
    } catch {
      // Ignore storage access restrictions
    }
  }, []);

  function toggleLang() {
    setLang((prev) => {
      const next: LandingLang = prev === 'ar' ? 'en' : 'ar';
      try {
        window.localStorage.setItem('tamam_landing_lang', next);
      } catch {
        // ignore
      }
      return next;
    });
  }

  function toggleTheme() {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        window.localStorage.setItem('tamam_landing_theme', next);
      } catch {
        // ignore
      }
      return next;
    });
  }

  const copy = LANDING_COPY[lang];
  const isDark = theme === 'dark';
  const isRtl = copy.dir === 'rtl';

  const primaryHref = isAuthenticated ? '/' : '/login';
  const primaryLabel = isAuthenticated ? copy.nav.primaryAuth : copy.nav.primaryGuest;
  const CtaArrow = isRtl ? ArrowLeft : ArrowRight;
  const arrowHoverClass = isRtl
    ? 'transition-transform duration-150 group-hover:-translate-x-1'
    : 'transition-transform duration-150 group-hover:translate-x-1';

  const brandLogoSrc = isDark ? '/tamam-logo-light.svg' : '/tamam-logo-dark.svg';

  return (
    <div
      dir={copy.dir}
      lang={lang}
      className={`${isDark ? 'landing-dark' : ''} min-h-screen bg-[var(--bg-canvas)] text-[var(--ink-primary)] transition-colors duration-200`}
    >
      {/* Skip link for keyboard accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:z-50 focus:rounded-md focus:bg-[var(--brand-solid)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--bg-canvas)]"
      >
        {copy.skipToMain}
      </a>

      {/* Sticky Header — Equal left/right edges */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="group flex items-center gap-2.5">
            <img
              src={brandLogoSrc}
              alt={copy.brand}
              className="h-8 w-8 rounded-[6px] transition-transform duration-200 group-hover:scale-105"
            />
            <span className="text-lg font-bold tracking-tight">{copy.brand}</span>
          </Link>

          <nav aria-label="Main sections" className="hidden items-center gap-7 lg:flex">
            <a
              href="#how-it-works"
              className="link-underline text-sm font-semibold text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
            >
              {copy.nav.howItWorks}
            </a>
            <a
              href="#fraud-guard"
              className="link-underline text-sm font-semibold text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
            >
              {copy.nav.fraudGuard}
            </a>
            <a
              href="#channels"
              className="link-underline text-sm font-semibold text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
            >
              {copy.nav.channels}
            </a>
            <a
              href="#pricing"
              className="link-underline text-sm font-semibold text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
            >
              {copy.nav.pricing}
            </a>
          </nav>

          {/* Desktop controls: Language, Theme, Auth */}
          <div className="hidden items-center gap-2 md:flex">
            <button
              type="button"
              onClick={toggleLang}
              aria-label={copy.nav.switchLangLabel}
              className="inline-flex h-10 items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-bold text-[var(--ink-primary)] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <Globe className="h-3.5 w-3.5 text-[var(--ink-secondary)]" />
              <span>{copy.nav.switchLangTarget}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? copy.nav.switchThemeLight : copy.nav.switchThemeDark}
              title={isDark ? copy.nav.switchThemeLight : copy.nav.switchThemeDark}
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {!isAuthenticated && (
              <Link href="/login" className="btn-secondary min-h-[40px] px-4 text-xs">
                {copy.nav.login}
              </Link>
            )}
            <Link href={primaryHref} className="group btn-primary min-h-[40px] px-4 text-xs">
              <span>{primaryLabel}</span>
              <CtaArrow className={`h-3.5 w-3.5 ${arrowHoverClass}`} />
            </Link>
          </div>

          {/* Mobile quick toggles + drawer trigger */}
          <div className="flex items-center gap-1.5 md:hidden">
            <button
              type="button"
              onClick={toggleLang}
              aria-label={copy.nav.switchLangLabel}
              className="inline-flex h-11 items-center gap-1 rounded-md border border-[var(--border-hairline)] px-2.5 text-xs font-bold text-[var(--ink-primary)]"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{copy.nav.switchLangTarget}</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? copy.nav.switchThemeLight : copy.nav.switchThemeDark}
              className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--ink-primary)]"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              aria-expanded={menuOpen}
              aria-label={copy.nav.openMenu}
              onClick={() => setMenuOpen((v) => !v)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {menuOpen && (
          <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-4 md:hidden">
            <nav className="flex flex-col gap-1">
              {[
                { href: '#how-it-works', label: copy.nav.howItWorks },
                { href: '#fraud-guard', label: copy.nav.fraudGuard },
                { href: '#channels', label: copy.nav.channels },
                { href: '#pricing', label: copy.nav.pricing },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-[44px] items-center rounded-md px-3 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  {item.label}
                </a>
              ))}
            </nav>
            <div className="mt-3 grid gap-2 border-t border-[var(--border-hairline)] pt-3">
              {!isAuthenticated && (
                <Link
                  href="/login"
                  onClick={() => setMenuOpen(false)}
                  className="btn-secondary w-full"
                >
                  {copy.nav.login}
                </Link>
              )}
              <Link
                href={primaryHref}
                onClick={() => setMenuOpen(false)}
                className="btn-primary w-full"
              >
                {primaryLabel}
              </Link>
            </div>
          </div>
        )}
      </header>

      <main id="main-content">
        {/* SCREEN 1: HERO — Transparent drifting Tamam logo backdrop + live interactive app-frame */}
        <section className="relative overflow-hidden border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
          <TamamLogoBackdrop variant={isDark ? 'dark' : 'light'} />

          <div className="relative z-10 mx-auto flex min-h-[calc(100vh-4rem)] max-w-[1240px] flex-col justify-center px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="hero-enter space-y-6 lg:col-span-6">
                <div className="inline-flex items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)]/90 px-3 py-1.5 text-xs font-semibold text-[var(--ink-secondary)]">
                  <span className="live-dot h-2 w-2 rounded-full bg-[var(--tone-emerald-fg)]" />
                  {copy.hero.badge}
                </div>

                <h1 className="text-3xl font-bold leading-[1.2] tracking-tight text-[var(--ink-primary)] sm:text-4xl lg:text-[2.75rem]">
                  {copy.hero.title}
                </h1>

                <p className="max-w-xl text-base leading-8 text-[var(--ink-secondary)]">
                  {copy.hero.subtitle}
                </p>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Link href={primaryHref} className="group btn-primary px-6">
                    <span>{primaryLabel}</span>
                    <CtaArrow className={`h-4 w-4 ${arrowHoverClass}`} />
                  </Link>
                  <a href="#how-it-works" className="btn-secondary px-5">
                    {copy.hero.secondaryCta}
                  </a>
                </div>

                {/* Supported Egyptian payment rails — tactile hover chips */}
                <div className="border-t border-[var(--border-hairline)] pt-5">
                  <p className="text-xs font-semibold text-[var(--ink-muted)]">
                    {copy.hero.railsLabel}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {copy.hero.rails.map((rail) => (
                      <span
                        key={rail}
                        className="rail-chip inline-flex items-center gap-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-2.5 py-1 text-xs font-semibold text-[var(--ink-primary)]"
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-[var(--tone-emerald-fg)]" />
                        {rail}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6">
                <HeroReconciler copy={copy.reconciler} isDark={isDark} />
              </div>
            </div>
          </div>
        </section>

        {/* SCREEN 2: RECONCILIATION PIPELINE DIAGRAM */}
        <section
          id="how-it-works"
          className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]"
        >
          <div className="mx-auto max-w-[1240px] px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
            <div className="max-w-2xl">
              <p className="text-xs font-bold text-[var(--tone-emerald-fg)]">
                {copy.pipeline.eyebrow}
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
                {copy.pipeline.title}
              </h2>
              <p className="mt-3 text-sm leading-7 text-[var(--ink-secondary)]">
                {copy.pipeline.subtitle}
              </p>
            </div>

            {/* 3-stage pipeline grid with directional pulsing flow connectors */}
            <div className="mt-12 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-11">
              {/* Stage 1: Dual Inputs */}
              <div className="space-y-4 lg:col-span-3">
                <div className="group card-lift card-accent-bar rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-inset)] p-5">
                  <div className="flex items-center gap-2.5 text-sm font-bold text-[var(--ink-primary)]">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--tone-emerald-border)] bg-[var(--tone-emerald-bg)] text-[var(--tone-emerald-fg)] transition-transform duration-200 group-hover:scale-110">
                      <MessageSquare className="h-4 w-4" />
                    </span>
                    <span>{copy.pipeline.input1Title}</span>
                  </div>
                  <p className="mt-3 text-xs leading-6 text-[var(--ink-secondary)]">
                    {copy.pipeline.input1Body}
                  </p>
                </div>

                <div className="group card-lift card-accent-bar rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-inset)] p-5">
                  <div className="flex items-center gap-2.5 text-sm font-bold text-[var(--ink-primary)]">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)] transition-transform duration-200 group-hover:scale-110">
                      <Smartphone className="h-4 w-4" />
                    </span>
                    <span>{copy.pipeline.input2Title}</span>
                  </div>
                  <p className="mt-3 text-xs leading-6 text-[var(--ink-secondary)]">
                    {copy.pipeline.input2Body}
                  </p>
                </div>
              </div>

              {/* Pulsing connector 1 (mirrors cleanly in LTR) */}
              <div
                aria-hidden="true"
                className="hidden items-center justify-center lg:col-span-1 lg:flex"
              >
                <svg
                  viewBox="0 0 80 120"
                  className={`h-28 w-full overflow-visible ${isRtl ? '' : '-scale-x-100'}`}
                >
                  <path
                    d="M 80 28 C 44 28, 36 60, 0 60"
                    fill="none"
                    stroke={isDark ? '#52D1A8' : '#0B7A58'}
                    strokeWidth="2"
                    className="flow-line"
                  />
                  <path
                    d="M 80 92 C 44 92, 36 60, 0 60"
                    fill="none"
                    stroke={isDark ? '#848D9B' : '#101214'}
                    strokeWidth="2"
                    className="flow-line"
                  />
                </svg>
              </div>

              {/* Stage 2: Matching Engine Hub */}
              <div
                className={`group card-lift flex flex-col justify-center rounded-lg border-2 p-6 text-white lg:col-span-3 ${
                  isDark
                    ? 'border-[#3a4454] bg-[#0b0d10]'
                    : 'border-[#101214] bg-[#101214]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <img
                    src="/tamam-logo-light.svg"
                    alt=""
                    aria-hidden="true"
                    className="h-7 w-7 rounded-[5px] transition-transform duration-200 group-hover:scale-110"
                  />
                  <span className="text-sm font-bold">{copy.pipeline.engineTitle}</span>
                </div>
                <p className="mt-3 text-xs leading-6 text-neutral-300">
                  {copy.pipeline.engineBody}
                </p>
                <ul className="mt-4 space-y-2 border-t border-white/15 pt-4 text-xs text-neutral-200">
                  {copy.pipeline.engineBullets.map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#52d1a8]" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Pulsing connector 2 */}
              <div
                aria-hidden="true"
                className="hidden items-center justify-center lg:col-span-1 lg:flex"
              >
                <svg
                  viewBox="0 0 80 180"
                  className={`h-44 w-full overflow-visible ${isRtl ? '' : '-scale-x-100'}`}
                >
                  <path
                    d="M 80 90 C 44 90, 36 28, 0 28"
                    fill="none"
                    stroke={isDark ? '#52D1A8' : '#0B7A58'}
                    strokeWidth="2"
                    className="flow-line"
                  />
                  <path
                    d="M 80 90 L 0 90"
                    fill="none"
                    stroke={isDark ? '#F7C97E' : '#9A4F06'}
                    strokeWidth="2"
                    className="flow-line"
                  />
                  <path
                    d="M 80 90 C 44 90, 36 152, 0 152"
                    fill="none"
                    stroke={isDark ? '#FF9B93' : '#B42318'}
                    strokeWidth="2"
                    className="flow-line"
                  />
                </svg>
              </div>

              {/* Stage 3: Three parallel decision lanes */}
              <div className="space-y-3 lg:col-span-3">
                <div className="group card-lift rounded-lg border border-[var(--tone-emerald-border)] bg-[var(--tone-emerald-bg)] p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--tone-emerald-fg)]">
                    <CheckCircle2 className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110" />
                    <span>{copy.pipeline.lane1Title}</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-5 text-[var(--ink-secondary)]">
                    {copy.pipeline.lane1Body}
                  </p>
                </div>

                <div className="group card-lift rounded-lg border border-[var(--tone-amber-border)] bg-[var(--tone-amber-bg)] p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--tone-amber-fg)]">
                    <Clock className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110" />
                    <span>{copy.pipeline.lane2Title}</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-5 text-[var(--ink-secondary)]">
                    {copy.pipeline.lane2Body}
                  </p>
                </div>

                <div className="group card-lift rounded-lg border border-[var(--tone-crimson-border)] bg-[var(--tone-crimson-bg)] p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--tone-crimson-fg)]">
                    <ShieldAlert className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110" />
                    <span>{copy.pipeline.lane3Title}</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-5 text-[var(--ink-secondary)]">
                    {copy.pipeline.lane3Body}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SCREEN 3: CONTRASTING DARK ANTI-FRAUD BAND */}
        <section
          id="fraud-guard"
          className={`relative overflow-hidden border-b border-[var(--border-hairline)] text-white ${
            isDark ? 'bg-[#080a0d]' : 'bg-[#101214]'
          }`}
        >
          <TamamLogoBackdrop variant="dark" />

          <div className="relative z-10 mx-auto max-w-[1240px] px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="space-y-5 lg:col-span-6">
                <p className="text-xs font-bold text-[#52d1a8]">{copy.fraud.eyebrow}</p>
                <h2 className="text-2xl font-bold leading-snug tracking-tight text-white sm:text-3xl">
                  {copy.fraud.title}
                </h2>
                <p className="text-sm leading-7 text-neutral-300">{copy.fraud.subtitle}</p>

                <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
                  {copy.fraud.cards.map((card, idx) => {
                    const Icon = FRAUD_ICONS[idx];
                    return (
                      <div
                        key={card.title}
                        className="group rounded-lg border border-white/12 bg-white/[0.04] p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#52d1a8]/45 hover:bg-white/[0.07]"
                      >
                        <Icon className="h-5 w-5 text-[#52d1a8] transition-transform duration-200 group-hover:scale-110" />
                        <h3 className="mt-3 text-sm font-bold text-white">{card.title}</h3>
                        <p className="mt-1.5 text-xs leading-6 text-neutral-300">{card.body}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Real dark product triage readout */}
              <div className="lg:col-span-6">
                <div className="space-y-5 rounded-[10px] border border-white/15 bg-[#14181f]/95 p-5 shadow-[0_20px_50px_-24px_rgba(0,0,0,0.75)] transition-colors duration-200 hover:border-white/25 sm:p-6">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
                    <div>
                      <span className="text-xs font-semibold text-neutral-400">
                        {copy.fraud.reportEyebrow}
                      </span>
                      <p className="mt-0.5 text-base font-bold text-white">
                        {copy.fraud.reportTitle}
                      </p>
                    </div>
                    <span className="rounded border border-[#f4c6c0]/30 bg-[#b42318]/20 px-2.5 py-1 text-xs font-bold text-[#ff9b93]">
                      {copy.fraud.reportBadge}
                    </span>
                  </div>

                  <div className="space-y-3 text-xs">
                    <div className="flex items-center justify-between rounded-md border border-white/10 bg-white/[0.03] px-3.5 py-2.5 transition-all duration-150 hover:border-white/20 hover:bg-white/[0.06]">
                      <span className="text-neutral-300">{copy.fraud.check1Label}</span>
                      <span className="font-bold text-[#52d1a8] tabular-nums">
                        {copy.fraud.check1Value}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-md border border-white/10 bg-white/[0.03] px-3.5 py-2.5 transition-all duration-150 hover:border-white/20 hover:bg-white/[0.06]">
                      <span className="text-neutral-300">{copy.fraud.check2Label}</span>
                      <span className="font-bold text-[#52d1a8]">{copy.fraud.check2Value}</span>
                    </div>
                    <div className="flex items-center justify-between rounded-md border border-[#b42318]/50 bg-[#b42318]/15 px-3.5 py-2.5 transition-all duration-150 hover:border-[#ff9b93]/60 hover:bg-[#b42318]/25">
                      <span className="text-[#ffd2ce]">{copy.fraud.check3Label}</span>
                      <span className="font-bold text-[#ff9b93]">{copy.fraud.check3Value}</span>
                    </div>
                  </div>

                  <div className="rounded-md border border-white/10 bg-white/[0.03] p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-neutral-300">
                        {copy.fraud.trustLabel}
                      </span>
                      <span className="font-bold text-[#f7c97e] tabular-nums">38 / 100</span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                      <div className="h-full w-[38%] rounded-full bg-[#e69b3a]" />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3.5 text-xs text-neutral-400">
                    <span>{copy.fraud.reportFooterLeft}</span>
                    <span className="font-semibold text-white">{copy.fraud.reportFooterRight}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SCREEN 4: THREE WHATSAPP MODES */}
        <section
          id="channels"
          className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
        >
          <div className="mx-auto max-w-[1240px] px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
            <div className="max-w-2xl">
              <p className="text-xs font-bold text-[var(--tone-emerald-fg)]">
                {copy.channels.eyebrow}
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
                {copy.channels.title}
              </h2>
              <p className="mt-3 text-sm leading-7 text-[var(--ink-secondary)]">
                {copy.channels.subtitle}
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
              {copy.channels.modes.map((mode) => (
                <article
                  key={mode.title}
                  className="card-lift card-accent-bar surface-panel flex flex-col justify-between p-6"
                >
                  <div>
                    <span
                      className={`inline-block rounded border px-2.5 py-0.5 text-[11px] font-bold ${
                        mode.tagEmerald
                          ? 'border-[var(--tone-emerald-border)] bg-[var(--tone-emerald-bg)] text-[var(--tone-emerald-fg)]'
                          : 'border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]'
                      }`}
                    >
                      {mode.tag}
                    </span>
                    <h3 className="mt-3 text-lg font-bold text-[var(--ink-primary)]">
                      {mode.title}
                    </h3>
                    <p className="mt-2 text-sm leading-7 text-[var(--ink-secondary)]">
                      {mode.body}
                    </p>
                  </div>
                  <p className="mt-6 border-t border-[var(--border-hairline)] pt-3 text-xs font-semibold text-[var(--ink-muted)]">
                    {mode.fit}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* SCREEN 5: PLANS (Real backend quotas from BillingService) */}
        <section
          id="pricing"
          className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]"
        >
          <div className="mx-auto max-w-[1240px] px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
            <div className="max-w-2xl">
              <p className="text-xs font-bold text-[var(--tone-emerald-fg)]">
                {copy.pricing.eyebrow}
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
                {copy.pricing.title}
              </h2>
              <p className="mt-3 text-sm leading-7 text-[var(--ink-secondary)]">
                {copy.pricing.subtitle}
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-3">
              {copy.pricing.plans.map((plan) => {
                const isInvertedHighlight = plan.highlighted && !isDark;
                const isDarkHighlight = plan.highlighted && isDark;

                return (
                  <div
                    key={plan.code}
                    className={`card-lift card-accent-bar flex flex-col justify-between rounded-lg border p-6 ${
                      isInvertedHighlight
                        ? 'border-[#101214] bg-[#101214] text-white'
                        : isDarkHighlight
                          ? 'border-[#52d1a8]/55 bg-[#151c20] text-[#f4f5f7]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-inset)] text-[var(--ink-primary)]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-lg font-bold">{plan.name}</h3>
                        {plan.highlighted && (
                          <span className="rounded bg-[#0b7a58] px-2.5 py-0.5 text-[11px] font-bold text-white">
                            {copy.pricing.popularBadge}
                          </span>
                        )}
                      </div>
                      <p
                        className={`mt-1.5 text-xs leading-6 ${
                          isInvertedHighlight ? 'text-neutral-300' : 'text-[var(--ink-secondary)]'
                        }`}
                      >
                        {plan.description}
                      </p>

                      <div className="mt-5 flex items-baseline gap-2 border-y border-current/12 py-4">
                        <span className="text-3xl font-bold tracking-tight tabular-nums">
                          {plan.proofs}
                        </span>
                        <span
                          className={`text-xs font-semibold ${
                            isInvertedHighlight ? 'text-neutral-300' : 'text-[var(--ink-muted)]'
                          }`}
                        >
                          {copy.pricing.perMonth}
                        </span>
                      </div>

                      <ul className="mt-5 space-y-2.5 text-xs">
                        {plan.items.map((item) => (
                          <li key={item} className="flex items-start gap-2">
                            <Check
                              className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                                isInvertedHighlight
                                  ? 'text-[#52d1a8]'
                                  : 'text-[var(--tone-emerald-fg)]'
                              }`}
                            />
                            <span
                              className={
                                isInvertedHighlight
                                  ? 'text-neutral-200'
                                  : 'text-[var(--ink-secondary)]'
                              }
                            >
                              {item}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-7">
                      <Link
                        href={primaryHref}
                        className={
                          isInvertedHighlight
                            ? 'group inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-white px-4 text-sm font-bold text-[#101214] transition-all duration-150 hover:-translate-y-0.5 hover:bg-neutral-100'
                            : 'group btn-primary w-full'
                        }
                      >
                        <span>{primaryLabel}</span>
                        <CtaArrow className={`h-4 w-4 ${arrowHoverClass}`} />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* SCREEN 6: CLOSE BAND — Compact transparent animated logo backdrop */}
        <section className="bg-[var(--bg-canvas)]">
          <div className="mx-auto max-w-[1240px] px-4 py-20 sm:px-6 lg:px-8">
            <div className="relative flex flex-col items-start justify-between gap-6 overflow-hidden rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 sm:p-10 lg:flex-row lg:items-center">
              <TamamLogoBackdrop variant={isDark ? 'dark' : 'light'} compact />

              <div className="relative z-10 max-w-xl">
                <h2 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
                  {copy.close.title}
                </h2>
                <p className="mt-2 text-sm leading-7 text-[var(--ink-secondary)]">
                  {copy.close.subtitle}
                </p>
              </div>
              <Link href={primaryHref} className="group relative z-10 btn-primary shrink-0 px-7">
                <span>{primaryLabel}</span>
                <CtaArrow className={`h-4 w-4 ${arrowHoverClass}`} />
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Dark Structured Footer */}
      <footer
        className={`border-t border-[var(--border-hairline)] text-neutral-300 ${
          isDark ? 'bg-[#080a0d]' : 'bg-[#101214]'
        }`}
      >
        <div className="mx-auto max-w-[1240px] px-4 py-12 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-8 border-b border-white/12 pb-8 md:flex-row md:items-center">
            <div className="flex items-center gap-3">
              <img
                src="/tamam-logo-light.svg"
                alt={copy.brand}
                className="h-8 w-8 rounded-[6px]"
              />
              <div>
                <p className="text-base font-bold text-white">{copy.brand}</p>
                <p className="text-xs text-neutral-400">{copy.footer.tagline}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-xs font-semibold">
              <a href="#how-it-works" className="link-underline hover:text-white">
                {copy.nav.howItWorks}
              </a>
              <a href="#fraud-guard" className="link-underline hover:text-white">
                {copy.nav.fraudGuard}
              </a>
              <a href="#channels" className="link-underline hover:text-white">
                {copy.nav.channels}
              </a>
              <a href="#pricing" className="link-underline hover:text-white">
                {copy.nav.pricing}
              </a>
              <Link href="/login" className="link-underline text-white">
                {copy.nav.login}
              </Link>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 text-xs text-neutral-400">
            <span>{copy.footer.location}</span>
            <span>{copy.footer.copyright(new Date().getFullYear())}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
