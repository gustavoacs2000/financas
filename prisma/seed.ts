import 'dotenv/config';

import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../src/generated/prisma/client';
import {
  DEMO_EMAIL,
  DEMO_MONTHS,
  DEMO_PASSWORD,
  seedDemoData,
} from '../src/lib/demo-seed';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const db = new PrismaClient({ adapter });

seedDemoData(db)
  .then((transactions) => {
    console.log(
      `Seed OK — ${transactions} lançamentos em ${DEMO_MONTHS} meses.\n` +
        `Login: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`,
    );
  })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
