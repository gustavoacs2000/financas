/**
 * Money utilities. All monetary values in the app are integer cents (BRL).
 * Formatting/parsing to "R$ 1.234,56" happens ONLY at the UI edge, here.
 */

const BRL_FORMATTER = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

// Digits with optional dot-grouped thousands, optional comma + 1-2 decimals.
const PT_BR_AMOUNT = /^(\d{1,3}(?:\.\d{3})*|\d+)(?:,(\d{1,2}))?$/;

// NBSP and narrow NBSP, as emitted by Intl between "R$" and the number.
const UNICODE_SPACES = /[\u00A0\u202F]/g;

/** Formats integer cents as "R$ 1.234,56". Throws if `cents` is not a safe integer. */
export function formatCents(cents: number): string {
  if (!Number.isSafeInteger(cents)) {
    throw new RangeError(`formatCents expects a safe integer, got: ${cents}`);
  }
  // Normalize NBSP/narrow NBSP so output is stable across ICU versions.
  return BRL_FORMATTER.format(cents / 100).replace(UNICODE_SPACES, ' ');
}

const PLAIN_FORMATTER = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formats cents without the currency symbol ("1.234,56") — for form inputs. */
export function formatCentsPlain(cents: number): string {
  if (!Number.isSafeInteger(cents)) {
    throw new RangeError(
      `formatCentsPlain expects a safe integer, got: ${cents}`,
    );
  }
  return PLAIN_FORMATTER.format(cents / 100).replace(UNICODE_SPACES, ' ');
}

/**
 * Parses pt-BR money input ("R$ 1.234,56", "1234,56", "-12,5", "1234") into
 * integer cents. Throws on anything that is not a valid pt-BR amount.
 */
export function parseCents(input: string): number {
  // Strip spaces, then a leading "R$" (the sign may come before or after it).
  const normalized = input
    .replace(UNICODE_SPACES, '')
    .replace(/\s/g, '')
    .replace(/^(-?)R\$/i, '$1');

  const negative = normalized.startsWith('-');
  const unsigned = negative ? normalized.slice(1) : normalized;

  const match = PT_BR_AMOUNT.exec(unsigned);
  if (!match) {
    throw new Error(`Invalid pt-BR money amount: ${JSON.stringify(input)}`);
  }

  const reais = Number(match[1].replaceAll('.', ''));
  const centsPart = Number((match[2] ?? '').padEnd(2, '0'));
  const cents = reais * 100 + centsPart;

  if (!Number.isSafeInteger(cents)) {
    throw new RangeError(
      `Amount out of safe integer range: ${JSON.stringify(input)}`,
    );
  }
  return negative ? -cents : cents;
}
