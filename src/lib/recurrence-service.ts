import { db } from '@/lib/db';
import { occurrencesUntil } from '@/lib/domain/recurrence';
import { invoiceIdFor } from '@/lib/invoice-service';

interface WorkspaceRef {
  id: string;
  timezone: string;
}

/** Calendar "today" in the workspace timezone, at UTC midnight (rule 8). */
function todayIn(timezone: string): Date {
  const day = new Date().toLocaleDateString('en-CA', { timeZone: timezone });
  return new Date(`${day}T00:00:00.000Z`);
}

/**
 * Materializes every due occurrence of the workspace's recurrences as
 * PENDING transactions and advances nextRunDate (SPEC 3.3). Called when
 * the app shell renders; cheap when nothing is due.
 */
export async function materializeDueRecurrences(
  workspace: WorkspaceRef,
): Promise<void> {
  const today = todayIn(workspace.timezone);

  const due = await db.recurrence.findMany({
    where: { workspaceId: workspace.id, nextRunDate: { lte: today } },
    include: { account: true },
  });

  for (const recurrence of due) {
    const { occurrences, nextRunDate } = occurrencesUntil(
      recurrence.nextRunDate,
      today,
      {
        frequency: recurrence.frequency,
        interval: recurrence.interval,
        anchorDay: recurrence.anchorDay,
      },
      recurrence.endDate,
    );

    await db.$transaction(async (tx) => {
      for (const date of occurrences) {
        await tx.transaction.create({
          data: {
            workspaceId: workspace.id,
            accountId: recurrence.accountId,
            categoryId: recurrence.categoryId,
            type: recurrence.type,
            amountCents: recurrence.amountCents,
            date,
            description: recurrence.description,
            status: 'PENDING',
            notes: recurrence.notes,
            tags: recurrence.tags,
            recurrenceId: recurrence.id,
            // Card recurrences (e.g. subscriptions) land on invoices too.
            invoiceId: await invoiceIdFor(tx, recurrence.account, date),
          },
        });
      }
      await tx.recurrence.update({
        where: { id: recurrence.id },
        data: { nextRunDate },
      });
    });
  }
}
