import { redirect } from 'next/navigation';

import { AppHeader } from '@/components/app-header';
import { BottomBar } from '@/components/bottom-bar';
import { Sidebar } from '@/components/sidebar';
import { auth } from '@/lib/auth';
import { getCurrentWorkspace, listUserWorkspaces } from '@/lib/workspaces';

export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();
  if (!session?.user?.id) redirect('/login');

  const workspaces = await listUserWorkspaces();
  const currentWorkspace = await getCurrentWorkspace(workspaces);

  return (
    <div className="flex min-h-svh w-full">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader
          workspaces={workspaces.map(({ id, name, type }) => ({
            id,
            name,
            type,
          }))}
          currentWorkspaceId={currentWorkspace?.id}
          userName={session.user.name ?? ''}
          userEmail={session.user.email ?? ''}
        />
        {/* pb-24 keeps content clear of the mobile bottom bar. */}
        <main className="flex-1 p-4 pb-24 md:p-8 md:pb-8">{children}</main>
      </div>
      <BottomBar />
    </div>
  );
}
