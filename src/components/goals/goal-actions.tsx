'use client';

import { Archive, ArchiveRestore, Pencil, Plus } from 'lucide-react';
import { useState, useTransition } from 'react';

import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import { ContributionDialog } from '@/components/goals/contribution-dialog';
import {
  GoalDialog,
  type GoalFormValues,
} from '@/components/goals/goal-dialog';
import { Button } from '@/components/ui/button';
import { t } from '@/i18n/pt-BR';
import {
  deleteGoalContributionAction,
  toggleGoalArchivedAction,
} from '@/lib/actions/goals';

export function NewGoalButton({ workspaceId }: { workspaceId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus aria-hidden data-icon="inline-start" />
        {t.goals.new}
      </Button>
      <GoalDialog
        workspaceId={workspaceId}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}

export function GoalActions({
  workspaceId,
  goal,
  archived,
  defaultDate,
}: {
  workspaceId: string;
  goal: GoalFormValues;
  archived: boolean;
  defaultDate: string;
}) {
  const [editOpen, setEditOpen] = useState(false);
  const [contributionOpen, setContributionOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function toggleArchived() {
    setError(null);
    startTransition(async () => {
      const result = await toggleGoalArchivedAction(
        workspaceId,
        goal.id,
        !archived,
      );
      if (result.error) setError(result.error);
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap justify-end gap-1">
        {!archived && (
          <Button variant="outline" onClick={() => setContributionOpen(true)}>
            <Plus aria-hidden data-icon="inline-start" />
            {t.goals.contribution.add}
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`${t.goals.actions.edit}: ${goal.name}`}
          onClick={() => setEditOpen(true)}
        >
          <Pencil aria-hidden />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          disabled={isPending}
          aria-label={
            archived ? t.goals.actions.unarchive : t.goals.actions.archive
          }
          onClick={toggleArchived}
        >
          {archived ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <GoalDialog
        workspaceId={workspaceId}
        goal={goal}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
      <ContributionDialog
        workspaceId={workspaceId}
        goalId={goal.id}
        defaultDate={defaultDate}
        open={contributionOpen}
        onOpenChange={setContributionOpen}
      />
    </div>
  );
}

export function DeleteContributionButton({
  workspaceId,
  goalId,
  contributionId,
}: {
  workspaceId: string;
  goalId: string;
  contributionId: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await deleteGoalContributionAction(
        workspaceId,
        goalId,
        contributionId,
      );
      if (result.error) setError(result.error);
    });
  }

  return (
    <span className="flex items-center gap-1">
      <ConfirmDeleteDialog
        title={t.goals.contribution.removeTitle}
        description={t.goals.contribution.removeDescription}
        label={t.goals.contribution.remove}
        onConfirm={remove}
      />
      {error && (
        <span role="alert" className="text-xs text-destructive">
          {error}
        </span>
      )}
    </span>
  );
}
