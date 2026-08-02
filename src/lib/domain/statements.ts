/**
 * Bank statement parsing (OFX + CSV) and duplicate detection. Pure functions:
 * callers hand in file text, get back calendar-dated entries in integer cents.
 *
 * Sign convention for a parsed entry mirrors a bank statement, NOT the storage
 * convention: negative is money leaving the account, positive is money coming
 * in. `entryTransactionType` converts to the app's positive-amount + type pair.
 */

import { balanceDelta, type BalanceInput } from './balances';

export interface StatementEntry {
  /** Calendar date at UTC midnight (storage convention). */
  date: Date;
  /** Signed: negative leaves the account, positive enters it. */
  amountCents: number;
  description: string;
  /** OFX transaction id, when the file provides one. */
  fitId?: string;
}

export type DecimalSeparator = ',' | '.';

export type CsvDateFormat = 'DD/MM/YYYY' | 'YYYY-MM-DD' | 'MM/DD/YYYY';

export class StatementParseError extends Error {}

// ---------- amounts ----------

const SIGNED_DIGITS = /^-?\d+$/;

/**
 * Parses a statement amount into integer cents without ever going through a
 * float. `decimalSeparator` says which character splits reais from centavos;
 * the other separator is treated as thousands grouping and dropped.
 */
export function parseStatementAmountCents(
  raw: string,
  decimalSeparator: DecimalSeparator = '.',
): number {
  const cleaned = raw.replace(/\s/g, '').replace(/^\+/, '');
  if (!cleaned) throw new StatementParseError(`Empty amount: ${raw}`);

  const grouping = decimalSeparator === ',' ? '.' : ',';
  const withoutGrouping = cleaned.split(grouping).join('');
  const parts = withoutGrouping.split(decimalSeparator);
  if (parts.length > 2) {
    throw new StatementParseError(`Invalid amount: ${raw}`);
  }

  const [whole, fraction = ''] = parts;
  if (!SIGNED_DIGITS.test(whole) || (fraction && !/^\d+$/.test(fraction))) {
    throw new StatementParseError(`Invalid amount: ${raw}`);
  }
  if (fraction.length > 2) {
    throw new StatementParseError(`Too many decimal places: ${raw}`);
  }

  const negative = whole.startsWith('-');
  const reais = Number(negative ? whole.slice(1) : whole);
  const centavos = Number(fraction.padEnd(2, '0') || '0');
  const cents = reais * 100 + centavos;
  if (!Number.isSafeInteger(cents)) {
    throw new StatementParseError(`Amount out of range: ${raw}`);
  }
  return negative ? -cents : cents;
}

/**
 * OFX declares amounts with a decimal point, but Brazilian exporters sometimes
 * emit a comma. Pick the separator from the value itself.
 */
function parseOfxAmountCents(raw: string): number {
  const hasComma = raw.includes(',');
  const hasDot = raw.includes('.');
  if (hasComma && hasDot) {
    // Whichever comes last is the decimal separator.
    return parseStatementAmountCents(
      raw,
      raw.lastIndexOf(',') > raw.lastIndexOf('.') ? ',' : '.',
    );
  }
  return parseStatementAmountCents(raw, hasComma ? ',' : '.');
}

// ---------- dates ----------

function utcMidnight(year: number, month: number, day: number): Date {
  const date = new Date(Date.UTC(year, month - 1, day));
  // Reject dates that rolled over (e.g. 31/02) rather than accepting a shift.
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new StatementParseError(`Invalid date: ${year}-${month}-${day}`);
  }
  return date;
}

/**
 * OFX dates are YYYYMMDD optionally followed by time and a timezone offset
 * (`20260715120000[-3:BRT]`). Only the calendar date is meaningful here.
 */
export function parseOfxDate(raw: string): Date {
  const digits = raw.trim().slice(0, 8);
  if (!/^\d{8}$/.test(digits)) {
    throw new StatementParseError(`Invalid OFX date: ${raw}`);
  }
  return utcMidnight(
    Number(digits.slice(0, 4)),
    Number(digits.slice(4, 6)),
    Number(digits.slice(6, 8)),
  );
}

/** Parses a CSV date cell using an explicitly chosen format. */
export function parseCsvDate(raw: string, format: CsvDateFormat): Date {
  const value = raw.trim();
  if (format === 'YYYY-MM-DD') {
    const match = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(value);
    if (!match) throw new StatementParseError(`Invalid date: ${raw}`);
    return utcMidnight(Number(match[1]), Number(match[2]), Number(match[3]));
  }

  const match = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/.exec(value);
  if (!match) throw new StatementParseError(`Invalid date: ${raw}`);
  const [day, month] =
    format === 'DD/MM/YYYY'
      ? [Number(match[1]), Number(match[2])]
      : [Number(match[2]), Number(match[1])];
  const rawYear = Number(match[3]);
  // Two-digit years: 70-99 land in the 1900s, everything else in the 2000s.
  const year =
    match[3].length === 2 ? (rawYear >= 70 ? 1900 : 2000) + rawYear : rawYear;
  return utcMidnight(year, month, day);
}

// ---------- OFX ----------

const STMTTRN_BLOCK = /<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi;

/** Reads an SGML/XML OFX tag value: text up to the next tag or line break. */
function ofxTag(block: string, tag: string): string | null {
  const match = new RegExp(`<${tag}>([^<\\r\\n]*)`, 'i').exec(block);
  const value = match?.[1].trim();
  return value ? value : null;
}

/**
 * Extracts statement transactions from OFX 1.x (SGML, unclosed tags) and
 * OFX 2.x (XML). Entries keep file order.
 */
export function parseOfx(content: string): StatementEntry[] {
  const entries: StatementEntry[] = [];
  for (const match of content.matchAll(STMTTRN_BLOCK)) {
    const block = match[1];
    const posted = ofxTag(block, 'DTPOSTED');
    const amount = ofxTag(block, 'TRNAMT');
    if (!posted || !amount) {
      throw new StatementParseError('OFX transaction missing date or amount');
    }
    // MEMO is the human label; NAME is the counterparty. Prefer whichever exists.
    const description = ofxTag(block, 'MEMO') ?? ofxTag(block, 'NAME') ?? '';
    const fitId = ofxTag(block, 'FITID') ?? undefined;
    entries.push({
      date: parseOfxDate(posted),
      amountCents: parseOfxAmountCents(amount),
      description,
      fitId,
    });
  }
  if (entries.length === 0) {
    throw new StatementParseError('No OFX transactions found');
  }
  return entries;
}

// ---------- CSV ----------

const CSV_DELIMITERS = [';', ',', '\t'] as const;

/**
 * Picks the delimiter that splits the header into the most columns, counting
 * only occurrences outside quotes. Brazilian exports usually use ';'.
 */
export function detectCsvDelimiter(content: string): string {
  const header = content.split(/\r?\n/, 1)[0] ?? '';
  let best: string = CSV_DELIMITERS[0];
  let bestCount = 0;
  for (const delimiter of CSV_DELIMITERS) {
    let count = 0;
    let inQuotes = false;
    for (let index = 0; index < header.length; index += 1) {
      const char = header[index];
      if (char === '"') inQuotes = !inQuotes;
      else if (char === delimiter && !inQuotes) count += 1;
    }
    if (count > bestCount) {
      best = delimiter;
      bestCount = count;
    }
  }
  return best;
}

/**
 * RFC4180-style CSV reader: handles quoted fields containing delimiters and
 * line breaks, and `""` as an escaped quote. Blank lines are dropped.
 */
export function parseCsvRows(content: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  // Strip a UTF-8 BOM so the first header cell matches cleanly.
  const text = content.replace(/^\uFEFF/, '');

  const endField = () => {
    row.push(field.trim());
    field = '';
  };
  const endRow = () => {
    endField();
    if (row.some((cell) => cell !== '')) rows.push(row);
    row = [];
  };

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else inQuotes = false;
      } else field += char;
      continue;
    }
    if (char === '"') inQuotes = true;
    else if (char === delimiter) endField();
    else if (char === '\n') endRow();
    else if (char !== '\r') field += char;
  }
  if (field !== '' || row.length > 0) endRow();
  return rows;
}

export interface CsvMapping {
  dateColumn: number;
  descriptionColumn: number;
  /** Single signed amount column. */
  amountColumn: number;
  dateFormat: CsvDateFormat;
  decimalSeparator: DecimalSeparator;
  /** Flip the sign when a bank exports outflows as positive numbers. */
  invertSign?: boolean;
}

export interface CsvRowError {
  /** 1-based index within the supplied data rows. */
  row: number;
  message: string;
}

export interface CsvParseResult {
  entries: StatementEntry[];
  errors: CsvRowError[];
}

/**
 * Applies a column mapping to already-split rows (header excluded). Rows that
 * fail to parse are reported instead of aborting the whole import.
 */
export function mapCsvRows(
  rows: readonly string[][],
  mapping: CsvMapping,
): CsvParseResult {
  const entries: StatementEntry[] = [];
  const errors: CsvRowError[] = [];

  rows.forEach((row, index) => {
    const rawDate = row[mapping.dateColumn] ?? '';
    const rawAmount = row[mapping.amountColumn] ?? '';
    const description = (row[mapping.descriptionColumn] ?? '').trim();
    try {
      const amountCents = parseStatementAmountCents(
        rawAmount,
        mapping.decimalSeparator,
      );
      entries.push({
        date: parseCsvDate(rawDate, mapping.dateFormat),
        amountCents: mapping.invertSign ? -amountCents : amountCents,
        description,
      });
    } catch (error) {
      errors.push({
        row: index + 1,
        message:
          error instanceof StatementParseError
            ? error.message
            : 'Linha inválida',
      });
    }
  });

  return { entries, errors };
}

// ---------- duplicate detection ----------

/** Normalizes a description for comparison: no accents, case or extra spaces. */
export function normalizeDescription(description: string): string {
  return description
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Comparison key for duplicate detection: date + signed amount + description. */
export function duplicateKey(entry: {
  date: Date;
  amountCents: number;
  description: string;
}): string {
  return [
    entry.date.toISOString().slice(0, 10),
    entry.amountCents,
    normalizeDescription(entry.description),
  ].join('|');
}

export interface ExistingTransaction extends BalanceInput {
  date: Date;
  description: string;
}

/** Converts a stored transaction to the signed statement convention. */
export function toStatementShape(transaction: ExistingTransaction): {
  date: Date;
  amountCents: number;
  description: string;
} {
  return {
    date: transaction.date,
    amountCents: balanceDelta(transaction),
    description: transaction.description,
  };
}

export interface ClassifiedEntry extends StatementEntry {
  duplicate: boolean;
}

/**
 * Flags entries that already exist. Multiset-aware: a statement listing the
 * same R$ 20 coffee twice against a single stored transaction marks only the
 * first as a duplicate, so the genuine second charge still imports.
 */
export function classifyEntries(
  entries: readonly StatementEntry[],
  existing: readonly ExistingTransaction[],
): ClassifiedEntry[] {
  const remaining = new Map<string, number>();
  for (const transaction of existing) {
    const key = duplicateKey(toStatementShape(transaction));
    remaining.set(key, (remaining.get(key) ?? 0) + 1);
  }

  return entries.map((entry) => {
    const key = duplicateKey(entry);
    const available = remaining.get(key) ?? 0;
    if (available > 0) {
      remaining.set(key, available - 1);
      return { ...entry, duplicate: true };
    }
    return { ...entry, duplicate: false };
  });
}

/** Statement sign convention to the app's positive-amount + type pair. */
export function entryTransactionType(entry: {
  amountCents: number;
}): { type: 'INCOME' | 'EXPENSE'; amountCents: number } {
  return entry.amountCents < 0
    ? { type: 'EXPENSE', amountCents: -entry.amountCents }
    : { type: 'INCOME', amountCents: entry.amountCents };
}
