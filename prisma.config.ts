import 'dotenv/config';
import { defineConfig } from 'prisma/config';

/**
 * Migrations need a direct connection: poolers like Neon's or PgBouncer break
 * DDL and advisory locks. Self-hosted setups only set DATABASE_URL, so the
 * direct URL is optional and falls back to it.
 */
const migrationUrl =
  process.env.DIRECT_DATABASE_URL ?? process.env.DATABASE_URL ?? '';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: migrationUrl,
  },
});
