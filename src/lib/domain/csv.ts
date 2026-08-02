/**
 * CSV serialization for data export. RFC4180 quoting, with the separator kept
 * configurable because pt-BR spreadsheets open ';' files without an import
 * wizard while ',' is the interchange default.
 */

/** Quotes a cell only when it would otherwise break the row. */
function escapeCell(value: string, delimiter: string): string {
  const needsQuotes =
    value.includes(delimiter) ||
    value.includes('"') ||
    value.includes('\n') ||
    value.includes('\r');
  return needsQuotes ? `"${value.replaceAll('"', '""')}"` : value;
}

export function toCsv(
  rows: readonly (readonly string[])[],
  delimiter = ';',
): string {
  return rows
    .map((row) => row.map((cell) => escapeCell(cell, delimiter)).join(delimiter))
    .join('\r\n');
}

/** Calendar date as "YYYY-MM-DD" — the format spreadsheets sort correctly. */
export function csvDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Cents as a plain decimal string ("-1234.56"). Kept dot-separated and
 * unformatted so the value survives a round trip through any tool.
 */
export function csvAmount(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const absolute = Math.abs(cents);
  return `${sign}${Math.floor(absolute / 100)}.${String(absolute % 100).padStart(2, '0')}`;
}
