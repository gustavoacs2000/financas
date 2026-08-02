/**
 * Demonstration dataset. Shared by `prisma db seed` and the DEMO_MODE reset
 * endpoint, so the public demo and a local `npm run db:seed` produce exactly
 * the same data.
 */

import argon2 from 'argon2';
import { randomUUID } from 'node:crypto';

import type { PrismaClient } from '@/generated/prisma/client';
import type { Prisma } from '@/generated/prisma/client';
import {
  addMonthsAnchored,
  monthKey,
  utcDate,
} from '@/lib/domain/dates';
import {
  installmentDates,
  installmentLabel,
  splitInstallments,
} from '@/lib/domain/installments';
import { invoiceCycleFor } from '@/lib/domain/invoices';
import { createWorkspaceWithDefaultCategories } from '@/lib/workspace-setup';

export const DEMO_EMAIL = 'demo@grana.dev';
export const DEMO_PASSWORD = 'demo1234';

/** Months of history to generate, ending with the current month. */
const MONTHS = 6;

const CARD_CLOSING_DAY = 20;
const CARD_DUE_DAY = 27;

/**
 * Deterministic pseudo-random generator (mulberry32). The demo data must look
 * varied but reproduce identically on every reseed, so the public demo resets
 * to the same numbers each day.
 */
function makeRandom(seed: number) {
  let state = seed;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let result = Math.imul(state ^ (state >>> 15), 1 | state);
    result = (result + Math.imul(result ^ (result >>> 7), 61 | result)) ^ result;
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

const random = makeRandom(20260801);

/** A cents amount that varies around `base` by up to ±`spread` percent. */
function vary(base: number, spread = 0.15): number {
  return Math.round((base * (1 + (random() * 2 - 1) * spread)) / 100) * 100;
}

interface CategoryLookup {
  (name: string): string;
}

/** Resolves category ids by name within a workspace, for readable seed code. */
async function categoryResolver(
  tx: Prisma.TransactionClient,
  workspaceId: string,
): Promise<CategoryLookup> {
  const categories = await tx.category.findMany({
    where: { workspaceId },
    select: { id: true, name: true },
  });
  const byName = new Map(categories.map((c) => [c.name.toLowerCase(), c.id]));
  return (name: string) => {
    const id = byName.get(name.toLowerCase());
    if (!id) throw new Error(`Seed: category not found: ${name} (${workspaceId})`);
    return id;
  };
}

/**
 * Replaces the demo dataset. Idempotent: safe to call repeatedly, which is
 * exactly what the daily demo reset does. Returns the transaction count.
 */
export async function seedDemoData(db: PrismaClient): Promise<number> {
  // Idempotent: recreating the user cascades to everything they own.
  await db.user.deleteMany({ where: { email: DEMO_EMAIL } });

  const passwordHash = await argon2.hash(DEMO_PASSWORD);

  // The window ends with the current month so the dashboard is never empty.
  const today = new Date();
  const currentMonthStart = utcDate(
    today.getUTCFullYear(),
    today.getUTCMonth() + 1,
    1,
  );
  const firstMonthStart = addMonthsAnchored(currentMonthStart, -(MONTHS - 1), 1);

  await db.$transaction(
    async (tx) => {
      const user = await tx.user.create({
        data: { name: 'Ana Demo', email: DEMO_EMAIL, passwordHash },
      });

      const personal = await createWorkspaceWithDefaultCategories(tx, {
        ownerId: user.id,
        name: 'Pessoal',
        type: 'PERSONAL',
      });
      const business = await createWorkspaceWithDefaultCategories(tx, {
        ownerId: user.id,
        name: 'Estúdio Vega LTDA',
        type: 'BUSINESS',
      });

      const pfCategory = await categoryResolver(tx, personal.id);
      const pjCategory = await categoryResolver(tx, business.id);

      // ---------- accounts ----------
      const checking = await tx.account.create({
        data: {
          workspaceId: personal.id,
          name: 'Conta Corrente',
          type: 'CHECKING',
          initialBalanceCents: 320000,
        },
      });
      const wallet = await tx.account.create({
        data: {
          workspaceId: personal.id,
          name: 'Carteira',
          type: 'WALLET',
          initialBalanceCents: 15000,
        },
      });
      const savings = await tx.account.create({
        data: {
          workspaceId: personal.id,
          name: 'Reserva',
          type: 'SAVINGS',
          initialBalanceCents: 800000,
        },
      });
      const card = await tx.account.create({
        data: {
          workspaceId: personal.id,
          name: 'Cartão de Crédito',
          type: 'CREDIT_CARD',
          initialBalanceCents: 0,
          closingDay: CARD_CLOSING_DAY,
          dueDay: CARD_DUE_DAY,
          limitCents: 800000,
        },
      });
      const businessChecking = await tx.account.create({
        data: {
          workspaceId: business.id,
          name: 'Conta PJ',
          type: 'CHECKING',
          initialBalanceCents: 1200000,
        },
      });

      /** Invoice rows are created lazily, one per card cycle. */
      const invoiceCache = new Map<string, string>();
      async function invoiceFor(date: Date): Promise<string> {
        const cycle = invoiceCycleFor(date, CARD_CLOSING_DAY, CARD_DUE_DAY);
        const cached = invoiceCache.get(cycle.referenceMonth);
        if (cached) return cached;
        const invoice = await tx.invoice.create({
          data: {
            accountId: card.id,
            referenceMonth: cycle.referenceMonth,
            closingDate: cycle.closingDate,
            dueDate: cycle.dueDate,
          },
        });
        invoiceCache.set(cycle.referenceMonth, invoice.id);
        return invoice.id;
      }

      const rows: Prisma.TransactionCreateManyInput[] = [];

      // ---------- month by month ----------
      for (let index = 0; index < MONTHS; index += 1) {
        const monthStart = addMonthsAnchored(firstMonthStart, index, 1);
        const year = monthStart.getUTCFullYear();
        const month = monthStart.getUTCMonth() + 1;
        const isCurrentMonth = index === MONTHS - 1;
        const day = (d: number) => utcDate(year, month, d);

        // PJ: two service invoices in, taxes and tooling out.
        rows.push({
          workspaceId: business.id,
          accountId: businessChecking.id,
          categoryId: pjCategory('Receita de serviços'),
          type: 'INCOME',
          amountCents: vary(1450000),
          date: day(5),
          description: 'Projeto de identidade visual',
          status: 'CLEARED',
        });
        rows.push({
          workspaceId: business.id,
          accountId: businessChecking.id,
          categoryId: pjCategory('Receita de serviços'),
          type: 'INCOME',
          amountCents: vary(680000),
          date: day(18),
          description: 'Consultoria mensal',
          status: 'CLEARED',
        });
        rows.push({
          workspaceId: business.id,
          accountId: businessChecking.id,
          categoryId: pjCategory('DAS / Simples'),
          type: 'EXPENSE',
          amountCents: vary(128000, 0.05),
          date: day(20),
          description: 'DAS Simples Nacional',
          status: isCurrentMonth ? 'PENDING' : 'CLEARED',
        });
        rows.push({
          workspaceId: business.id,
          accountId: businessChecking.id,
          categoryId: pjCategory('Software e assinaturas'),
          type: 'EXPENSE',
          amountCents: 24900,
          date: day(8),
          description: 'Assinatura Adobe',
          status: 'CLEARED',
        });
        rows.push({
          workspaceId: business.id,
          accountId: businessChecking.id,
          categoryId: pjCategory('Contabilidade'),
          type: 'EXPENSE',
          amountCents: 39000,
          date: day(10),
          description: 'Honorários contábeis',
          status: 'CLEARED',
        });

        // Pró-labore PJ→PF: two linked legs sharing a transferGroupId. The
        // consolidated report must neutralise these (domain rule 7).
        const proLaboreCents = 750000;
        const transferGroupId = randomUUID();
        rows.push({
          workspaceId: business.id,
          accountId: businessChecking.id,
          type: 'TRANSFER',
          amountCents: -proLaboreCents,
          date: day(5),
          description: 'Pró-labore',
          status: 'CLEARED',
          transferGroupId,
        });
        rows.push({
          workspaceId: personal.id,
          accountId: checking.id,
          type: 'TRANSFER',
          amountCents: proLaboreCents,
          date: day(5),
          description: 'Pró-labore',
          status: 'CLEARED',
          transferGroupId,
        });

        // PF: fixed costs.
        rows.push({
          workspaceId: personal.id,
          accountId: checking.id,
          categoryId: pfCategory('Aluguel'),
          type: 'EXPENSE',
          amountCents: 210000,
          date: day(10),
          description: 'Aluguel',
          status: isCurrentMonth ? 'PENDING' : 'CLEARED',
        });
        rows.push({
          workspaceId: personal.id,
          accountId: checking.id,
          categoryId: pfCategory('Energia'),
          type: 'EXPENSE',
          amountCents: vary(28000, 0.25),
          date: day(12),
          description: 'Energia elétrica',
          status: isCurrentMonth ? 'PENDING' : 'CLEARED',
        });
        rows.push({
          workspaceId: personal.id,
          accountId: checking.id,
          categoryId: pfCategory('Internet'),
          type: 'EXPENSE',
          amountCents: 12990,
          date: day(15),
          description: 'Internet fibra',
          status: 'CLEARED',
        });

        // PF: card spending across the cycle.
        const groceries: [number, number][] = [
          [3, 18500],
          [11, 22400],
          [19, 16800],
          [26, 20100],
        ];
        for (const [dayOfMonth, base] of groceries) {
          const date = day(dayOfMonth);
          rows.push({
            workspaceId: personal.id,
            accountId: card.id,
            categoryId: pfCategory('Mercado'),
            type: 'EXPENSE',
            amountCents: vary(base, 0.3),
            date,
            description: 'Supermercado Pão de Açúcar',
            status: 'CLEARED',
            invoiceId: await invoiceFor(date),
          });
        }

        const outings: [number, number, string, string][] = [
          [7, 8900, 'Restaurante Sal e Brasa', 'Restaurantes'],
          [14, 4500, 'Uber viagem', 'App de transporte'],
          [21, 5590, 'Cinema Belas Artes', 'Lazer'],
          [24, 3200, 'Uber viagem', 'App de transporte'],
        ];
        for (const [dayOfMonth, base, description, category] of outings) {
          const date = day(dayOfMonth);
          rows.push({
            workspaceId: personal.id,
            accountId: card.id,
            categoryId: pfCategory(category),
            type: 'EXPENSE',
            amountCents: vary(base, 0.4),
            date,
            description,
            status: 'CLEARED',
            invoiceId: await invoiceFor(date),
          });
        }

        rows.push({
          workspaceId: personal.id,
          accountId: wallet.id,
          categoryId: pfCategory('Restaurantes'),
          type: 'EXPENSE',
          amountCents: vary(3800, 0.35),
          date: day(16),
          description: 'Padaria',
          status: 'CLEARED',
        });

        // Monthly saving into the reserve, as a transfer between PF accounts.
        const savingGroupId = randomUUID();
        rows.push({
          workspaceId: personal.id,
          accountId: checking.id,
          type: 'TRANSFER',
          amountCents: -100000,
          date: day(6),
          description: 'Aporte na reserva',
          status: 'CLEARED',
          transferGroupId: savingGroupId,
        });
        rows.push({
          workspaceId: personal.id,
          accountId: savings.id,
          type: 'TRANSFER',
          amountCents: 100000,
          date: day(6),
          description: 'Aporte na reserva',
          status: 'CLEARED',
          transferGroupId: savingGroupId,
        });
      }

      // ---------- a 10x installment purchase, three months back ----------
      const installmentStart = addMonthsAnchored(
        addMonthsAnchored(firstMonthStart, MONTHS - 4, 1),
        0,
        1,
      );
      const firstInstallmentDate = utcDate(
        installmentStart.getUTCFullYear(),
        installmentStart.getUTCMonth() + 1,
        14,
      );
      const totalCents = 649900;
      const parts = splitInstallments(totalCents, 10);
      const dates = installmentDates(firstInstallmentDate, 10);
      const installmentGroupId = randomUUID();
      for (let i = 0; i < parts.length; i += 1) {
        rows.push({
          workspaceId: personal.id,
          accountId: card.id,
          categoryId: pfCategory('Compras'),
          type: 'EXPENSE',
          amountCents: parts[i],
          date: dates[i],
          description: installmentLabel('Notebook', i + 1, 10),
          // Everything after the current month is still to come.
          status: dates[i] > currentMonthStart ? 'PENDING' : 'CLEARED',
          installmentGroupId,
          installmentIndex: i + 1,
          installmentTotal: 10,
          invoiceId: await invoiceFor(dates[i]),
        });
      }

      await tx.transaction.createMany({ data: rows });

      // Closed invoices for every cycle except the one still open.
      const openCycle = invoiceCycleFor(today, CARD_CLOSING_DAY, CARD_DUE_DAY);
      await tx.invoice.updateMany({
        where: {
          accountId: card.id,
          referenceMonth: { lt: openCycle.referenceMonth },
        },
        data: { status: 'CLOSED' },
      });

      // ---------- budgets: the last three months ----------
      const budgetTargets: [string, number][] = [
        ['Mercado', 90000],
        ['Restaurantes', 40000],
        ['App de transporte', 25000],
        ['Lazer', 30000],
        ['Aluguel', 210000],
      ];
      for (let index = MONTHS - 3; index < MONTHS; index += 1) {
        const month = monthKey(addMonthsAnchored(firstMonthStart, index, 1));
        await tx.budget.createMany({
          data: budgetTargets.map(([name, limitCents]) => ({
            workspaceId: personal.id,
            categoryId: pfCategory(name),
            month,
            limitCents,
          })),
        });
      }

      // ---------- goals ----------
      const emergencyGoal = await tx.goal.create({
        data: {
          workspaceId: personal.id,
          name: 'Reserva de emergência',
          targetCents: 1500000,
          deadline: utcDate(currentMonthStart.getUTCFullYear() + 1, 12, 31),
        },
      });
      await tx.goalContribution.createMany({
        data: Array.from({ length: MONTHS }, (_, index) => ({
          goalId: emergencyGoal.id,
          amountCents: 100000,
          date: utcDate(
            addMonthsAnchored(firstMonthStart, index, 1).getUTCFullYear(),
            addMonthsAnchored(firstMonthStart, index, 1).getUTCMonth() + 1,
            6,
          ),
        })),
      });

      await tx.goal.create({
        data: {
          workspaceId: personal.id,
          name: 'Viagem ao Chile',
          targetCents: 900000,
          deadline: utcDate(currentMonthStart.getUTCFullYear() + 1, 3, 15),
          contributions: {
            create: [
              { amountCents: 150000, date: addMonthsAnchored(currentMonthStart, -2, 12) },
              { amountCents: 120000, date: addMonthsAnchored(currentMonthStart, -1, 12) },
            ],
          },
        },
      });

      // ---------- recurrences ----------
      const nextMonthStart = addMonthsAnchored(currentMonthStart, 1, 1);
      await tx.recurrence.createMany({
        data: [
          {
            workspaceId: personal.id,
            accountId: checking.id,
            categoryId: pfCategory('Aluguel'),
            type: 'EXPENSE',
            amountCents: 210000,
            description: 'Aluguel',
            frequency: 'MONTHLY',
            interval: 1,
            anchorDay: 10,
            nextRunDate: utcDate(
              nextMonthStart.getUTCFullYear(),
              nextMonthStart.getUTCMonth() + 1,
              10,
            ),
          },
          {
            workspaceId: personal.id,
            accountId: checking.id,
            categoryId: pfCategory('Internet'),
            type: 'EXPENSE',
            amountCents: 12990,
            description: 'Internet fibra',
            frequency: 'MONTHLY',
            interval: 1,
            anchorDay: 15,
            nextRunDate: utcDate(
              nextMonthStart.getUTCFullYear(),
              nextMonthStart.getUTCMonth() + 1,
              15,
            ),
          },
          {
            workspaceId: business.id,
            accountId: businessChecking.id,
            categoryId: pjCategory('DAS / Simples'),
            type: 'EXPENSE',
            amountCents: 128000,
            description: 'DAS Simples Nacional',
            frequency: 'MONTHLY',
            interval: 1,
            anchorDay: 20,
            nextRunDate: utcDate(
              nextMonthStart.getUTCFullYear(),
              nextMonthStart.getUTCMonth() + 1,
              20,
            ),
          },
        ],
      });

      // ---------- auto-categorization rules ----------
      await tx.importRule.createMany({
        data: [
          { workspaceId: personal.id, pattern: 'UBER', categoryId: pfCategory('App de transporte') },
          { workspaceId: personal.id, pattern: 'PAO DE ACUCAR', categoryId: pfCategory('Mercado') },
          { workspaceId: personal.id, pattern: 'PADARIA', categoryId: pfCategory('Restaurantes') },
          { workspaceId: business.id, pattern: 'DAS', categoryId: pjCategory('DAS / Simples') },
        ],
      });
    },
    // Six months of rows across two workspaces takes longer than the default.
    { timeout: 120_000 },
  );

  return db.transaction.count({
    where: { workspace: { owner: { email: DEMO_EMAIL } } },
  });
}

/** Months of history the dataset spans — used in log output. */
export const DEMO_MONTHS = MONTHS;
