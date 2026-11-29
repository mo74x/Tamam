import { redirect } from 'next/navigation';
import { DashboardShell } from '@/components/dashboard-shell';
import { getServerSession } from '@/lib/api-server';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const member = await getServerSession();
  if (!member) {
    redirect('/login');
  }

  return <DashboardShell member={member}>{children}</DashboardShell>;
}
