import { describe, expect, it } from 'vitest';

import {
  applyCategoryRules,
  categorizeDescription,
  matchCategoryRule,
  type CategoryRule,
} from '@/lib/domain/import-rules';

const rules: CategoryRule[] = [
  { pattern: 'UBER', categoryId: 'transporte' },
  { pattern: 'UBER EATS', categoryId: 'alimentacao' },
  { pattern: 'padaria', categoryId: 'alimentacao' },
];

describe('matchCategoryRule', () => {
  it('matches a pattern anywhere in the description', () => {
    expect(categorizeDescription('PAGAMENTO UBER *TRIP', rules)).toBe(
      'transporte',
    );
  });

  it('ignores case and accents on both sides', () => {
    expect(categorizeDescription('PADARIA SÃO JOSÉ', rules)).toBe('alimentacao');
    expect(
      categorizeDescription('compra na padária', [
        { pattern: 'PADARIA', categoryId: 'alimentacao' },
      ]),
    ).toBe('alimentacao');
  });

  it('prefers the most specific pattern regardless of rule order', () => {
    expect(categorizeDescription('UBER EATS DELIVERY', rules)).toBe(
      'alimentacao',
    );
    expect(
      categorizeDescription('UBER EATS DELIVERY', [...rules].reverse()),
    ).toBe('alimentacao');
  });

  it('reports how specific the winning match was', () => {
    expect(matchCategoryRule('UBER EATS', rules)).toMatchObject({
      categoryId: 'alimentacao',
      weight: 'uber eats'.length,
    });
  });

  it('breaks ties on pattern text so results are deterministic', () => {
    const tied: CategoryRule[] = [
      { pattern: 'zzzz', categoryId: 'b' },
      { pattern: 'aaaa', categoryId: 'a' },
    ];
    expect(categorizeDescription('aaaa zzzz', tied)).toBe('a');
    expect(categorizeDescription('aaaa zzzz', [...tied].reverse())).toBe('a');
  });

  it('returns null when nothing matches', () => {
    expect(categorizeDescription('SAQUE CAIXA 24H', rules)).toBeNull();
  });

  it('ignores blank patterns and blank descriptions', () => {
    expect(categorizeDescription('QUALQUER COISA', [
      { pattern: '   ', categoryId: 'x' },
    ])).toBeNull();
    expect(categorizeDescription('', rules)).toBeNull();
  });

  it('does not match across punctuation-collapsed word boundaries wrongly', () => {
    // "MERCADO*XYZ" normalizes to "mercado xyz", so "MERCADO XYZ" matches.
    expect(
      categorizeDescription('MERCADO*XYZ', [
        { pattern: 'MERCADO XYZ', categoryId: 'mercado' },
      ]),
    ).toBe('mercado');
  });
});

describe('applyCategoryRules', () => {
  it('fills in categories only where none was chosen', () => {
    const result = applyCategoryRules(
      [
        { description: 'UBER TRIP', categoryId: null },
        { description: 'UBER TRIP', categoryId: 'escolhido' },
        { description: 'SAQUE', categoryId: null },
      ],
      rules,
    );
    expect(result.map((entry) => entry.categoryId)).toEqual([
      'transporte',
      'escolhido',
      null,
    ]);
  });

  it('does not mutate the input entries', () => {
    const entries = [{ description: 'UBER', categoryId: null }];
    applyCategoryRules(entries, rules);
    expect(entries[0].categoryId).toBeNull();
  });
});
