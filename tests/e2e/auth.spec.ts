import { expect, test } from '@playwright/test';

const password = 'senha-segura-123';

function uniqueEmail(): string {
  return `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
}

test('unauthenticated access to a protected route redirects to login', async ({
  page,
}) => {
  await page.goto('/transacoes');
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible();
});

test('login with wrong credentials shows an error', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('E-mail').fill(uniqueEmail());
  await page.getByLabel('Senha').fill('senha-errada-999');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByText('E-mail ou senha incorretos.')).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test('register → create PJ workspace → switch → logout → login', async ({
  page,
}) => {
  const email = uniqueEmail();

  // Register: automatically creates and opens the "Pessoal" workspace.
  await page.goto('/register');
  await page.getByLabel('Nome').fill('Usuária E2E');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(password);
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('heading', { name: 'Pessoal' })).toBeVisible();

  // Create a BUSINESS workspace from the switcher.
  await page.getByRole('button', { name: 'Trocar workspace' }).click();
  await page.getByRole('menuitem', { name: 'Novo workspace' }).click();
  await page.getByLabel('Nome').fill('Empresa E2E');
  await page.getByText('Empresa (PJ)', { exact: true }).click();
  await page.getByRole('button', { name: 'Criar workspace' }).click();

  // The app switches to the new workspace right away.
  await expect(
    page.getByRole('heading', { name: 'Empresa E2E' }),
  ).toBeVisible();

  // Switch back to the personal workspace.
  await page.getByRole('button', { name: 'Trocar workspace' }).click();
  await page.getByRole('menuitem', { name: 'Pessoal' }).click();
  await expect(page.getByRole('heading', { name: 'Pessoal' })).toBeVisible();

  // Logout.
  await page.getByRole('button', { name: 'Usuária E2E' }).click();
  await page.getByRole('menuitem', { name: 'Sair' }).click();
  await expect(page).toHaveURL(/\/login/);

  // Login again.
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL('/');
  await expect(
    page.getByRole('button', { name: 'Trocar workspace' }),
  ).toBeVisible();
});
