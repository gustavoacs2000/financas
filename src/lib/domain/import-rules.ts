/**
 * Text-based auto-categorization. A rule maps a pattern ("UBER") to a
 * category; the pattern matches when it appears anywhere in the transaction
 * description, ignoring case, accents and punctuation.
 */

import { normalizeDescription } from './statements';

export interface CategoryRule {
  pattern: string;
  categoryId: string;
}

export interface MatchedRule extends CategoryRule {
  /** Length of the normalized pattern — how specific the match was. */
  weight: number;
}

/**
 * Finds the rule that best describes a transaction. The most specific match
 * wins (longest pattern), so "UBER EATS" beats a broader "UBER"; ties break on
 * the pattern text so the result never depends on rule ordering. Returns null
 * when nothing matches or the pattern is blank.
 */
export function matchCategoryRule(
  description: string,
  rules: readonly CategoryRule[],
): MatchedRule | null {
  const haystack = normalizeDescription(description);
  if (!haystack) return null;

  let best: MatchedRule | null = null;
  for (const rule of rules) {
    const needle = normalizeDescription(rule.pattern);
    if (!needle || !haystack.includes(needle)) continue;

    const candidate: MatchedRule = { ...rule, weight: needle.length };
    if (
      !best ||
      candidate.weight > best.weight ||
      (candidate.weight === best.weight && candidate.pattern < best.pattern)
    ) {
      best = candidate;
    }
  }
  return best;
}

/** Convenience wrapper for callers that only need the category. */
export function categorizeDescription(
  description: string,
  rules: readonly CategoryRule[],
): string | null {
  return matchCategoryRule(description, rules)?.categoryId ?? null;
}

/**
 * Applies rules to a batch, leaving entries that already carry a category
 * untouched — an explicit choice always beats a rule.
 */
export function applyCategoryRules<
  T extends { description: string; categoryId?: string | null },
>(entries: readonly T[], rules: readonly CategoryRule[]): T[] {
  return entries.map((entry) =>
    entry.categoryId
      ? entry
      : { ...entry, categoryId: categorizeDescription(entry.description, rules) },
  );
}
