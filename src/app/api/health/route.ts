import { db } from '@/lib/db';

// Always hit the database; a cached "ok" would defeat the check.
export const dynamic = 'force-dynamic';

/**
 * Liveness + readiness for Docker/orchestrators. Deliberately unauthenticated
 * and free of any data: it only reports whether the app can reach Postgres.
 */
export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return Response.json({ status: 'ok' });
  } catch {
    return Response.json({ status: 'error' }, { status: 503 });
  }
}
