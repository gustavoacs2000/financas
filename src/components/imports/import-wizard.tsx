'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { t } from '@/i18n/pt-BR';
import {
  checkImportEntriesAction,
  importTransactionsAction,
} from '@/lib/actions/imports';
import {
  detectCsvDelimiter,
  mapCsvRows,
  parseCsvRows,
  parseOfx,
  StatementParseError,
  type CsvDateFormat,
  type CsvMapping,
  type DecimalSeparator,
  type StatementEntry,
} from '@/lib/domain/statements';
import { formatCents } from '@/lib/money';

export interface ImportAccountOption {
  id: string;
  name: string;
}

export interface ImportCategoryOption {
  id: string;
  /** Display name; subcategories come as "Pai › Filha". */
  name: string;
}

type Step = 'file' | 'mapping' | 'review';

interface ReviewRow extends StatementEntry {
  selected: boolean;
  duplicate: boolean;
  categoryId: string;
  /** Set when the category came from an auto-categorization rule. */
  suggested: boolean;
}

const DATE_FORMATS: CsvDateFormat[] = ['DD/MM/YYYY', 'YYYY-MM-DD', 'MM/DD/YYYY'];

const DATE_FORMATTER = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });

/** Column names Brazilian banks commonly use, for a first mapping guess. */
const COLUMN_HINTS = {
  date: ['data', 'date', 'dt'],
  description: ['descric', 'histor', 'lancamento', 'memo', 'description'],
  amount: ['valor', 'amount', 'montante'],
};

function guessColumn(header: readonly string[], hints: string[]): number {
  const index = header.findIndex((cell) => {
    const normalized = cell
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    return hints.some((hint) => normalized.includes(hint));
  });
  return index >= 0 ? index : 0;
}

function toDateInput(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function ImportWizard({
  workspaceId,
  accounts,
  categories,
}: {
  workspaceId: string;
  accounts: ImportAccountOption[];
  categories: ImportCategoryOption[];
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>('file');
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // CSV state
  const [csvRows, setCsvRows] = useState<string[][]>([]);
  const [hasHeader, setHasHeader] = useState(true);
  const [mapping, setMapping] = useState<CsvMapping>({
    dateColumn: 0,
    descriptionColumn: 1,
    amountColumn: 2,
    dateFormat: 'DD/MM/YYYY',
    decimalSeparator: ',',
    invertSign: false,
  });

  // Review state
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [skippedRows, setSkippedRows] = useState(0);

  function reset() {
    setStep('file');
    setCsvRows([]);
    setRows([]);
    setSkippedRows(0);
    setError(null);
  }

  /** Asks the server which entries already exist and which rules apply. */
  function goToReview(entries: StatementEntry[], skipped: number) {
    setError(null);
    startTransition(async () => {
      const result = await checkImportEntriesAction(workspaceId, {
        accountId,
        entries: entries.map((entry) => ({
          date: toDateInput(entry.date),
          amountCents: entry.amountCents,
          description: entry.description,
        })),
      });
      if (result.error || !result.rows) {
        setError(result.error ?? t.imports.errors.failed);
        return;
      }
      setRows(
        entries.map((entry, index) => {
          const row = result.rows![index];
          return {
            ...entry,
            duplicate: row.duplicate,
            // Duplicates start unchecked so a re-import is a no-op by default.
            selected: !row.duplicate,
            categoryId: row.suggestedCategoryId ?? '',
            suggested: !!row.suggestedCategoryId,
          };
        }),
      );
      setSkippedRows(skipped);
      setStep('review');
    });
  }

  async function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);

    let text: string;
    try {
      text = await file.text();
    } catch {
      setError(t.imports.errors.unreadable);
      return;
    }

    const name = file.name.toLowerCase();
    const looksLikeOfx = name.endsWith('.ofx') || /<STMTTRN>/i.test(text);

    if (looksLikeOfx) {
      try {
        goToReview(parseOfx(text), 0);
      } catch (parseError) {
        setError(
          parseError instanceof StatementParseError
            ? t.imports.errors.unreadable
            : t.imports.errors.unsupported,
        );
      }
      return;
    }

    if (!name.endsWith('.csv') && !name.endsWith('.txt')) {
      setError(t.imports.errors.unsupported);
      return;
    }

    const parsedRows = parseCsvRows(text, detectCsvDelimiter(text));
    if (parsedRows.length === 0) {
      setError(t.imports.errors.noRows);
      return;
    }
    const header = parsedRows[0];
    setCsvRows(parsedRows);
    setMapping((current) => ({
      ...current,
      dateColumn: guessColumn(header, COLUMN_HINTS.date),
      descriptionColumn: guessColumn(header, COLUMN_HINTS.description),
      amountColumn: guessColumn(header, COLUMN_HINTS.amount),
    }));
    setStep('mapping');
  }

  function applyMapping() {
    const dataRows = hasHeader ? csvRows.slice(1) : csvRows;
    const { entries, errors } = mapCsvRows(dataRows, mapping);
    if (entries.length === 0) {
      setError(t.imports.errors.noRows);
      return;
    }
    goToReview(entries, errors.length);
  }

  function submit() {
    const selected = rows.filter((row) => row.selected);
    if (selected.length === 0) {
      setError(t.imports.errors.noRows);
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await importTransactionsAction(workspaceId, {
        accountId,
        entries: selected.map((row) => ({
          date: toDateInput(row.date),
          amountCents: row.amountCents,
          description: row.description,
          categoryId: row.categoryId || null,
        })),
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      reset();
      router.push('/transacoes');
      router.refresh();
    });
  }

  const header = csvRows[0] ?? [];
  const columnOptions = header.map((cell, index) => ({
    index,
    label: hasHeader ? cell || `${index + 1}` : `${t.imports.review.description} ${index + 1}`,
  }));
  const selectedCount = rows.filter((row) => row.selected).length;

  if (accounts.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {t.imports.errors.accountNotFound}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <ol className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        {(
          [
            ['file', t.imports.steps.file],
            ['mapping', t.imports.steps.mapping],
            ['review', t.imports.steps.review],
          ] as const
        ).map(([id, label]) => (
          <li
            key={id}
            aria-current={step === id ? 'step' : undefined}
            className={step === id ? 'font-medium text-foreground' : undefined}
          >
            {label}
          </li>
        ))}
      </ol>

      {step === 'file' && (
        <div className="flex flex-col gap-4">
          <div className="flex max-w-md flex-col gap-2">
            <Label htmlFor="import-account">{t.imports.chooseAccount}</Label>
            <NativeSelect
              id="import-account"
              value={accountId}
              onChange={(event) => setAccountId(event.target.value)}
            >
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex max-w-md flex-col gap-2">
            <Label htmlFor="import-file">{t.imports.chooseFile}</Label>
            <Input
              id="import-file"
              type="file"
              accept=".ofx,.csv,.txt"
              onChange={onFileChange}
              disabled={isPending}
            />
            <p className="text-xs text-muted-foreground">{t.imports.fileHint}</p>
          </div>
        </div>
      )}

      {step === 'mapping' && (
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-medium">{t.imports.mapping.title}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <MappingSelect
              id="map-date"
              label={t.imports.mapping.date}
              value={mapping.dateColumn}
              options={columnOptions}
              onChange={(value) =>
                setMapping((current) => ({ ...current, dateColumn: value }))
              }
            />
            <MappingSelect
              id="map-description"
              label={t.imports.mapping.description}
              value={mapping.descriptionColumn}
              options={columnOptions}
              onChange={(value) =>
                setMapping((current) => ({
                  ...current,
                  descriptionColumn: value,
                }))
              }
            />
            <MappingSelect
              id="map-amount"
              label={t.imports.mapping.amount}
              value={mapping.amountColumn}
              options={columnOptions}
              onChange={(value) =>
                setMapping((current) => ({ ...current, amountColumn: value }))
              }
            />
            <div className="flex flex-col gap-2">
              <Label htmlFor="map-date-format">
                {t.imports.mapping.dateFormat}
              </Label>
              <NativeSelect
                id="map-date-format"
                value={mapping.dateFormat}
                onChange={(event) =>
                  setMapping((current) => ({
                    ...current,
                    dateFormat: event.target.value as CsvDateFormat,
                  }))
                }
              >
                {DATE_FORMATS.map((format) => (
                  <option key={format} value={format}>
                    {format}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="map-decimal">
                {t.imports.mapping.decimalSeparator}
              </Label>
              <NativeSelect
                id="map-decimal"
                value={mapping.decimalSeparator}
                onChange={(event) =>
                  setMapping((current) => ({
                    ...current,
                    decimalSeparator: event.target.value as DecimalSeparator,
                  }))
                }
              >
                <option value=",">{t.imports.mapping.comma}</option>
                <option value=".">{t.imports.mapping.dot}</option>
              </NativeSelect>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-primary"
                checked={hasHeader}
                onChange={(event) => setHasHeader(event.target.checked)}
              />
              {t.imports.mapping.hasHeader}
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-primary"
                checked={!!mapping.invertSign}
                onChange={(event) =>
                  setMapping((current) => ({
                    ...current,
                    invertSign: event.target.checked,
                  }))
                }
              />
              {t.imports.mapping.invertSign}
            </label>
          </div>

          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-medium">
              {t.imports.mapping.preview}
            </h3>
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-sm">
                <tbody>
                  {csvRows.slice(0, 4).map((row, rowIndex) => (
                    <tr key={rowIndex} className="border-b last:border-0">
                      {row.map((cell, cellIndex) => (
                        <td
                          key={cellIndex}
                          className="whitespace-nowrap px-3 py-1.5 text-muted-foreground"
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="flex gap-2">
            <Button variant="outline" onClick={reset}>
              {t.imports.back}
            </Button>
            <Button onClick={applyMapping} disabled={isPending}>
              {t.imports.next}
            </Button>
          </div>
        </div>
      )}

      {step === 'review' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-medium">{t.imports.review.title}</h2>
              <p className="text-sm text-muted-foreground">
                {t.imports.review.selected(selectedCount)}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setRows((current) =>
                    current.map((row) => ({ ...row, selected: true })),
                  )
                }
              >
                {t.imports.review.selectAll}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setRows((current) =>
                    current.map((row) => ({ ...row, selected: false })),
                  )
                }
              >
                {t.imports.review.selectNone}
              </Button>
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            {t.imports.review.duplicateHint}
          </p>
          {skippedRows > 0 && (
            <p role="status" className="text-xs text-amber-600 dark:text-amber-500">
              {t.imports.review.rowErrors(skippedRows)}
            </p>
          )}

          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th scope="col" className="w-10 px-3 py-2">
                    <span className="sr-only">{t.imports.review.selectAll}</span>
                  </th>
                  <th scope="col" className="px-3 py-2 text-left font-medium">
                    {t.imports.review.date}
                  </th>
                  <th scope="col" className="px-3 py-2 text-left font-medium">
                    {t.imports.review.description}
                  </th>
                  <th scope="col" className="px-3 py-2 text-left font-medium">
                    {t.imports.review.category}
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">
                    {t.imports.review.amount}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={index} className="border-t">
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        className="size-4 accent-primary"
                        checked={row.selected}
                        aria-label={`${row.description} — ${formatCents(row.amountCents)}`}
                        onChange={(event) =>
                          setRows((current) =>
                            current.map((item, itemIndex) =>
                              itemIndex === index
                                ? { ...item, selected: event.target.checked }
                                : item,
                            ),
                          )
                        }
                      />
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">
                      {DATE_FORMATTER.format(row.date)}
                    </td>
                    <td className="px-3 py-2">
                      <span>{row.description}</span>
                      {row.duplicate && (
                        <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                          {t.imports.review.duplicate}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <NativeSelect
                        aria-label={`${t.imports.review.category}: ${row.description}`}
                        value={row.categoryId}
                        onChange={(event) =>
                          setRows((current) =>
                            current.map((item, itemIndex) =>
                              itemIndex === index
                                ? {
                                    ...item,
                                    categoryId: event.target.value,
                                    suggested: false,
                                  }
                                : item,
                            ),
                          )
                        }
                      >
                        <option value="">{t.imports.review.noCategory}</option>
                        {categories.map((category) => (
                          <option key={category.id} value={category.id}>
                            {category.name}
                          </option>
                        ))}
                      </NativeSelect>
                      {row.suggested && (
                        <span className="mt-1 block text-xs text-muted-foreground">
                          {t.rules.suggested}
                        </span>
                      )}
                    </td>
                    <td
                      className={`whitespace-nowrap px-3 py-2 text-right tabular-nums ${
                        row.amountCents < 0 ? 'text-destructive' : 'text-emerald-600 dark:text-emerald-500'
                      }`}
                    >
                      {formatCents(row.amountCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex gap-2">
            <Button variant="outline" onClick={reset} disabled={isPending}>
              {t.imports.cancel}
            </Button>
            <Button onClick={submit} disabled={isPending || selectedCount === 0}>
              {isPending ? t.imports.submitting : t.imports.submit}
            </Button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function MappingSelect({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  options: { index: number; label: string }[];
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <NativeSelect
        id={id}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      >
        {options.map((option) => (
          <option key={option.index} value={option.index}>
            {option.label}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}
