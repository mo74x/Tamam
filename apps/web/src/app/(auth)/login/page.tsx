'use client';

import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Globe,
  KeyRound,
  Moon,
  Phone,
  Sun,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useUiPreferences } from '@/components/ui-preferences-provider';
import { ApiError, clientApi } from '@/lib/api';
import { getRoleLabel, normalizeDigits } from '@/lib/format';
import type { SellerChoice } from '@/lib/types';

type AuthMode = 'login' | 'signup';
type AuthStep = 'credentials' | 'otp' | 'select_seller';

export default function LoginPage() {
  const router = useRouter();
  const { lang, isDark, isRtl, toggleLang, toggleTheme } = useUiPreferences();
  const isEn = lang === 'en';
  const BackArrow = isRtl ? ArrowRight : ArrowLeft;

  const [mode, setMode] = useState<AuthMode>('login');
  const [step, setStep] = useState<AuthStep>('credentials');

  const [phone, setPhone] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [otpCode, setOtpCode] = useState('');

  const [selectionToken, setSelectionToken] = useState<string | null>(null);
  const [sellers, setSellers] = useState<SellerChoice[]>([]);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function handleStartAuth(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    const cleanedPhone = normalizeDigits(phone).trim();
    if (!cleanedPhone) {
      setError(isEn ? 'Enter your Egyptian mobile number to continue.' : 'أدخل رقم الموبايل المصري للمتابعة');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'signup') {
        if (!businessName.trim() || !ownerName.trim()) {
          setError(isEn ? 'Enter both store name and owner name.' : 'أدخل اسم المتجر واسم المالك بالكامل');
          setBusy(false);
          return;
        }
        await clientApi.signup({
          businessName: businessName.trim(),
          ownerName: ownerName.trim(),
          ownerPhone: cleanedPhone,
        });
        setInfo(
          isEn
            ? 'Store created. A 6-digit verification code was sent via WhatsApp.'
            : 'تم إنشاء الحساب وإرسال رمز التحقق عبر واتساب',
        );
      } else {
        await clientApi.requestOtp(cleanedPhone);
        setInfo(
          isEn
            ? 'A 6-digit login code was sent to your number.'
            : 'تم إرسال رمز تحقق من 6 أرقام إلى رقمك',
        );
      }
      setPhone(cleanedPhone);
      setStep('otp');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : isEn
            ? 'Could not send verification code. Please try again.'
            : 'تعذر إرسال رمز التحقق، حاول مرة أخرى',
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const cleanedCode = normalizeDigits(otpCode).replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleanedCode)) {
      setError(isEn ? 'Enter the 6-digit verification code.' : 'أدخل رمز التحقق المكون من 6 أرقام');
      return;
    }

    setBusy(true);
    try {
      const res = await clientApi.verifyOtp({
        phone: normalizeDigits(phone).trim(),
        code: cleanedCode,
      });

      if (res.requiresSelection) {
        setSelectionToken(res.selectionToken);
        setSellers(res.sellers);
        setStep('select_seller');
      } else {
        router.replace('/');
        router.refresh();
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : isEn
            ? 'Invalid or expired verification code.'
            : 'رمز التحقق غير صحيح أو منتهي الصلاحية',
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleSelectSeller(sellerId: string) {
    if (!selectionToken) return;
    setError(null);
    setBusy(true);
    try {
      const res = await clientApi.verifyOtp({
        selectionToken,
        sellerId,
      });
      if (!res.requiresSelection) {
        router.replace('/');
        router.refresh();
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : isEn
            ? 'Could not open the selected store workspace.'
            : 'تعذر فتح حساب المتجر المختار',
      );
    } finally {
      setBusy(false);
    }
  }

  function resetToStart() {
    setStep('credentials');
    setOtpCode('');
    setSelectionToken(null);
    setSellers([]);
    setError(null);
    setInfo(null);
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] lg:grid lg:grid-cols-12">
      {/* Brand identity column */}
      <aside className="hidden border-e border-[var(--border-hairline)] bg-[#101214] p-12 text-white lg:col-span-5 lg:flex lg:flex-col lg:justify-between">
        <div>
          <Link href="/" className="inline-flex items-center gap-3">
            <img
              src="/tamam-logo-light.svg"
              alt={isEn ? 'Tamam logo' : 'شعار تمام'}
              className="h-10 w-10 rounded-[7px]"
            />
            <span className="text-xl font-bold tracking-tight">{isEn ? 'Tamam' : 'تمام'}</span>
          </Link>

          <h1 className="mt-14 text-3xl font-bold leading-snug text-white">
            {isEn
              ? 'Reconcile InstaPay & mobile wallet transfers without manual cross-checking.'
              : 'مطابقة تحويلات إنستاباي والمحافظ بدون مراجعة يدوية مرهقة.'}
          </h1>
          <p className="mt-4 max-w-md text-sm leading-7 text-neutral-300">
            {isEn
              ? 'Tamam receives buyer screenshots on WhatsApp, extracts the amount and reference ID, and matches them against live bank or wallet alerts on your store phone.'
              : 'يستلم تمام لقطة شاشة التحويل من العميل على واتساب، يقرأ المبلغ والرقم المرجعي، ويطابقها فوراً مع إشعار البنك أو المحفظة على موبايل المتجر.'}
          </p>
        </div>

        <div className="space-y-4 border-t border-white/15 pt-8">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#52d1a8]" />
            <p className="text-sm text-neutral-200">
              {isEn
                ? 'Catch duplicate and edited screenshots before dispatching orders.'
                : 'كشف الإيصالات المكررة والمعدّلة قبل تجهيز الطلب أو الشحن.'}
            </p>
          </div>
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#52d1a8]" />
            <p className="text-sm text-neutral-200">
              {isEn
                ? 'Automatic WhatsApp confirmation as soon as the transfer arrives.'
                : 'تأكيد تلقائي للعميل على واتساب بمجرد وصول المبلغ لحسابك.'}
            </p>
          </div>
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#52d1a8]" />
            <p className="text-sm text-neutral-200">
              {isEn
                ? 'Exact piaster ledger totals and clear Owner / Moderator permissions.'
                : 'أرشيف يومي دقيق لإجمالي المبالغ المؤكدة وصلاحيات واضحة لفريق العمل.'}
            </p>
          </div>
        </div>
      </aside>

      {/* Auth form column */}
      <main className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-8 lg:col-span-7">
        <div className="w-full max-w-[440px]">
          {/* Top utility bar */}
          <div className="mb-6 flex items-center justify-between gap-2">
            <Link href="/" className="flex items-center gap-2.5 lg:hidden">
              <img
                src={isDark ? '/tamam-logo-light.svg' : '/tamam-logo-dark.svg'}
                alt={isEn ? 'Tamam logo' : 'شعار تمام'}
                className="h-9 w-9 rounded-[6px]"
              />
              <div>
                <p className="text-lg font-bold leading-tight">{isEn ? 'Tamam' : 'تمام'}</p>
                <p className="text-xs text-[var(--ink-muted)]">
                  {isEn ? 'Payment Reconciliation' : 'لوحة مطابقة التحويلات'}
                </p>
              </div>
            </Link>

            <Link
              href="/"
              className="hidden items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] lg:inline-flex"
            >
              <BackArrow className="h-3.5 w-3.5" />
              <span>{isEn ? 'Back to home' : 'الصفحة الرئيسية'}</span>
            </Link>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleLang}
                aria-label={isEn ? 'التبديل للعربية' : 'Switch to English'}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs font-bold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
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
                className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="surface-panel p-6 sm:p-8">
            {step === 'credentials' && (
              <>
                <div className="mb-6 grid grid-cols-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                    }}
                    className={`min-h-[40px] rounded text-sm font-semibold transition-colors cursor-pointer ${
                      mode === 'login'
                        ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-2xs'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {isEn ? 'Sign in' : 'تسجيل الدخول'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signup');
                      setError(null);
                    }}
                    className={`min-h-[40px] rounded text-sm font-semibold transition-colors cursor-pointer ${
                      mode === 'signup'
                        ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-2xs'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {isEn ? 'Register store' : 'تسجيل متجر جديد'}
                  </button>
                </div>

                <h2 className="text-xl font-bold text-[var(--ink-primary)]">
                  {mode === 'login'
                    ? isEn
                      ? 'Welcome back'
                      : 'أهلاً بك من جديد'
                    : isEn
                      ? 'Activate your store on Tamam'
                      : 'ابدأ تفعيل متجرك على تمام'}
                </h2>
                <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
                  {mode === 'login'
                    ? isEn
                      ? 'Enter your registered mobile number to receive a one-time login code.'
                      : 'أدخل رقم الموبايل المسجل وسنرسل لك رمز دخول مؤقت.'
                    : isEn
                      ? 'Enter your store details and we will send an OTP to the owner phone.'
                      : 'سجّل بيانات المتجر وسنرسل رمز التحقق على رقم المالك.'}
                </p>

                <form onSubmit={handleStartAuth} className="mt-6 space-y-4">
                  {mode === 'signup' && (
                    <>
                      <div>
                        <label
                          htmlFor="businessName"
                          className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
                        >
                          {isEn ? 'Store name' : 'اسم المتجر'}
                        </label>
                        <input
                          id="businessName"
                          type="text"
                          required
                          minLength={2}
                          maxLength={100}
                          value={businessName}
                          onChange={(e) => setBusinessName(e.target.value)}
                          placeholder={isEn ? 'e.g. Cairo Apparel' : 'مثال: براند كايرو للملابس'}
                          className="field-input"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="ownerName"
                          className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
                        >
                          {isEn ? 'Owner name' : 'اسم المالك'}
                        </label>
                        <input
                          id="ownerName"
                          type="text"
                          required
                          minLength={2}
                          maxLength={80}
                          value={ownerName}
                          onChange={(e) => setOwnerName(e.target.value)}
                          placeholder={isEn ? 'e.g. Ahmed Mostafa' : 'مثال: أحمد مصطفى'}
                          className="field-input"
                        />
                      </div>
                    </>
                  )}

                  <div>
                    <label
                      htmlFor="phone"
                      className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
                    >
                      {isEn ? 'Mobile number' : 'رقم الموبايل'}
                    </label>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                      <input
                        id="phone"
                        type="tel"
                        dir="ltr"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="01012345678"
                        className="field-input ps-10 text-left tabular-nums"
                      />
                    </div>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="rounded-md border border-[var(--tone-crimson-border)] bg-[var(--tone-crimson-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--tone-crimson-fg)]"
                    >
                      {error}
                    </div>
                  )}

                  <button type="submit" disabled={busy} className="btn-primary w-full">
                    {busy
                      ? isEn
                        ? 'Sending...'
                        : 'جاري الإرسال...'
                      : mode === 'login'
                        ? isEn
                          ? 'Send login code'
                          : 'إرسال رمز الدخول'
                        : isEn
                          ? 'Create store & send code'
                          : 'إنشاء المتجر وإرسال الرمز'}
                  </button>
                </form>
              </>
            )}

            {step === 'otp' && (
              <>
                <button
                  type="button"
                  onClick={resetToStart}
                  className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
                >
                  <BackArrow className="h-3.5 w-3.5" />
                  {isEn ? 'Change mobile number' : 'تغيير رقم الموبايل'}
                </button>

                <h2 className="text-xl font-bold text-[var(--ink-primary)]">
                  {isEn ? 'Enter verification code' : 'أدخل رمز التحقق'}
                </h2>
                <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
                  {isEn ? 'A 6-digit code was sent to ' : 'تم إرسال رمز من 6 أرقام للرقم '}
                  <span dir="ltr" className="font-semibold text-[var(--ink-primary)] tabular-nums">
                    {phone}
                  </span>
                </p>

                {info && (
                  <div className="mt-4 rounded-md border border-[var(--tone-emerald-border)] bg-[var(--tone-emerald-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--tone-emerald-fg)]">
                    {info}
                  </div>
                )}

                <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
                  <div>
                    <label
                      htmlFor="otpCode"
                      className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
                    >
                      {isEn ? 'Verification code (6 digits)' : 'رمز التحقق (6 أرقام)'}
                    </label>
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                      <input
                        id="otpCode"
                        type="text"
                        inputMode="numeric"
                        dir="ltr"
                        maxLength={6}
                        autoFocus
                        required
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="000000"
                        className="field-input ps-10 text-center text-lg font-bold tracking-[0.35em] tabular-nums"
                      />
                    </div>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="rounded-md border border-[var(--tone-crimson-border)] bg-[var(--tone-crimson-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--tone-crimson-fg)]"
                    >
                      {error}
                    </div>
                  )}

                  <button type="submit" disabled={busy} className="btn-primary w-full">
                    {busy
                      ? isEn
                        ? 'Verifying...'
                        : 'جاري التحقق...'
                      : isEn
                        ? 'Verify & open dashboard'
                        : 'تأكيد والدخول للوحة'}
                  </button>
                </form>
              </>
            )}

            {step === 'select_seller' && (
              <>
                <button
                  type="button"
                  onClick={resetToStart}
                  className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
                >
                  <BackArrow className="h-3.5 w-3.5" />
                  {isEn ? 'Back to sign in' : 'العودة لتسجيل الدخول'}
                </button>

                <h2 className="text-xl font-bold text-[var(--ink-primary)]">
                  {isEn ? 'Choose a store' : 'اختر المتجر'}
                </h2>
                <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
                  {isEn
                    ? 'Your phone is linked to multiple stores. Pick the workspace to open.'
                    : 'رقمك مرتبط بأكثر من متجر على تمام. اختر المتجر الذي تريد إدارته الآن.'}
                </p>

                {error && (
                  <div
                    role="alert"
                    className="mt-4 rounded-md border border-[var(--tone-crimson-border)] bg-[var(--tone-crimson-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--tone-crimson-fg)]"
                  >
                    {error}
                  </div>
                )}

                <div className="mt-5 space-y-2.5">
                  {sellers.map((seller) => (
                    <button
                      key={seller.id}
                      type="button"
                      disabled={busy}
                      onClick={() => handleSelectSeller(seller.id)}
                      className="flex min-h-[56px] w-full items-center justify-between rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 text-start transition-colors hover:border-[var(--ink-primary)] hover:bg-[var(--bg-inset)] disabled:opacity-50 cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[var(--bg-subtle)] text-[var(--ink-primary)]">
                          <Building2 className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-[var(--ink-primary)]">
                            {seller.businessName}
                          </p>
                          <p className="text-xs text-[var(--ink-muted)]">
                            {getRoleLabel(seller.role, lang)}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                        {isEn ? 'Open →' : 'دخول ←'}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
