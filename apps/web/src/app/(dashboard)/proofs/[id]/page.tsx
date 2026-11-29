import { notFound } from 'next/navigation';
import { ProofTriageView } from '@/components/proof-triage-view';
import { ApiError } from '@/lib/api';
import { getServerSession, serverApiFetch } from '@/lib/api-server';
import type { ProofDetailResponse } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function ProofDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const member = await getServerSession();
  if (!member) {
    notFound();
  }

  let data: ProofDetailResponse;
  try {
    data = await serverApiFetch<ProofDetailResponse>(`/proofs/${encodeURIComponent(id)}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      notFound();
    }
    throw err;
  }

  return <ProofTriageView initialData={data} memberRole={member.role} />;
}
