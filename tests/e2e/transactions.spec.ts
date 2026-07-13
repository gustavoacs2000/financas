import { expect, test, type Page } from '@playwright/test';

const password = 'senha-segura-123';

function uniqueEmail(): string {
  return `e2e-tx-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
}

async function registerFreshUser(page: Page): Promise<void> {
  await page.goto('/register');
  await page.getByLabel('Nome').fill('Usuária Fase 2');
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
  await expect(page.getByRole('listitem').getByText(name)).toBeVisible();
}

test('create account → add expense → balance updates', async ({ page }) => {
  await registerFreshUser(page);

  // Create an account with R$ 1.000,00.
  await createAccount(page, 'Banco Teste', '1.000,00');
  await expect(page.getByText('R$ 1.000,00').first()).toBeVisible();

  // Add a R$ 100,00 expense in it.
  await page.goto('/transacoes');
  await page.getByRole('button', { name: 'Nova transação' }).click();
  await page.getByLabel('Descrição').fill('Compra no mercado');
  await page.getByLabel('Valor').fill('100,00');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Compra no mercado')).toBeVisible();

  // Filtered-period totals reflect the expense.
  await expect(page.getByText('-R$ 100,00').first()).toBeVisible();

  // Balance is derived: 1.000,00 - 100,00 = 900,00.
  await page.goto('/contas');
  await expect(page.getByText('R$ 900,00').first()).toBeVisible();
});

test('transfer moves money between accounts without counting as income/expense', async ({
  page,
}) => {
  await registerFreshUser(page);
  await createAccount(page, 'Conta A', '500,00');
  await createAccount(page, 'Conta B', '0,00');

  // Transfer R$ 200,00 from A to B.
  await page.goto('/transacoes');
  await page.getByRole('button', { name: 'Nova transação' }).click();
  await page.getByRole('button', { name: 'Transferência' }).click();
  await page.getByLabel('Descrição').fill('Aporte para B');
  await page.getByLabel('Valor').fill('200,00');
  await page.getByLabel('Da conta').selectOption({ label: 'Conta A' });
  await page.getByLabel('Para a conta').selectOption({ label: 'Conta B' });
  await page.getByRole('button', { name: 'Salvar' }).click();

  // Both legs are listed; totals ignore transfers.
  await expect(page.getByText('Aporte para B').first()).toBeVisible();
  const incomeCard = page.locator('div', { hasText: /^Receitas/ }).last();
  await expect(incomeCard.getByText('R$ 0,00')).toBeVisible();

  // Balances: A = 300, B = 200.
  await page.goto('/contas');
  await expect(page.getByText('R$ 300,00').first()).toBeVisible();
  await expect(page.getByText('R$ 200,00').first()).toBeVisible();
});

test('quick create with "n" opens the transaction dialog anywhere', async ({
  page,
}) => {
  await registerFreshUser(page);
  await createAccount(page, 'Carteira', '50,00');

  await page.goto('/');
  await page.keyboard.press('n');
  await expect(
    page.getByRole('heading', { name: 'Nova transação' }),
  ).toBeVisible();
  await page.getByLabel('Descrição').fill('Café');
  await page.getByLabel('Valor').fill('5,00');
  await page.getByRole('button', { name: 'Salvar' }).click();
  // The dialog only closes after the server action commits.
  await expect(
    page.getByRole('heading', { name: 'Nova transação' }),
  ).not.toBeVisible();

  await page.goto('/transacoes');
  await expect(page.getByText('Café').first()).toBeVisible();
});
