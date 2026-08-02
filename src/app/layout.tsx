import type { Metadata } from 'next';

import { DemoBanner } from '@/components/demo-banner';
import { ThemeProvider } from '@/components/theme-provider';
import { t } from '@/i18n/pt-BR';

import './globals.css';

export const metadata: Metadata = {
  title: {
    default: t.app.name,
    template: `%s · ${t.app.name}`,
  },
  description: t.app.tagline,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <DemoBanner />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
