'use client';

import { Pencil, Plus } from 'lucide-react';
import { useState, useTransition } from 'react';

import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import {
  RuleDialog,
  type RuleCategoryOption,
  type RuleFormValues,
} from '@/components/imports/rule-dialog';
import { Button } from '@/components/ui/button';
import { t } from '@/i18n/pt-BR';
import { deleteImportRuleAction } from '@/lib/actions/import-rules';

export function NewRuleButton({
  workspaceId,
  categories,
}: {
  workspaceId: string;
  categories: RuleCategoryOption[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus aria-hidden data-icon="inline-start" />
        {t.rules.new}
      </Button>
      <RuleDialog
        workspaceId={workspaceId}
        categories={categories}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}

export function RuleRowActions({
  workspaceId,
  categories,
  rule,
}: {
  workspaceId: string;
  categories: RuleCategoryOption[];
  rule: RuleFormValues;
}) {
  const [editOpen, setEditOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await deleteImportRuleAction(workspaceId, rule.id);
      if (result.error) setError(result.error);
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-0.5">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`${t.rules.actions.edit}: ${rule.pattern}`}
          onClick={() => setEditOpen(true)}
        >
          <Pencil aria-hidden />
        </Button>
        <ConfirmDeleteDialog
          title={t.rules.actions.deleteTitle}
          description={t.rules.actions.deleteDescription}
          label={`${t.rules.actions.delete}: ${rule.pattern}`}
          onConfirm={remove}
        />
      </div>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <RuleDialog
        workspaceId={workspaceId}
        categories={categories}
        rule={rule}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
    </div>
  );
}
