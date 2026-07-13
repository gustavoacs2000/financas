import { expect, test, type Page } from '@playwright/test';

const password = 'senha-segura-123';

function uniqueEmail(): string {
  return `e2e-f4-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
}

async function registerFreshUser(page: Page): Promise<void> {
  await page.goto('/register');
  await page.getByLabel('Nome').fill('Usuária Fase 4');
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

function monthKeyWithOffset(offset: number): string {
  const now = new Date();
  const shifted = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const month = String(shifted.getMonth() + 1).padStart(2, '0');
  return `${shifted.getFullYear()}-${month}`;
}

async function createExpense(
  page: Page,
  description: string,
  amount: string,
  categoryLabel: string,
) {
  await page.goto('/transacoes');
  await page.getByRole('button', { name: 'Nova transação' }).click();
  await page.getByLabel('Descrição').fill(description);
  await page.getByLabel('Valor').fill(amount);
  // Scoped to the dialog: the filter bar also has a "Categoria" select.
  await page
    .getByRole('dialog')
    .getByLabel('Categoria', { exact: true })
    .selectOption({ label: categoryLabel });
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText(description)).toBeVisible();
}

test('budget bar tracks expenses, including subcategories', async ({
  page,
}) => {
  await registerFreshUser(page);
  await createAccount(page, 'Banco Orçamento', '5.000,00');

  // Define a R$ 1.000,00 budget for Alimentação.
  await page.goto('/orcamentos');
  await page.getByRole('button', { name: 'Novo orçamento' }).click();
  await page
    .getByLabel('Categoria', { exact: true })
    .selectOption({ label: 'Alimentação' });
  await page.getByLabel('Limite mensal').fill('1.000,00');
  await page.getByRole('button', { name: 'Definir orçamento' }).click();
  await expect(page.getByText('R$ 0,00 de R$ 1.000,00')).toBeVisible();
  await expect(page.getByText('Ok', { exact: true })).toBeVisible();

  // An expense in a SUBCATEGORY of Alimentação counts toward the budget.
  await createExpense(page, 'Compra do mês', '500,00', '— Mercado');
  await page.goto('/orcamentos');
  await expect(page.getByText('R$ 500,00 de R$ 1.000,00')).toBeVisible();
  await expect(page.getByText('Resta R$ 500,00')).toBeVisible();
  await expect(page.getByText('Ok', { exact: true })).toBeVisible();

  // 850/1000 = 85% → warning state.
  await createExpense(page, 'Feira', '350,00', 'Alimentação');
  await page.goto('/orcamentos');
  await expect(page.getByText('R$ 850,00 de R$ 1.000,00')).toBeVisible();
  await expect(page.getByText('Atenção', { exact: true })).toBeVisible();

  // 1050/1000 → over budget.
  await createExpense(page, 'Jantar fora', '200,00', '— Restaurantes');
  await page.goto('/orcamentos');
  await expect(page.getByText('R$ 1.050,00 de R$ 1.000,00')).toBeVisible();
  await expect(page.getByText('Estourado', { exact: true })).toBeVisible();
  await expect(page.getByText('Estourou R$ 50,00')).toBeVisible();
});

test('copy budgets from the previous month', async ({ page }) => {
  await registerFreshUser(page);
  await createAccount(page, 'Banco Cópia', '1.000,00');

  // Budget in the current month.
  await page.goto('/orcamentos');
  await page.getByRole('button', { name: 'Novo orçamento' }).click();
  await page
    .getByLabel('Categoria', { exact: true })
    .selectOption({ label: 'Transporte' });
  await page.getByLabel('Limite mensal').fill('300,00');
  await page.getByRole('button', { name: 'Definir orçamento' }).click();
  await expect(page.getByText('R$ 0,00 de R$ 300,00')).toBeVisible();

  // Next month starts empty; copying brings the limit over with zero spent.
  await page.getByRole('link', { name: 'Próximo mês' }).click();
  await expect(
    page.getByText('Nenhum orçamento neste mês', { exact: false }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Copiar do mês anterior' }).click();
  await expect(page.getByText('R$ 0,00 de R$ 300,00')).toBeVisible();
  await expect(page.getByText('Transporte')).toBeVisible();

  // Months in the past have empty predecessors: nothing to copy from.
  await page.goto(`/orcamentos?mes=${monthKeyWithOffset(-2)}`);
  await page.getByRole('button', { name: 'Copiar do mês anterior' }).click();
  await expect(
    page.getByText('Não há orçamentos no mês anterior para copiar.'),
  ).toBeVisible();
});
