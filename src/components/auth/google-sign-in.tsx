import { signIn } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { t } from '@/i18n/pt-BR';

/**
 * Server-action form, so Google sign-in works without client JS. Rendered only
 * when the instance has Google credentials configured.
 */
export function GoogleSignIn() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <Separator className="flex-1" />
        <span className="text-xs text-muted-foreground">{t.auth.or}</span>
        <Separator className="flex-1" />
      </div>
      <form
        action={async () => {
          'use server';
          await signIn('google', { redirectTo: '/' });
        }}
      >
        <Button type="submit" variant="outline" className="w-full">
          {t.auth.googleSignIn}
        </Button>
      </form>
    </div>
  );
}
