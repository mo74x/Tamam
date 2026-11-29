import Link from 'next/link';
import { SettingsView } from '@/components/settings-view';
import { getServerSession, serverApiFetch } from '@/lib/api-server';
import type {
  AuditLogListResponse,
  BillingUsageResponse,
  SellerSettings,
  TeamMemberItem,
} from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const member = await getServerSession();

  if (!member || member.role !== 'OWNER') {
    return (
      <div className="surface-panel mx-auto max-w-lg p-8 text-center">
        <h1 className="text-lg font-bold text-[var(--ink-primary)]">
          هذه الصفحة متاحة لصاحب المتجر فقط
        </h1>
        <p className="mt-2 text-sm text-[var(--ink-secondary)]">
          تعديل إعدادات المطابقة، قوالب الردود، وإدارة فريق العمل يتطلب صلاحية «المالك».
        </p>
        <Link href="/" className="btn-primary mt-5">
          العودة لطابور الإيصالات
        </Link>
      </div>
    );
  }

  const [settings, team, usage, auditLogs] = await Promise.all([
    serverApiFetch<SellerSettings>('/settings'),
    serverApiFetch<TeamMemberItem[]>('/team'),
    serverApiFetch<BillingUsageResponse>('/billing/usage').catch(() => null),
    serverApiFetch<AuditLogListResponse>('/audit-logs?limit=20').catch(() => ({
      items: [],
      nextCursor: null,
    })),
  ]);

  return (
    <SettingsView
      initialSettings={settings}
      initialTeam={team}
      initialUsage={usage}
      initialAuditLogs={auditLogs}
      currentMemberId={member.id}
    />
  );
}
