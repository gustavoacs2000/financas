'use client';

import { Archive, ArchiveRestore, Merge, Pencil, Plus } from 'lucide-react';
import { useState, useTransition } from 'react';

import {
  CategoryDialog,
  type CategoryFormValues,
  type CategoryOption,
} from '@/components/categories/category-dialog';
import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { t } from '@/i18n/pt-BR';
import {
  deleteCategoryAction,
  mergeCategoryAction,
  setCategoryArchivedAction,
} from '@/lib/actions/categories';

export function NewCategoryButton({
  workspaceId,
  parents,
}: {
  workspaceId: string;
  parents: CategoryOption[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus aria-hidden data-icon="inline-start" />
        {t.categories.new}
      </Button>
      <CategoryDialog
        workspaceId={workspaceId}
        parents={parents}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}

export function CategoryRowActions({
  workspaceId,
  category,
  parents,
  mergeTargets,
  archived,
}: {
  workspaceId: string;
  category: CategoryFormValues;
  parents: CategoryOption[];
  /** Same-kind categories this one can be merged into. */
  mergeTargets: CategoryOption[];
  archived: boolean;
}) {
  const [editOpen, setEditOpen] = useState(false);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function run(action: () => Promise<{ error?: string }>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result.error) setError(result.error);
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-0.5">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`${t.categories.edit}: ${category.name}`}
          onClick={() => setEditOpen(true)}
        >
          <Pencil aria-hidden />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`${t.categories.actions.merge}: ${category.name}`}
          onClick={() => setMergeOpen(true)}
        >
          <Merge aria-hidden />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          disabled={isPending}
          aria-label={`${
            archived
              ? t.categories.actions.unarchive
              : t.categories.actions.archive
          }: ${category.name}`}
          onClick={() =>
            run(() =>
              setCategoryArchivedAction(workspaceId, category.id, !archived),
            )
          }
        >
          {archived ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
        </Button>
        <ConfirmDeleteDialog
          title={t.categories.actions.deleteTitle}
          description={t.categories.actions.deleteDescription}
          label={`${t.categories.actions.delete}: ${category.name}`}
          onConfirm={() =>
            run(() => deleteCategoryAction(workspaceId, category.id))
          }
        />
      </div>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <CategoryDialog
        workspaceId={workspaceId}
        parents={parents}
        category={category}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
      <MergeCategoryDialog
        workspaceId={workspaceId}
        source={category}
        targets={mergeTargets}
        open={mergeOpen}
        onOpenChange={setMergeOpen}
      />
    </div>
  );
}

function MergeCategoryDialog({
  workspaceId,
  source,
  targets,
  open,
  onOpenChange,
}: {
  workspaceId: string;
  source: CategoryFormValues;
  targets: CategoryOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [targetId, setTargetId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function merge() {
    setError(null);
    startTransition(async () => {
      const result = await mergeCategoryAction(workspaceId, {
        sourceId: source.id,
        targetId,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.categories.merge.title}</DialogTitle>
          <DialogDescription>
            {t.categories.merge.description(source.name)}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="merge-target">{t.categories.merge.target}</Label>
          <NativeSelect
            id="merge-target"
            value={targetId}
            onChange={(event) => setTargetId(event.target.value)}
          >
            <option value="" disabled>
              —
            </option>
            {targets.map((target) => (
              <option key={target.id} value={target.id}>
                {target.name}
              </option>
            ))}
          </NativeSelect>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            {t.categories.actions.cancel}
          </Button>
          <Button
            type="button"
            disabled={!targetId || isPending}
            onClick={merge}
          >
            {isPending
              ? t.categories.merge.submitting
              : t.categories.merge.submit}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
