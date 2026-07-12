import { headers } from 'next/headers';

/** Best-effort client IP for rate-limiting keys. */
export async function clientIp(): Promise<string> {
  const headerStore = await headers();
  return headerStore.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
}
