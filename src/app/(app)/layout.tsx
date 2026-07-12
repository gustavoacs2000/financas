import { BottomBar } from '@/components/bottom-bar';
import { Sidebar } from '@/components/sidebar';

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex min-h-svh w-full">
      <Sidebar />
      {/* pb-24 keeps content clear of the mobile bottom bar. */}
      <main className="flex-1 p-4 pb-24 md:p-8 md:pb-8">{children}</main>
      <BottomBar />
    </div>
  );
}
