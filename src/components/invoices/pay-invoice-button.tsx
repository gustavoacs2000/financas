'use client';

import { useState } from 'react';

import type { AccountPickerOption } from '@/components/transactions/transaction-dialog';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { t } from '@/i18n/pt-BR';
import { payInvoiceAction } from '@/lib/actions/invoices';

export function PayInvoiceButton({
  workspaceId,
  invoiceId,
  defaultAmount,
  bankAccounts,
}: {
  workspaceId: string;
  invoiceId: string;
  /** Invoice total, pre-filled as the payment amount ("1.234,56"). */
  defaultAmount: string;
  /** Non-card accounts that can pay the invoice. */
  bankAccounts: AccountPickerOption[];
}) {
  const [open, setOpen] = useState(false);
  const [fromAccountId, setFromAccountId] = useState(bankAccounts[0]?.id ?? '');
  const [amount, setAmount] = useState(defaultAmount);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function pay() {
    setError(null);
    setSubmitting(true);
    const result = await payInvoiceAction(workspaceId, invoiceId, {
      fromAccountId,
      amount,
    });
    setSubmitting(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setOpen(false);
  }

  if (bankAccounts.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        {t.invoices.errors.noBankAccount}
      </p>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        {t.invoices.pay.button}
      </Button>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.invoices.pay.title}</DialogTitle>
          <DialogDescription>{t.invoices.pay.description}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="pay-from">{t.invoices.pay.fromAccount}</Label>
            <NativeSelect
              id="pay-from"
              value={fromAccountId}
              onChange={(event) => setFromAccountId(event.target.value)}
            >
              {bankAccounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="pay-amount">{t.invoices.pay.amount}</Label>
            <Input
              id="pay-amount"
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </div>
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
            onClick={() => setOpen(false)}
          >
            {t.transactions.form.cancel}
          </Button>
          <Button type="button" disabled={submitting} onClick={pay}>
            {submitting ? t.invoices.pay.submitting : t.invoices.pay.submit}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
