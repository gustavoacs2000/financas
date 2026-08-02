import type { NextRequest } from 'next/server';

import { auth } from '@/lib/auth';
import {
  buildCsvArchive,
  buildJsonExport,
  collectUserData,
} from '@/lib/export-data';
import { exportRateLimiter } from '@/lib/rate-limit';

/** Data portability (LGPD): the signed-in user downloads everything we store. */
export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response('Unauthorized', { status: 401 });
  }

  // Each export reads the user's entire dataset; cap how often that can run.
  const limit = exportRateLimiter.consume(session.user.id);
  if (!limit.ok) {
    return new Response('Too Many Requests', {
      status: 429,
      headers: {
        'Retry-After': String(Math.ceil(limit.retryAfterMs / 1000)),
      },
    });
  }

  const format = request.nextUrl.searchParams.get('formato') === 'csv'
    ? 'csv'
    : 'json';
  const data = await collectUserData(session.user.id);
  const stamp = new Date().toISOString().slice(0, 10);

  if (format === 'csv') {
    const archive = buildCsvArchive(data);
    return new Response(new Uint8Array(archive), {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="grana-${stamp}.zip"`,
        'Cache-Control': 'no-store',
      },
    });
  }

  return new Response(buildJsonExport(data), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="grana-${stamp}.json"`,
      'Cache-Control': 'no-store',
    },
  });
}
