import { expect, test, type Page } from '@playwright/test';

const password = 'senha-segura-123';

function uniqueEmail(): string {
  return `e2e-f56-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
}

function dateInput(offsetDays = 0): string {
  const value = new Date();
  value.setDate(value.getDate() + offsetDays);
  return value.toLocaleDateString('en-CA');
}

async function registerFreshUser(page: Page): Promise<void> {
  await page.goto('/register');
  await page.getByLabel('Nome').fill('Usuária Fases 5 e 6');
  await page.getByLabel('E-mail').fill(uniqueEmail());
  await page.getByLabel('Senha').fill(password);
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page).toHaveURL('/');
}

async function createAccount(page: Page) {
  await page.goto('/contas');
  await page.getByRole('button', { name: 'Nova conta' }).click();
  await page.getByLabel('Nome').fill('Banco Dashboard');
  await page.getByLabel('Saldo inicial').fill('1.000,00');
  await page.getByRole('button', { name: 'Criar conta' }).click();
  // Callers navigate straight after this; a goto mid-action cancels the save.
  await expect(
    page.getByRole('listitem').getByText('Banco Dashboard'),
  ).toBeVisible();
}

test('create goal → add contribution → progress and projection update', async ({
  page,
}) => {
  await registerFreshUser(page);
  await page.goto('/metas');

  await page.getByRole('button', { name: 'Nova meta' }).click();
  await page.getByLabel('Nome').fill('Reserva E2E');
  await page.getByLabel('Valor-alvo').fill('1.000,00');
  await page.getByLabel('Prazo').fill(dateInput(365));
  await page.getByRole('button', { name: 'Criar meta' }).click();

  const goal = page.getByRole('listitem').filter({ hasText: 'Reserva E2E' });
  await expect(goal.getByRole('progressbar')).toHaveAttribute(
    'aria-valuenow',
    '0',
  );

  await goal.getByRole('button', { name: 'Adicionar aporte' }).click();
  await page.getByLabel('Valor').fill('300,00');
  await page.getByLabel('Data').fill(dateInput());
  await page.getByRole('button', { name: 'Registrar aporte' }).click();

  await expect(goal.getByRole('progressbar')).toHaveAttribute(
    'aria-valuenow',
    '30',
  );
  await expect(goal.getByText('R$ 300,00').first()).toBeVisible();
  await expect(
    goal.getByText('Faça aportes para calcular uma previsão'),
  ).not.toBeVisible();
});

test('dashboard and reports reflect a cleared expense', async ({ page }) => {
  await registerFreshUser(page);
  await createAccount(page);

  await page.goto('/transacoes');
  await page.getByRole('button', { name: 'Nova transação' }).click();
  await page.getByLabel('Descrição').fill('Despesa Dashboard E2E');
  await page.getByLabel('Valor').fill('125,00');
  await page.getByRole('button', { name: 'Salvar' }).click();
  // Navigating away before the server action settles cancels it, which loses
  // the transaction. Wait for the dialog to close first.
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByText('Despesa Dashboard E2E')).toBeVisible();

  await page.goto('/');
  await expect(page.getByText('R$ 875,00').first()).toBeVisible();
  await expect(page.getByText('R$ 125,00').first()).toBeVisible();

  await page.goto('/relatorios?aba=fluxo');
  const currentRow = page.locator('tbody tr').last();
  // Exact: the same row also carries the net result as "-R$ 125,00", which a
  // substring match would ambiguously hit.
  await expect(currentRow.getByText('R$ 125,00', { exact: true })).toBeVisible();
});
