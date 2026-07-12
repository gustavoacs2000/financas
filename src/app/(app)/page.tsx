import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { t } from '@/i18n/pt-BR';

export default function DashboardPage() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t.home.title}
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">{t.home.subtitle}</p>
      </header>
      <Card>
        <CardHeader>
          <CardTitle>{t.nav.dashboard}</CardTitle>
          <CardDescription>{t.home.gettingStarted}</CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}
