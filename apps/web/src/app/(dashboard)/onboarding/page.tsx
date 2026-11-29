import { redirect } from 'next/navigation';
import { OnboardingView } from '@/components/onboarding-view';
import { getServerSession, serverApiFetch } from '@/lib/api-server';
import type { ChannelItem, RegisteredDevice } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function OnboardingPage() {
  const member = await getServerSession();
  if (!member) {
    redirect('/login');
  }

  const isOwner = member.role === 'OWNER';

  let channels: ChannelItem[] = [];
  let devices: RegisteredDevice[] = [];

  try {
    const [chRes, devRes] = await Promise.all([
      isOwner ? serverApiFetch<ChannelItem[]>('/channels') : Promise.resolve([]),
      serverApiFetch<RegisteredDevice[]>('/devices'),
    ]);
    channels = chRes;
    devices = devRes;
  } catch {
    // Allow page to render empty state if backend is transiently unreachable
  }

  return (
    <OnboardingView
      initialChannels={channels}
      initialDevices={devices}
      memberRole={member.role}
      sellerId={member.seller.id}
    />
  );
}
