import { redirect } from 'next/navigation';

import { t } from '@/i18n/pt-BR';
import { auth } from '@/lib/auth';

export default async function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();
  if (session?.user) redirect('/');

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 p-4">
      <header className="flex flex-col items-center gap-1 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">{t.app.name}</h1>
        <p className="text-sm text-muted-foreground">{t.app.tagline}</p>
      </header>
      <div className="w-full max-w-sm">{children}</div>
    </div>
  );
}
