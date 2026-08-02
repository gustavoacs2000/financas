import { expect, test, type Page } from '@playwright/test';

const password = 'senha-segura-123';

function uniqueEmail(): string {
  return `e2e-f3-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
}

async function registerFreshUser(page: Page): Promise<void> {
  await page.goto('/register');
  await page.getByLabel('Nome').fill('Usuária Fase 3');
  await page.getByLabel('E-mail').fill(uniqueEmail());
  await page.getByLabel('Senha').fill(password);
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page).toHaveURL('/');
}

async function createAccount(page: Page, name: string, initial: string) {
  await page.goto('/contas');
  await page.getByRole('button', { name: 'Nova conta' }).click();
  await page.getByLabel('Nome').fill(name);
  await page.getByLabel('Saldo inicial').fill(initial);
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(
    page.getByRole('listitem').getByText(name, { exact: true }),
  ).toBeVisible();
}

function monthRange(offsetMonths: number): { from: string; to: string } {
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 1);
  const to = new Date(now.getFullYear(), now.getMonth() + offsetMonths + 1, 0);
  return {
    from: from.toLocaleDateString('en-CA'),
    to: to.toLocaleDateString('en-CA'),
  };
}

test('10x installment purchase shows up month by month', async ({ page }) => {
  await registerFreshUser(page);
  await createAccount(page, 'Banco Parcelas', '5.000,00');

  await page.goto('/transacoes');
  await page.getByRole('button', { name: 'Nova transação' }).click();
  await page.getByLabel('Descrição').fill('Notebook');
  await page.getByLabel('Valor').fill('1.000,10');
  await page.getByLabel('Parcelar em').selectOption('10');
  await page.getByRole('button', { name: 'Salvar' }).click();

  // Current month: first installment with the cents remainder (100,10/10
  // → 100,01 + 9 × 100,01? no: 100010/10 = 10001 exact → 100,01 each).
  await expect(page.getByText('Notebook (1/10)')).toBeVisible();

  // Next month shows installment 2/10.
  const next = monthRange(1);
  await page.goto(`/transacoes?de=${next.from}&ate=${next.to}`);
  await expect(page.getByText('Notebook (2/10)')).toBeVisible();

  // Nine months ahead shows the last installment.
  const last = monthRange(9);
  await page.goto(`/transacoes?de=${last.from}&ate=${last.to}`);
  await expect(page.getByText('Notebook (10/10)')).toBeVisible();
});

test('remainder cents go to the first installment', async ({ page }) => {
  await registerFreshUser(page);
  await createAccount(page, 'Banco Resto', '1.000,00');

  await page.goto('/transacoes');
  await page.getByRole('button', { name: 'Nova transação' }).click();
  await page.getByLabel('Descrição').fill('Sofá');
  await page.getByLabel('Valor').fill('10,00');
  await page.getByLabel('Parcelar em').selectOption('3');
  await page.getByRole('button', { name: 'Salvar' }).click();

  // 1000 / 3 → 334 + 333 + 333.
  await expect(page.getByText('Sofá (1/3)')).toBeVisible();
  await expect(page.getByText('-R$ 3,34').first()).toBeVisible();
});

test('card expense lands on the right invoice by closing day', async ({
  page,
}) => {
  await registerFreshUser(page);
  await createAccount(page, 'Banco Azul', '3.000,00');

  // Credit card closing on the 25th, due on the 5th.
  await page.goto('/contas');
  await page.getByRole('button', { name: 'Nova conta' }).click();
  await page.getByLabel('Nome').fill('Cartão Roxo');
  await page.getByLabel('Tipo').selectOption('CREDIT_CARD');
  await page.getByLabel('Dia de fechamento').fill('25');
  await page.getByLabel('Dia de vencimento').fill('5');
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(
    page.getByRole('listitem').getByText('Cartão Roxo'),
  ).toBeVisible();

  // Purchase before the closing day → July invoice.
  await page.goto('/transacoes');
  await page.getByRole('button', { name: 'Nova transação' }).click();
  await page.getByLabel('Descrição').fill('Jantar');
  await page.getByLabel('Valor').fill('120,00');
  await page.getByLabel('Data').fill('2026-07-10');
  // Scoped to the dialog: the filter bar also has a "Conta" select.
  await page
    .getByRole('dialog')
    .getByLabel('Conta', { exact: true })
    .selectOption({ label: 'Cartão Roxo' });
  await page.getByRole('button', { name: 'Salvar' }).click();
  // Let the save settle before navigating: a goto mid-action cancels it.
  await expect(page.getByRole('dialog')).toBeHidden();
  // The list defaults to the current month, so ask for the range this test
  // writes into — otherwise the assertion only passes during July 2026.
  await page.goto('/transacoes?de=2026-07-01&ate=2026-07-31');
  await expect(page.getByText('Jantar')).toBeVisible();

  // Purchase after the closing day → August invoice.
  await page.getByRole('button', { name: 'Nova transação' }).click();
  await page.getByLabel('Descrição').fill('Mercado fim de mês');
  await page.getByLabel('Valor').fill('80,00');
  await page.getByLabel('Data').fill('2026-07-26');
  await page
    .getByRole('dialog')
    .getByLabel('Conta', { exact: true })
    .selectOption({ label: 'Cartão Roxo' });
  await page.getByRole('button', { name: 'Salvar' }).click();

  // Invoices page shows both cycles with the right totals.
  await page.goto('/contas');
  await page.getByRole('link', { name: 'Faturas' }).click();
  await expect(page.getByText('Julho de 2026')).toBeVisible();
  await expect(page.getByText('Agosto de 2026')).toBeVisible();
  await expect(page.getByText('R$ 120,00').first()).toBeVisible();
  await expect(page.getByText('R$ 80,00').first()).toBeVisible();

  // Pay the JULY invoice (invoices are listed newest first).
  const julyCard = page.locator('li', { hasText: 'Julho de 2026' });
  await julyCard.getByRole('button', { name: 'Pagar fatura' }).click();
  await page.getByRole('button', { name: 'Pagar', exact: true }).click();
  // The dialog closes only after the payment commits; then the badge
  // flips to "Paga" and the pay button disappears.
  await expect(
    page.getByRole('button', { name: 'Pagar', exact: true }),
  ).not.toBeVisible();
  await expect(julyCard.getByText('Paga', { exact: true })).toBeVisible();
  await expect(
    julyCard.getByRole('button', { name: 'Pagar fatura' }),
  ).not.toBeVisible();

  // The bank account balance dropped by the invoice total.
  await page.goto('/contas');
  await expect(page.getByText('R$ 2.880,00').first()).toBeVisible();
});

test('pró-labore: cross-workspace transfer PJ→PF', async ({ page }) => {
  await registerFreshUser(page);

  // PF account in the default "Pessoal" workspace.
  await createAccount(page, 'Conta PF', '0,00');

  // Create the PJ workspace (switches to it automatically).
  await page.getByRole('button', { name: 'Trocar workspace' }).click();
  await page.getByRole('menuitem', { name: 'Novo workspace' }).click();
  await page.getByLabel('Nome').fill('Empresa E2E');
  await page.getByText('Empresa (PJ)', { exact: true }).click();
  await page.getByRole('button', { name: 'Criar workspace' }).click();
  // Still on /contas — the switcher reflects the new current workspace.
  await expect(
    page.getByRole('button', { name: 'Trocar workspace' }),
  ).toContainText('Empresa E2E');

  await createAccount(page, 'Conta PJ', '10.000,00');

  // Transfer 3.000 from Conta PJ to Conta PF (Pessoal workspace).
  await page.goto('/transacoes');
  await page.getByRole('button', { name: 'Nova transação' }).click();
  await page.getByRole('button', { name: 'Transferência' }).click();
  await page.getByLabel('Descrição').fill('Pró-labore julho');
  await page.getByLabel('Valor').fill('3.000,00');
  await page
    .getByLabel('Workspace de destino')
    .selectOption({ label: 'Pessoal' });
  await page.getByLabel('Para a conta').selectOption({ label: 'Conta PF' });
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Pró-labore julho')).toBeVisible();

  // PJ account went down…
  await page.goto('/contas');
  await expect(page.getByText('R$ 7.000,00').first()).toBeVisible();

  // …and the PF account received it.
  await page.getByRole('button', { name: 'Trocar workspace' }).click();
  await page.getByRole('menuitem', { name: 'Pessoal' }).click();
  await expect(
    page.getByRole('button', { name: 'Trocar workspace' }),
  ).toContainText('Pessoal');
  await page.goto('/contas');
  await expect(page.getByText('R$ 3.000,00').first()).toBeVisible();

  // The incoming leg is listed in the PF workspace too.
  await page.goto('/transacoes');
  await expect(page.getByText('Pró-labore julho')).toBeVisible();
});

test('recurrence materializes as PENDING and can be confirmed', async ({
  page,
}) => {
  await registerFreshUser(page);
  await createAccount(page, 'Conta Fixas', '2.000,00');

  // Create a monthly recurrence starting today.
  await page.goto('/transacoes/fixas');
  await page.getByRole('button', { name: 'Nova fixa' }).click();
  await page.getByLabel('Descrição').fill('Aluguel');
  await page.getByLabel('Valor').fill('1.500,00');
  await page.getByRole('button', { name: 'Criar fixa' }).click();
  await expect(page.getByText('Aluguel').first()).toBeVisible();

  // Opening the app materialized it as a PENDING transaction. (exact:
  // the category filter also has an "— Aluguel" option.)
  await page.goto('/transacoes');
  await expect(page.getByText('Aluguel', { exact: true })).toBeVisible();
  await expect(page.getByText('Pendente')).toBeVisible();

  // Confirm it → status becomes CLEARED (badge disappears).
  await page.getByRole('button', { name: /^Confirmar: Aluguel/ }).click();
  await expect(page.getByText('Pendente')).not.toBeVisible();

  // The next occurrence is scheduled a month ahead.
  await page.goto('/transacoes/fixas');
  await expect(page.getByText('Próximo lançamento')).toBeVisible();
});
