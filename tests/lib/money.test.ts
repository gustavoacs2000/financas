import { describe, expect, it } from 'vitest';

import { formatCents, formatCentsPlain, parseCents } from '@/lib/money';

describe('formatCentsPlain', () => {
  it('formats without currency symbol', () => {
    expect(formatCentsPlain(123456)).toBe('1.234,56');
    expect(formatCentsPlain(0)).toBe('0,00');
    expect(formatCentsPlain(-950)).toBe('-9,50');
  });

  it('rejects non-integer cents', () => {
    expect(() => formatCentsPlain(10.5)).toThrow(RangeError);
  });

  it('round-trips through parseCents', () => {
    for (const cents of [0, 1, 99, 100, 123456, -123456, 100000000]) {
      expect(parseCents(formatCentsPlain(cents))).toBe(cents);
    }
  });
});

describe('formatCents', () => {
  it('formats zero', () => {
    expect(formatCents(0)).toBe('R$ 0,00');
  });

  it('formats a single cent', () => {
    expect(formatCents(1)).toBe('R$ 0,01');
  });

  it('formats values under one real', () => {
    expect(formatCents(99)).toBe('R$ 0,99');
  });

  it('formats whole reais', () => {
    expect(formatCents(100)).toBe('R$ 1,00');
  });

  it('formats with dot as thousands separator', () => {
    expect(formatCents(123456)).toBe('R$ 1.234,56');
  });

  it('formats millions with grouped separators', () => {
    expect(formatCents(123456789)).toBe('R$ 1.234.567,89');
  });

  it('formats negative values', () => {
    expect(formatCents(-123456)).toBe('-R$ 1.234,56');
  });

  it('rejects non-integer cents', () => {
    expect(() => formatCents(10.5)).toThrow(RangeError);
  });

  it('rejects NaN and infinities', () => {
    expect(() => formatCents(Number.NaN)).toThrow(RangeError);
    expect(() => formatCents(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});

describe('parseCents', () => {
  it('parses fully formatted output back to cents', () => {
    expect(parseCents('R$ 1.234,56')).toBe(123456);
  });

  it('parses without currency symbol', () => {
    expect(parseCents('1.234,56')).toBe(123456);
  });

  it('parses without thousands separator', () => {
    expect(parseCents('1234,56')).toBe(123456);
  });

  it('parses whole reais without decimals', () => {
    expect(parseCents('1234')).toBe(123400);
  });

  it('parses a single decimal digit as tens of cents', () => {
    expect(parseCents('12,5')).toBe(1250);
  });

  it('parses zero', () => {
    expect(parseCents('0')).toBe(0);
    expect(parseCents('R$ 0,00')).toBe(0);
  });

  it('parses negative amounts', () => {
    expect(parseCents('-R$ 1.234,56')).toBe(-123456);
    expect(parseCents('-12,50')).toBe(-1250);
  });

  it('parses input with non-breaking spaces', () => {
    expect(parseCents('R$\u00A01.234,56')).toBe(123456);
    expect(parseCents('R$\u202F1.234,56')).toBe(123456);
  });

  it('round-trips with formatCents', () => {
    for (const cents of [0, 1, 99, 100, 1250, 123456, 123456789, -123456]) {
      expect(parseCents(formatCents(cents))).toBe(cents);
    }
  });

  it('rejects empty and non-numeric input', () => {
    expect(() => parseCents('')).toThrow();
    expect(() => parseCents('abc')).toThrow();
    expect(() => parseCents('R$')).toThrow();
  });

  it('rejects en-US formatted amounts', () => {
    expect(() => parseCents('1,234.56')).toThrow();
  });

  it('rejects more than two decimal digits', () => {
    expect(() => parseCents('12,345')).toThrow();
  });

  it('rejects malformed thousands grouping', () => {
    expect(() => parseCents('1.23,45')).toThrow();
    expect(() => parseCents('12.34.56')).toThrow();
  });
});
