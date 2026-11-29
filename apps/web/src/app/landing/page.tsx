import { LandingPage } from '@/components/landing/landing-page';
import { getServerSession } from '@/lib/api-server';

export const dynamic = 'force-dynamic';

export default async function PublicLandingPreviewPage() {
  const member = await getServerSession();
  return <LandingPage isAuthenticated={Boolean(member)} />;
}
