import { csvAmount, csvDate, toCsv } from '@/lib/domain/csv';
import { db } from '@/lib/db';
import { createZip, type ZipFile } from '@/lib/zip';

/**
 * Every row the user owns, across all their workspaces. Scoped the same way as
 * the rest of the app (domain rule 2): a workspace they own or belong to.
 * Password hashes are never exported.
 */
export async function collectUserData(userId: string) {
  const user = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      locale: true,
      theme: true,
      createdAt: true,
    },
  });

  const workspaces = await db.workspace.findMany({
    where: {
      OR: [{ ownerId: userId }, { members: { some: { userId } } }],
    },
    orderBy: { createdAt: 'asc' },
    include: {
      accounts: { orderBy: { createdAt: 'asc' } },
      categories: { orderBy: { name: 'asc' } },
      budgets: { orderBy: [{ month: 'asc' }] },
      recurrences: { orderBy: { createdAt: 'asc' } },
      goals: {
        orderBy: { createdAt: 'asc' },
        include: { contributions: { orderBy: { date: 'asc' } } },
      },
      importRules: { orderBy: { pattern: 'asc' } },
      transactions: { orderBy: { date: 'asc' } },
    },
  });

  const invoices = await db.invoice.findMany({
    where: { account: { workspaceId: { in: workspaces.map((w) => w.id) } } },
    orderBy: [{ accountId: 'asc' }, { referenceMonth: 'asc' }],
  });

  return { user, workspaces, invoices };
}

export type UserExport = Awaited<ReturnType<typeof collectUserData>>;

/** Full-fidelity JSON export — the portability format (LGPD). */
export function buildJsonExport(data: UserExport): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      format: 'grana-export-v1',
      ...data,
    },
    null,
    2,
  );
}

/** One CSV per entity, zipped — the spreadsheet-friendly export. */
export function buildCsvArchive(data: UserExport): Buffer {
  const { workspaces, invoices } = data;
  const workspaceName = new Map(workspaces.map((w) => [w.id, w.name]));
  const accountName = new Map(
    workspaces.flatMap((w) => w.accounts.map((a) => [a.id, a.name] as const)),
  );
  const categoryName = new Map(
    workspaces.flatMap((w) => w.categories.map((c) => [c.id, c.name] as const)),
  );

  const files: ZipFile[] = [
    {
      name: 'workspaces.csv',
      content: toCsv([
        ['id', 'nome', 'tipo', 'moeda', 'fuso'],
        ...workspaces.map((w) => [w.id, w.name, w.type, w.currency, w.timezone]),
      ]),
    },
    {
      name: 'contas.csv',
      content: toCsv([
        [
          'id',
          'workspace',
          'nome',
          'tipo',
          'saldo_inicial',
          'arquivada',
          'dia_fechamento',
          'dia_vencimento',
          'limite',
        ],
        ...workspaces.flatMap((w) =>
          w.accounts.map((a) => [
            a.id,
            w.name,
            a.name,
            a.type,
            csvAmount(a.initialBalanceCents),
            a.archived ? 'sim' : 'nao',
            a.closingDay?.toString() ?? '',
            a.dueDay?.toString() ?? '',
            a.limitCents == null ? '' : csvAmount(a.limitCents),
          ]),
        ),
      ]),
    },
    {
      name: 'categorias.csv',
      content: toCsv([
        ['id', 'workspace', 'nome', 'tipo', 'categoria_pai', 'arquivada'],
        ...workspaces.flatMap((w) =>
          w.categories.map((c) => [
            c.id,
            w.name,
            c.name,
            c.kind,
            c.parentId ? (categoryName.get(c.parentId) ?? '') : '',
            c.archived ? 'sim' : 'nao',
          ]),
        ),
      ]),
    },
    {
      name: 'transacoes.csv',
      content: toCsv([
        [
          'id',
          'workspace',
          'data',
          'descricao',
          'tipo',
          'valor',
          'conta',
          'categoria',
          'status',
          'notas',
          'tags',
          'parcela',
          'grupo_transferencia',
          'grupo_parcelamento',
        ],
        ...workspaces.flatMap((w) =>
          w.transactions.map((transaction) => [
            transaction.id,
            w.name,
            csvDate(transaction.date),
            transaction.description,
            transaction.type,
            csvAmount(transaction.amountCents),
            accountName.get(transaction.accountId) ?? '',
            transaction.categoryId
              ? (categoryName.get(transaction.categoryId) ?? '')
              : '',
            transaction.status,
            transaction.notes ?? '',
            transaction.tags.join('|'),
            transaction.installmentIndex && transaction.installmentTotal
              ? `${transaction.installmentIndex}/${transaction.installmentTotal}`
              : '',
            transaction.transferGroupId ?? '',
            transaction.installmentGroupId ?? '',
          ]),
        ),
      ]),
    },
    {
      name: 'orcamentos.csv',
      content: toCsv([
        ['workspace', 'mes', 'categoria', 'limite'],
        ...workspaces.flatMap((w) =>
          w.budgets.map((budget) => [
            w.name,
            budget.month,
            categoryName.get(budget.categoryId) ?? '',
            csvAmount(budget.limitCents),
          ]),
        ),
      ]),
    },
    {
      name: 'metas.csv',
      content: toCsv([
        ['id', 'workspace', 'nome', 'alvo', 'prazo', 'arquivada', 'guardado'],
        ...workspaces.flatMap((w) =>
          w.goals.map((goal) => [
            goal.id,
            w.name,
            goal.name,
            csvAmount(goal.targetCents),
            csvDate(goal.deadline),
            goal.archived ? 'sim' : 'nao',
            csvAmount(
              goal.contributions.reduce(
                (total, contribution) => total + contribution.amountCents,
                0,
              ),
            ),
          ]),
        ),
      ]),
    },
    {
      name: 'aportes.csv',
      content: toCsv([
        ['workspace', 'meta', 'data', 'valor'],
        ...workspaces.flatMap((w) =>
          w.goals.flatMap((goal) =>
            goal.contributions.map((contribution) => [
              w.name,
              goal.name,
              csvDate(contribution.date),
              csvAmount(contribution.amountCents),
            ]),
          ),
        ),
      ]),
    },
    {
      name: 'recorrencias.csv',
      content: toCsv([
        [
          'workspace',
          'descricao',
          'tipo',
          'valor',
          'frequencia',
          'intervalo',
          'proxima',
          'fim',
          'conta',
          'categoria',
        ],
        ...workspaces.flatMap((w) =>
          w.recurrences.map((recurrence) => [
            w.name,
            recurrence.description,
            recurrence.type,
            csvAmount(recurrence.amountCents),
            recurrence.frequency,
            recurrence.interval.toString(),
            csvDate(recurrence.nextRunDate),
            recurrence.endDate ? csvDate(recurrence.endDate) : '',
            accountName.get(recurrence.accountId) ?? '',
            recurrence.categoryId
              ? (categoryName.get(recurrence.categoryId) ?? '')
              : '',
          ]),
        ),
      ]),
    },
    {
      name: 'faturas.csv',
      content: toCsv([
        ['cartao', 'mes_referencia', 'fechamento', 'vencimento', 'status'],
        ...invoices.map((invoice) => [
          accountName.get(invoice.accountId) ?? '',
          invoice.referenceMonth,
          csvDate(invoice.closingDate),
          csvDate(invoice.dueDate),
          invoice.status,
        ]),
      ]),
    },
    {
      name: 'regras.csv',
      content: toCsv([
        ['workspace', 'padrao', 'categoria'],
        ...workspaces.flatMap((w) =>
          w.importRules.map((rule) => [
            workspaceName.get(w.id) ?? w.name,
            rule.pattern,
            categoryName.get(rule.categoryId) ?? '',
          ]),
        ),
      ]),
    },
  ];

  return createZip(files);
}
