import { inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

import { csvAmount, csvDate, toCsv } from '@/lib/domain/csv';
import { createZip, crc32 } from '@/lib/zip';

describe('toCsv', () => {
  it('joins rows with CRLF and the chosen delimiter', () => {
    expect(
      toCsv([
        ['data', 'valor'],
        ['2026-07-15', '-123.45'],
      ]),
    ).toBe('data;valor\r\n2026-07-15;-123.45');
  });

  it('quotes only cells that need it', () => {
    expect(toCsv([['simples', 'com;delimitador', 'com "aspas"']])).toBe(
      'simples;"com;delimitador";"com ""aspas"""',
    );
  });

  it('quotes cells containing line breaks', () => {
    expect(toCsv([['linha1\nlinha2']])).toBe('"linha1\nlinha2"');
  });

  it('round-trips a comma delimiter without quoting semicolons', () => {
    expect(toCsv([['a;b', 'c']], ',')).toBe('a;b,c');
  });
});

describe('csvAmount', () => {
  it('renders cents as a plain decimal', () => {
    expect(csvAmount(123456)).toBe('1234.56');
    expect(csvAmount(-12345)).toBe('-123.45');
    expect(csvAmount(5)).toBe('0.05');
    expect(csvAmount(0)).toBe('0.00');
  });

  it('keeps trailing zeros so the column stays aligned', () => {
    expect(csvAmount(250000)).toBe('2500.00');
    expect(csvAmount(-100)).toBe('-1.00');
  });
});

describe('csvDate', () => {
  it('formats a stored date as YYYY-MM-DD', () => {
    expect(csvDate(new Date('2026-07-15T00:00:00.000Z'))).toBe('2026-07-15');
  });
});

describe('createZip', () => {
  const files = [
    { name: 'transacoes.csv', content: 'data;valor\r\n2026-07-15;-123.45' },
    { name: 'contas.csv', content: 'nome\r\nConta Corrente' },
  ];

  it('produces an archive with the ZIP magic number', () => {
    const zip = createZip(files);
    expect(zip.readUInt32LE(0)).toBe(0x04034b50);
  });

  it('records every file in the central directory', () => {
    const zip = createZip(files);
    const endOffset = zip.length - 22;
    expect(zip.readUInt32LE(endOffset)).toBe(0x06054b50);
    expect(zip.readUInt16LE(endOffset + 10)).toBe(files.length);
  });

  it('stores content that inflates back to the original bytes', () => {
    const zip = createZip([files[0]]);
    const nameLength = zip.readUInt16LE(26);
    const compressedLength = zip.readUInt32LE(18);
    const start = 30 + nameLength;
    const compressed = zip.subarray(start, start + compressedLength);
    expect(inflateRawSync(compressed).toString('utf8')).toBe(files[0].content);
  });

  it('writes a checksum matching the uncompressed content', () => {
    const zip = createZip([files[0]]);
    expect(zip.readUInt32LE(14)).toBe(
      crc32(Buffer.from(files[0].content, 'utf8')),
    );
  });

  it('handles an empty file list', () => {
    const zip = createZip([]);
    expect(zip.length).toBe(22);
    expect(zip.readUInt16LE(10)).toBe(0);
  });
});

describe('crc32', () => {
  it('matches the known CRC-32 of a reference string', () => {
    // "123456789" has a well-known CRC-32 of 0xCBF43926.
    expect(crc32(Buffer.from('123456789'))).toBe(0xcbf43926);
  });

  it('is zero for empty input', () => {
    expect(crc32(Buffer.alloc(0))).toBe(0);
  });
});
