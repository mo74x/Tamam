import { redirect } from 'next/navigation';
import { EvidenceView } from '@/components/evidence-view';
import { getServerSession, serverApiFetch } from '@/lib/api-server';
import type { EvidenceListResponse } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function EvidencePage() {
  const member = await getServerSession();
  if (!member) {
    redirect('/login');
  }

  let data: EvidenceListResponse = { items: [], nextCursor: null };
  let initialError: string | null = null;

  try {
    data = await serverApiFetch<EvidenceListResponse>('/evidence?limit=25');
  } catch {
    initialError = 'تعذر تحميل سجل رسائل التحويلات حالياً.';
  }

  return (
    <EvidenceView
      initialItems={data.items}
      initialCursor={data.nextCursor}
      memberRole={member.role}
      initialError={initialError}
    />
  );
}
