import { describe, expect, it } from 'vitest';

import {
  classifyEntries,
  detectCsvDelimiter,
  duplicateKey,
  entryTransactionType,
  mapCsvRows,
  normalizeDescription,
  parseCsvDate,
  parseCsvRows,
  parseOfx,
  parseOfxDate,
  parseStatementAmountCents,
  StatementParseError,
  type CsvMapping,
} from '@/lib/domain/statements';

const OFX_SGML = `OFXHEADER:100
DATA:OFXSGML
<OFX>
<BANKMSGSRSV1><STMTTRNRS><STMTRS>
<BANKTRANLIST>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20260715120000[-3:BRT]
<TRNAMT>-123.45
<FITID>202607150001
<MEMO>SUPERMERCADO XYZ
</STMTTRN>
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>20260716
<TRNAMT>2500.00
<FITID>202607160001
<NAME>SALARIO ACME
</STMTTRN>
</BANKTRANLIST>
</STMTRS></STMTTRNRS></BANKMSGSRSV1>
</OFX>`;

describe('parseStatementAmountCents', () => {
  it('parses dot-decimal amounts', () => {
    expect(parseStatementAmountCents('-123.45')).toBe(-12345);
    expect(parseStatementAmountCents('2500.00')).toBe(250000);
    expect(parseStatementAmountCents('7')).toBe(700);
  });

  it('parses comma-decimal amounts with dot grouping', () => {
    expect(parseStatementAmountCents('1.234,56', ',')).toBe(123456);
    expect(parseStatementAmountCents('-0,05', ',')).toBe(-5);
  });

  it('pads a single decimal place', () => {
    expect(parseStatementAmountCents('12,5', ',')).toBe(1250);
  });

  it('never loses a cent to float rounding', () => {
    // 0.1 + 0.2 style values that break naive float math.
    expect(parseStatementAmountCents('1234567.89')).toBe(123456789);
    expect(parseStatementAmountCents('0.29')).toBe(29);
  });

  it('rejects malformed amounts', () => {
    expect(() => parseStatementAmountCents('abc')).toThrow(StatementParseError);
    expect(() => parseStatementAmountCents('1.2.3', '.')).toThrow(
      StatementParseError,
    );
    expect(() => parseStatementAmountCents('1.234')).toThrow(
      StatementParseError,
    );
    expect(() => parseStatementAmountCents('')).toThrow(StatementParseError);
  });
});

describe('parseOfxDate', () => {
  it('reads the calendar date and ignores time and timezone', () => {
    expect(parseOfxDate('20260715120000[-3:BRT]').toISOString()).toBe(
      '2026-07-15T00:00:00.000Z',
    );
    expect(parseOfxDate('20260716').toISOString()).toBe(
      '2026-07-16T00:00:00.000Z',
    );
  });

  it('rejects impossible dates instead of rolling over', () => {
    expect(() => parseOfxDate('20260231')).toThrow(StatementParseError);
    expect(() => parseOfxDate('2026071')).toThrow(StatementParseError);
  });

  it('accepts a leap day', () => {
    expect(parseOfxDate('20240229').toISOString()).toBe(
      '2024-02-29T00:00:00.000Z',
    );
  });
});

describe('parseCsvDate', () => {
  it('parses each supported format', () => {
    expect(parseCsvDate('15/07/2026', 'DD/MM/YYYY').toISOString()).toBe(
      '2026-07-15T00:00:00.000Z',
    );
    expect(parseCsvDate('2026-07-15', 'YYYY-MM-DD').toISOString()).toBe(
      '2026-07-15T00:00:00.000Z',
    );
    expect(parseCsvDate('07/15/2026', 'MM/DD/YYYY').toISOString()).toBe(
      '2026-07-15T00:00:00.000Z',
    );
  });

  it('does not confuse day and month', () => {
    // 03/04 is 3 April in pt-BR and 4 March in en-US.
    expect(parseCsvDate('03/04/2026', 'DD/MM/YYYY').toISOString()).toBe(
      '2026-04-03T00:00:00.000Z',
    );
    expect(parseCsvDate('03/04/2026', 'MM/DD/YYYY').toISOString()).toBe(
      '2026-03-04T00:00:00.000Z',
    );
  });

  it('expands two-digit years', () => {
    expect(parseCsvDate('15/07/26', 'DD/MM/YYYY').getUTCFullYear()).toBe(2026);
    expect(parseCsvDate('15/07/98', 'DD/MM/YYYY').getUTCFullYear()).toBe(1998);
  });

  it('rejects 31 February', () => {
    expect(() => parseCsvDate('31/02/2026', 'DD/MM/YYYY')).toThrow(
      StatementParseError,
    );
  });
});

describe('parseOfx', () => {
  it('extracts transactions from OFX 1.x SGML with unclosed tags', () => {
    const entries = parseOfx(OFX_SGML);
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({
      amountCents: -12345,
      description: 'SUPERMERCADO XYZ',
      fitId: '202607150001',
    });
    expect(entries[0].date.toISOString()).toBe('2026-07-15T00:00:00.000Z');
  });

  it('falls back to NAME when MEMO is absent', () => {
    expect(parseOfx(OFX_SGML)[1]).toMatchObject({
      amountCents: 250000,
      description: 'SALARIO ACME',
    });
  });

  it('reads OFX 2.x XML with closing tags', () => {
    const xml = `<OFX><BANKTRANLIST>
      <STMTTRN>
        <TRNTYPE>DEBIT</TRNTYPE>
        <DTPOSTED>20260801</DTPOSTED>
        <TRNAMT>-49.90</TRNAMT>
        <MEMO>ASSINATURA STREAMING</MEMO>
      </STMTTRN>
    </BANKTRANLIST></OFX>`;
    expect(parseOfx(xml)).toEqual([
      {
        date: new Date('2026-08-01T00:00:00.000Z'),
        amountCents: -4990,
        description: 'ASSINATURA STREAMING',
        fitId: undefined,
      },
    ]);
  });

  it('accepts comma decimals emitted by some Brazilian banks', () => {
    const sgml = `<STMTTRN><DTPOSTED>20260801<TRNAMT>-1.234,56<MEMO>ALUGUEL</STMTTRN>`;
    expect(parseOfx(sgml)[0].amountCents).toBe(-123456);
  });

  it('throws when the file has no transactions', () => {
    expect(() => parseOfx('<OFX></OFX>')).toThrow(StatementParseError);
  });
});

describe('parseCsvRows', () => {
  it('detects the delimiter from the header', () => {
    expect(detectCsvDelimiter('data;descricao;valor\n')).toBe(';');
    expect(detectCsvDelimiter('date,description,amount\n')).toBe(',');
  });

  it('keeps delimiters and line breaks inside quoted fields', () => {
    const csv = 'data;descricao;valor\n15/07/2026;"MERCADO; FILIAL 2";-123,45\n';
    expect(parseCsvRows(csv, ';')).toEqual([
      ['data', 'descricao', 'valor'],
      ['15/07/2026', 'MERCADO; FILIAL 2', '-123,45'],
    ]);
  });

  it('unescapes doubled quotes and drops blank lines', () => {
    const csv = 'a;b\n1;"diz ""oi"""\n\n\n2;x\n';
    expect(parseCsvRows(csv, ';')).toEqual([
      ['a', 'b'],
      ['1', 'diz "oi"'],
      ['2', 'x'],
    ]);
  });

  it('strips a UTF-8 BOM from the first cell', () => {
    expect(parseCsvRows('\uFEFFdata;valor\n', ';')[0][0]).toBe('data');
  });
});

describe('mapCsvRows', () => {
  const mapping: CsvMapping = {
    dateColumn: 0,
    descriptionColumn: 1,
    amountColumn: 2,
    dateFormat: 'DD/MM/YYYY',
    decimalSeparator: ',',
  };

  it('maps columns into entries', () => {
    const { entries, errors } = mapCsvRows(
      [
        ['15/07/2026', 'MERCADO', '-123,45'],
        ['16/07/2026', 'SALARIO', '2.500,00'],
      ],
      mapping,
    );
    expect(errors).toEqual([]);
    expect(entries).toEqual([
      {
        date: new Date('2026-07-15T00:00:00.000Z'),
        amountCents: -12345,
        description: 'MERCADO',
      },
      {
        date: new Date('2026-07-16T00:00:00.000Z'),
        amountCents: 250000,
        description: 'SALARIO',
      },
    ]);
  });

  it('reports bad rows by index instead of aborting the import', () => {
    const { entries, errors } = mapCsvRows(
      [
        ['15/07/2026', 'OK', '-10,00'],
        ['nao-e-data', 'RUIM', '-10,00'],
        ['17/07/2026', 'OK 2', '-20,00'],
      ],
      mapping,
    );
    expect(entries).toHaveLength(2);
    expect(errors).toHaveLength(1);
    expect(errors[0].row).toBe(2);
  });

  it('inverts the sign for banks that export outflows as positive', () => {
    const { entries } = mapCsvRows([['15/07/2026', 'MERCADO', '123,45']], {
      ...mapping,
      invertSign: true,
    });
    expect(entries[0].amountCents).toBe(-12345);
  });
});

describe('normalizeDescription', () => {
  it('ignores case, accents and punctuation noise', () => {
    expect(normalizeDescription('  Padaria  São   José - 01 ')).toBe(
      'padaria sao jose 01',
    );
    expect(normalizeDescription('MERCADO*XYZ')).toBe(
      normalizeDescription('mercado xyz'),
    );
  });
});

describe('classifyEntries', () => {
  const date = new Date('2026-07-15T00:00:00.000Z');

  it('flags an entry that matches a stored expense', () => {
    const result = classifyEntries(
      [{ date, amountCents: -12345, description: 'Supermercado XYZ' }],
      [
        {
          date,
          amountCents: 12345,
          type: 'EXPENSE',
          description: 'SUPERMERCADO XYZ',
        },
      ],
    );
    expect(result[0].duplicate).toBe(true);
  });

  it('does not flag a same-amount entry on a different date', () => {
    const result = classifyEntries(
      [{ date, amountCents: -12345, description: 'Supermercado XYZ' }],
      [
        {
          date: new Date('2026-07-16T00:00:00.000Z'),
          amountCents: 12345,
          type: 'EXPENSE',
          description: 'SUPERMERCADO XYZ',
        },
      ],
    );
    expect(result[0].duplicate).toBe(false);
  });

  it('matches income by sign, not just magnitude', () => {
    const result = classifyEntries(
      [{ date, amountCents: 250000, description: 'Salario' }],
      [
        {
          date,
          amountCents: 250000,
          type: 'EXPENSE',
          description: 'Salario',
        },
      ],
    );
    expect(result[0].duplicate).toBe(false);
  });

  it('only consumes each stored transaction once', () => {
    // Two identical coffees in the file, one already stored: the second is real.
    const entry = { date, amountCents: -2000, description: 'CAFE' };
    const result = classifyEntries(
      [entry, entry],
      [{ date, amountCents: 2000, type: 'EXPENSE', description: 'CAFE' }],
    );
    expect(result.map((item) => item.duplicate)).toEqual([true, false]);
  });

  it('treats signed transfer legs by their balance effect', () => {
    const result = classifyEntries(
      [{ date, amountCents: -50000, description: 'Transferencia' }],
      [
        {
          date,
          amountCents: -50000,
          type: 'TRANSFER',
          description: 'Transferencia',
        },
      ],
    );
    expect(result[0].duplicate).toBe(true);
  });
});

describe('duplicateKey', () => {
  it('is stable across description formatting differences', () => {
    const date = new Date('2026-07-15T00:00:00.000Z');
    expect(
      duplicateKey({ date, amountCents: -100, description: 'Café  Bar' }),
    ).toBe(duplicateKey({ date, amountCents: -100, description: 'CAFE BAR' }));
  });
});

describe('entryTransactionType', () => {
  it('converts statement signs to the storage convention', () => {
    expect(entryTransactionType({ amountCents: -12345 })).toEqual({
      type: 'EXPENSE',
      amountCents: 12345,
    });
    expect(entryTransactionType({ amountCents: 250000 })).toEqual({
      type: 'INCOME',
      amountCents: 250000,
    });
  });
});
