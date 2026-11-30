'use client';

import { Check, Copy, Download, QrCode } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useMemo, useState } from 'react';
import { useUiPreferences } from '@/components/ui-preferences-provider';

export interface DevicePairingPayload {
  v: 1;
  apiUrl: string;
  sellerId: string;
  deviceId: string;
  token: string;
  deviceLabel: string;
}

export function DevicePairingCard({
  sellerId,
  deviceId,
  deviceLabel,
  token,
}: {
  sellerId: string;
  deviceId: string;
  deviceLabel: string;
  token: string;
}) {
  const { lang } = useUiPreferences();
  const isEn = lang === 'en';

  const [apiUrl, setApiUrl] = useState('https://api.tamam.eg');
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'token' | 'json' | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.origin) {
      setApiUrl(`${window.location.origin}/api`);
    }
  }, []);

  const pairingJson = useMemo(() => {
    const payload: DevicePairingPayload = {
      v: 1,
      apiUrl: apiUrl.trim().replace(/\/$/, '') || 'https://api.tamam.eg',
      sellerId,
      deviceId,
      token,
      deviceLabel,
    };
    return JSON.stringify(payload, null, 2);
  }, [apiUrl, sellerId, deviceId, token, deviceLabel]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(pairingJson, {
      width: 220,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#101214',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });

    return () => {
      active = false;
    };
  }, [pairingJson]);

  async function handleCopy(kind: 'token' | 'json', text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(kind);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setCopiedKey(null);
    }
  }

  function handleDownloadJson() {
    const slug = deviceLabel
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const blob = new Blob([pairingJson], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tamam-device-${slug || deviceId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="rounded-lg border border-[var(--tone-amber-border)] bg-[var(--tone-amber-bg)] p-5">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex items-center gap-2 text-[var(--tone-amber-fg)]">
            <QrCode className="h-4 w-4 shrink-0" />
            <p className="text-sm font-bold">
              {isEn
                ? `Device "${deviceLabel}" registered — scan QR or save token now`
                : `تم تسجيل الجهاز «${deviceLabel}» — امسح رمز QR أو احفظ المفتاح الآن`}
            </p>
          </div>
          <p className="text-xs leading-6 text-[var(--ink-secondary)]">
            {isEn
              ? 'This one-time token will not be shown again. Scan the QR code inside the Tamam Android Listener app or download the JSON preset.'
              : 'يظهر هذا الرمز مرة واحدة فقط. امسح رمز QR من تطبيق تمام للأندرويد (Tamam Listener) أو حمّل ملف الإعدادات الجاهز.'}
          </p>

          <div>
            <label
              htmlFor="pairingApiUrl"
              className="mb-1 block text-[11px] font-semibold text-[var(--ink-secondary)]"
            >
              {isEn ? 'API Endpoint URL embedded in QR' : 'رابط الخادم المضمّن في رمز QR'}
            </label>
            <input
              id="pairingApiUrl"
              type="url"
              dir="ltr"
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
              className="field-input max-w-md text-left text-xs tabular-nums"
            />
          </div>

          <div>
            <span className="mb-1 block text-[11px] font-semibold text-[var(--ink-secondary)]">
              {isEn ? 'One-Time Device Token' : 'رمز الجهاز لمرة واحدة'}
            </span>
            <code
              dir="ltr"
              className="block overflow-x-auto rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-bold text-[var(--ink-primary)] tabular-nums"
            >
              {token}
            </code>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => void handleCopy('token', token)}
              className="btn-primary h-10 min-h-0 px-3.5 text-xs"
            >
              {copiedKey === 'token' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>
                {copiedKey === 'token'
                  ? isEn
                    ? 'Token copied'
                    : 'تم نسخ الرمز'
                  : isEn
                    ? 'Copy token'
                    : 'نسخ الرمز'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopy('json', pairingJson)}
              className="btn-secondary h-10 min-h-0 px-3.5 text-xs"
            >
              {copiedKey === 'json' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>
                {copiedKey === 'json'
                  ? isEn
                    ? 'JSON copied'
                    : 'تم نسخ الإعدادات'
                  : isEn
                    ? 'Copy pairing JSON'
                    : 'نسخ إعدادات JSON'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleDownloadJson}
              className="btn-secondary h-10 min-h-0 px-3.5 text-xs"
            >
              <Download className="h-4 w-4" />
              <span>{isEn ? 'Download .json' : 'تحميل ملف .json'}</span>
            </button>
          </div>

          <p className="text-[11px] text-[var(--ink-muted)]">
            {isEn
              ? 'OEM tip (Xiaomi / Samsung / Oppo): disable battery optimization & enable Autostart for Tamam Listener so 15m heartbeats stay online.'
              : 'ملاحظة لموبايلات شاومي وسامسونج وأوبو: عطّل توفير البطارية وفعّل التشغيل التلقائي لتطبيق تمام لضمان وصول الإشعارات والنبضات كل 15 دقيقة.'}
          </p>
        </div>

        {/* High-contrast white quiet-zone QR tile */}
        <div className="flex shrink-0 flex-col items-center justify-center rounded-md border border-[var(--border-strong)] bg-white p-3">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={isEn ? 'Device pairing QR code' : 'رمز QR لربط جهاز المتجر'}
              width={184}
              height={184}
              className="h-[184px] w-[184px] rounded-[2px]"
            />
          ) : (
            <div className="flex h-[184px] w-[184px] items-center justify-center text-xs text-neutral-500">
              {isEn ? 'Generating QR...' : 'جاري توليد QR...'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

