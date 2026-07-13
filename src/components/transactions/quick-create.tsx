'use client';

import { useEffect, useState } from 'react';

import {
  TransactionDialog,
  type AccountPickerOption,
  type CategoryPickerOption,
  type WorkspacePickerOption,
} from '@/components/transactions/transaction-dialog';

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    target.isContentEditable
  );
}

/**
 * Global "n" shortcut: opens the quick-create transaction dialog from any
 * screen (SPEC 3.3). Mounted once in the (app) layout.
 */
export function QuickCreateTransaction({
  workspaceId,
  accounts,
  categories,
  workspaces,
}: {
  workspaceId: string;
  accounts: AccountPickerOption[];
  categories: CategoryPickerOption[];
  workspaces?: WorkspacePickerOption[];
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'n' || event.ctrlKey || event.metaKey || event.altKey)
        return;
      if (isTypingTarget(event.target)) return;
      // Don't hijack the key while a dialog is open (ignore ones that are
      // merely mounted for their exit animation, i.e. data-closed).
      if (document.querySelector('[data-slot="dialog-content"][data-open]')) {
        return;
      }
      event.preventDefault();
      setOpen(true);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (accounts.length === 0) return null;

  return (
    <TransactionDialog
      workspaceId={workspaceId}
      accounts={accounts}
      categories={categories}
      workspaces={workspaces}
      open={open}
      onOpenChange={setOpen}
    />
  );
}
