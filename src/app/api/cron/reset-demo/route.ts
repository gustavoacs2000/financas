import { timingSafeEqual } from 'node:crypto';
import type { NextRequest } from 'next/server';

import { db } from '@/lib/db';
import { demoMode } from '@/lib/demo-mode';
import { seedDemoData } from '@/lib/demo-seed';

export const dynamic = 'force-dynamic';
// Rebuilding six months of data takes longer than the default serverless cap.
export const maxDuration = 300;

/** Constant-time compare so the secret cannot be guessed byte by byte. */
function secretMatches(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Daily reset for the public demo instance (Vercel Cron). Wipes the demo user
 * and reloads the demonstration dataset. Refuses to run unless the instance is
 * explicitly in demo mode, so it can never touch a real self-hosted database.
 */
export async function GET(request: NextRequest) {
  if (!demoMode) {
    return Response.json({ error: 'demo mode disabled' }, { status: 404 });
  }

  const expected = process.env.CRON_SECRET;
  if (!expected) {
    return Response.json({ error: 'CRON_SECRET not set' }, { status: 500 });
  }

  // Vercel Cron sends `Authorization: Bearer <CRON_SECRET>`.
  const provided =
    request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  if (!secretMatches(provided, expected)) {
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }

  try {
    const transactions = await seedDemoData(db);
    return Response.json({ status: 'ok', transactions });
  } catch (error) {
    console.error('Demo reset failed', error);
    return Response.json({ error: 'reset failed' }, { status: 500 });
  }
}
