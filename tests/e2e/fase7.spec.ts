import { expect, test, type Page } from '@playwright/test';

const password = 'senha-segura-123';

function uniqueEmail(): string {
  return `e2e-f7-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
}

/** A date inside the current month, so the default list filter shows it. */
function thisMonth(day: number): string {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), day).toLocaleDateString(
    'en-CA',
  );
}

async function registerFreshUser(page: Page): Promise<void> {
  await page.goto('/register');
  await page.getByLabel('Nome').fill('Usuária Fase 7');
  await page.getByLabel('E-mail').fill(uniqueEmail());
  await page.getByLabel('Senha').fill(password);
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page).toHaveURL('/');
}

async function createAccount(page: Page): Promise<void> {
  await page.goto('/contas');
  await page.getByRole('button', { name: 'Nova conta' }).click();
  await page.getByLabel('Nome').fill('Banco Importação');
  await page.getByLabel('Saldo inicial').fill('1.000,00');
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(
    page.getByRole('listitem').getByText('Banco Importação'),
  ).toBeVisible();
}

/** Uploads statement text as a file without touching the filesystem. */
async function uploadStatement(
  page: Page,
  name: string,
  content: string,
): Promise<void> {
  await page.getByLabel('Escolha um arquivo .ofx ou .csv').setInputFiles({
    name,
    mimeType: 'text/plain',
    buffer: Buffer.from(content, 'utf8'),
  });
}

function ofxFor(day: number): string {
  const date = thisMonth(day).replaceAll('-', '');
  return `OFXHEADER:100
<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>${date}120000[-3:BRT]
<TRNAMT>-45.90
<FITID>E2E0001
<MEMO>UBER TRIP E2E
</STMTTRN>
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>${date}
<TRNAMT>1200.00
<FITID>E2E0002
<MEMO>PAGAMENTO CLIENTE E2E
</STMTTRN>
</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`;
}

test('imports an OFX statement and flags a re-import as duplicate', async ({
  page,
}) => {
  await registerFreshUser(page);
  await createAccount(page);

  await page.goto('/configuracoes/importar');
  await uploadStatement(page, 'extrato.ofx', ofxFor(5));

  // Both lines are new, so both arrive selected.
  await expect(page.getByText('2 lançamentos serão importados')).toBeVisible();
  await expect(page.getByText('UBER TRIP E2E')).toBeVisible();
  await page.getByRole('button', { name: 'Importar selecionados' }).click();

  await expect(page).toHaveURL(/\/transacoes/);
  await expect(page.getByText('UBER TRIP E2E')).toBeVisible();
  await expect(page.getByText('PAGAMENTO CLIENTE E2E')).toBeVisible();

  // The expense left the account and the income came in: 1000 - 45,90 + 1200.
  await page.goto('/contas');
  await expect(page.getByText('R$ 2.154,10').first()).toBeVisible();

  // Same file again: every row is a known duplicate and starts unchecked.
  await page.goto('/configuracoes/importar');
  await uploadStatement(page, 'extrato.ofx', ofxFor(5));
  await expect(page.getByText('0 lançamentos serão importados')).toBeVisible();
  await expect(page.getByText('Já existe').first()).toBeVisible();
});

test('an import rule pre-selects the category', async ({ page }) => {
  await registerFreshUser(page);
  await createAccount(page);

  await page.goto('/configuracoes/regras');
  await page.getByRole('button', { name: 'Nova regra' }).click();
  await page.getByLabel('Se a descrição contém').fill('UBER');
  await page
    .getByLabel('Usar a categoria')
    .selectOption({ label: 'Transporte › App de transporte' });
  await page.getByRole('button', { name: 'Salvar regra' }).click();
  await expect(page.getByText('UBER', { exact: true })).toBeVisible();

  await page.goto('/configuracoes/importar');
  await uploadStatement(page, 'extrato.ofx', ofxFor(6));

  // The UBER line picks up the rule; the other line stays uncategorized.
  await expect(page.getByText('Sugerido pela regra')).toBeVisible();
  const uberRow = page.locator('tr', { hasText: 'UBER TRIP E2E' });
  await expect(
    uberRow.getByLabel(/Categoria: UBER TRIP E2E/),
  ).toHaveValue(/.+/);
});

test('CSV import maps columns and skips unreadable rows', async ({ page }) => {
  await registerFreshUser(page);
  await createAccount(page);

  const csv = [
    'data;descricao;valor',
    `${thisMonth(7).split('-').reverse().join('/')};MERCADO CSV E2E;-89,90`,
    'data-invalida;LINHA RUIM;-10,00',
    `${thisMonth(8).split('-').reverse().join('/')};SALARIO CSV E2E;2.500,00`,
  ].join('\n');

  await page.goto('/configuracoes/importar');
  await uploadStatement(page, 'extrato.csv', csv);

  // Column mapping step appears for CSV.
  await expect(page.getByText('Diga o que é cada coluna')).toBeVisible();
  await page.getByRole('button', { name: 'Continuar' }).click();

  await expect(
    page.getByText('1 linhas não puderam ser lidas e foram ignoradas'),
  ).toBeVisible();
  await expect(page.getByText('2 lançamentos serão importados')).toBeVisible();
  await page.getByRole('button', { name: 'Importar selecionados' }).click();

  await expect(page.getByText('MERCADO CSV E2E')).toBeVisible();
  await expect(page.getByText('SALARIO CSV E2E')).toBeVisible();
});

test('exports data and requires confirmation to delete the account', async ({
  page,
}) => {
  await registerFreshUser(page);
  await createAccount(page);

  await page.goto('/configuracoes');

  // The JSON export downloads and carries the workspace.
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Baixar JSON completo' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^grana-\d{4}-\d{2}-\d{2}\.json$/);

  // Deletion refuses a wrong confirmation word.
  await page.getByRole('button', { name: 'Excluir minha conta' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Sua senha').fill(password);
  await dialog.getByLabel(/Para confirmar/).fill('APAGAR');
  await dialog
    .getByRole('button', { name: 'Excluir permanentemente' })
    .click();
  await expect(page.getByText('Texto de confirmação incorreto.')).toBeVisible();

  // With the right word it goes through and the session ends.
  await dialog.getByLabel(/Para confirmar/).fill('EXCLUIR');
  await dialog
    .getByRole('button', { name: 'Excluir permanentemente' })
    .click();
  await expect(page).toHaveURL(/\/login/);
});
