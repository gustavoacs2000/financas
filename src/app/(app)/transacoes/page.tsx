import { UnderConstruction } from '@/components/under-construction';
import { t } from '@/i18n/pt-BR';

export const metadata = { title: t.nav.transactions };

export default function Page() {
  return <UnderConstruction title={t.nav.transactions} />;
}
