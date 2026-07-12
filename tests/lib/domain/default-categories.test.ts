import { describe, expect, it } from 'vitest';

import { defaultCategoriesFor } from '@/lib/domain/default-categories';

const TYPES = ['PERSONAL', 'BUSINESS'] as const;

describe('defaultCategoriesFor', () => {
  it.each(TYPES)('%s has income and expense categories', (type) => {
    const categories = defaultCategoriesFor(type);
    expect(
      categories.filter((c) => c.kind === 'INCOME').length,
    ).toBeGreaterThanOrEqual(3);
    expect(
      categories.filter((c) => c.kind === 'EXPENSE').length,
    ).toBeGreaterThanOrEqual(5);
  });

  it.each(TYPES)('%s has unique top-level names', (type) => {
    const names = defaultCategoriesFor(type).map((c) => c.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it.each(TYPES)('%s has unique child names within each parent', (type) => {
    for (const category of defaultCategoriesFor(type)) {
      const children = category.children ?? [];
      const names = children.map((c) => c.name);
      expect(new Set(names).size).toBe(names.length);
    }
  });

  it.each(TYPES)('%s categories all have icon and color', (type) => {
    for (const category of defaultCategoriesFor(type)) {
      expect(category.icon).toBeTruthy();
      expect(category.color).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it('PERSONAL and BUSINESS sets are different', () => {
    const personal = defaultCategoriesFor('PERSONAL').map((c) => c.name);
    const business = defaultCategoriesFor('BUSINESS').map((c) => c.name);
    expect(business).toContain('Pró-labore');
    expect(personal).not.toContain('Pró-labore');
    expect(personal).toContain('Moradia');
    expect(business).not.toContain('Moradia');
  });

  it('only income categories have no children needing kinds (2-level tree)', () => {
    // Children inherit the parent kind and never nest further.
    for (const type of TYPES) {
      for (const category of defaultCategoriesFor(type)) {
        for (const child of category.children ?? []) {
          expect(Object.keys(child)).toEqual(['name']);
        }
      }
    }
  });
});
