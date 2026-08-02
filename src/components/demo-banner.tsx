import { t } from '@/i18n/pt-BR';
import { demoMode } from '@/lib/demo-mode';

/** Warning strip shown on every page of the public demo instance. */
export function DemoBanner() {
  if (!demoMode) return null;

  return (
    <div
      role="status"
      className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
    >
      <strong className="font-semibold">{t.demo.title}</strong>{' '}
      {t.demo.description}
    </div>
  );
}
