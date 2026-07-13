import { z } from 'zod';

import { t } from '@/i18n/pt-BR';
import { idParam } from '@/lib/schemas/common';

export const categorySchema = z.object({
  name: z.string().trim().min(1, t.validation.nameRequired).max(60),
  kind: z.enum(['INCOME', 'EXPENSE']),
  // '' = top-level category.
  parentId: z.union([idParam, z.literal('')]),
  icon: z.string().trim().max(40),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .or(z.literal('')),
});

export const mergeCategorySchema = z.object({
  sourceId: idParam,
  targetId: idParam,
});

export type CategoryInput = z.infer<typeof categorySchema>;
export type MergeCategoryInput = z.infer<typeof mergeCategorySchema>;
