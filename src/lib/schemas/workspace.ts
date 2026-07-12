import { z } from 'zod';

import { t } from '@/i18n/pt-BR';

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(2, t.validation.workspaceNameMin).max(60),
  type: z.enum(['PERSONAL', 'BUSINESS']),
});

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;
