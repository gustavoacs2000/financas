import 'dotenv/config';

import { PrismaPg } from '@prisma/adapter-pg';
import argon2 from 'argon2';

import { PrismaClient } from '../src/generated/prisma/client';
import { createWorkspaceWithDefaultCategories } from '../src/lib/workspace-setup';

const DEMO_EMAIL = 'demo@grana.dev';
const DEMO_PASSWORD = 'demo1234';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const db = new PrismaClient({ adapter });

async function main() {
  // Idempotent: recreate the demo user (cascades to workspaces/categories).
  await db.user.deleteMany({ where: { email: DEMO_EMAIL } });

  const passwordHash = await argon2.hash(DEMO_PASSWORD);

  await db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { name: 'Demo', email: DEMO_EMAIL, passwordHash },
    });
    await createWorkspaceWithDefaultCategories(tx, {
      ownerId: user.id,
      name: 'Pessoal',
      type: 'PERSONAL',
    });
    await createWorkspaceWithDefaultCategories(tx, {
      ownerId: user.id,
      name: 'Empresa Demo LTDA',
      type: 'BUSINESS',
    });
  });

  console.log(`Seed OK — login: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
