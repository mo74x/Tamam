import { OnboardingView } from '@/components/onboarding-view';
import { getServerSession, serverApiFetch } from '@/lib/api-server';
import type { ChannelItem, RegisteredDevice } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function OnboardingPage() {
  const member = await getServerSession();
  const isOwner = member?.role === 'OWNER';

  let channels: ChannelItem[] = [];
  let devices: RegisteredDevice[] = [];

  try {
    const [chRes, devRes] = await Promise.all([
      isOwner ? serverApiFetch<ChannelItem[]>('/channels') : Promise.resolve([]),
      member?.role === 'OWNER' || member?.role === 'MODERATOR'
        ? serverApiFetch<RegisteredDevice[]>('/devices')
        : Promise.resolve([]),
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
      memberRole={member?.role ?? 'VIEWER'}
      sellerId={member?.seller.id ?? ''}
    />
  );
}
