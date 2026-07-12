import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { t } from '@/i18n/pt-BR';

export function UnderConstruction({ title }: { title: string }) {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <Card>
        <CardHeader>
          <CardTitle>{t.underConstruction.title}</CardTitle>
          <CardDescription>{t.underConstruction.description}</CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}
