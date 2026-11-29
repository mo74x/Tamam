import { DashboardShell } from '@/components/dashboard-shell';
import { LandingPage } from '@/components/landing/landing-page';
import { QueueView } from '@/components/queue-view';
import { getServerSession, serverApiFetch } from '@/lib/api-server';
import type { DailySummaryResponse, ProofListResponse } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const member = await getServerSession();

  if (!member) {
    return <LandingPage isAuthenticated={false} />;
  }

  let summary: DailySummaryResponse | null = null;
  let proofsData: ProofListResponse = { items: [], nextCursor: null };
  let initialError: string | null = null;

  try {
    const [sumRes, listRes] = await Promise.all([
      serverApiFetch<DailySummaryResponse>('/summary/daily'),
      serverApiFetch<ProofListResponse>('/proofs?limit=20'),
    ]);
    summary = sumRes;
    proofsData = listRes;
  } catch {
    initialError = 'تعذر تحميل بيانات الطابور حالياً، جرّب التحديث بعد لحظة.';
  }

  return (
    <DashboardShell member={member}>
      <QueueView
        initialSummary={summary}
        initialProofs={proofsData.items}
        initialCursor={proofsData.nextCursor}
        initialError={initialError}
      />
    </DashboardShell>
  );
}
