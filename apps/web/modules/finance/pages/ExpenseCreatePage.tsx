import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslate } from '@/lib/useTranslate';
import { useCreateExpense } from '@/modules/finance/hooks';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

const expenseFormSchema = z.object({
  expenseDate: z.string().optional(),
  category: z.string().min(1, 'Category is required'),
  vendor: z.string().optional(),
  description: z.string().min(1, 'Description is required'),
  amount: z.coerce.number().positive('Amount must be greater than zero'),
  currency: z.string().min(3).max(3).default('NPR'),
  status: z.enum(['APPROVED', 'PAID', 'VOID']).default('APPROVED'),
  notes: z.string().optional(),
});

type ExpenseFormValues = z.infer<typeof expenseFormSchema>;

export default function ExpenseCreatePage() {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const createExpense = useCreateExpense();

  const form = useForm<ExpenseFormValues>({
    resolver: zodResolver(expenseFormSchema),
    defaultValues: {
      expenseDate: '',
      category: '',
      vendor: '',
      description: '',
      amount: 0,
      currency: 'NPR',
      status: 'APPROVED',
      notes: '',
    },
  });

  const onSubmit = (values: ExpenseFormValues) => {
    setServerError(null);
    createExpense.mutate(values, {
      onSuccess: () => navigate('/finance/expenses'),
      onError: (error) => {
        setServerError(error instanceof Error ? error.message : t('generic.error'));
      },
    });
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {t('page.expenses.create')}
          </h2>
          <p className="text-sm text-slate-500">
            Record an operating expense outside of purchases.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate('/finance/expenses')}
        >
          {t('action.cancel')}
        </Button>
      </div>

      {serverError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4">
          <p className="text-sm text-red-700">{serverError}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setServerError(null)}
          >
            {t('action.close')}
          </Button>
        </div>
      )}

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Input
              label={t('finance.expenseDate')}
              type="date"
              value={form.watch('expenseDate')}
              onChange={(e) => form.setValue('expenseDate', e.target.value)}
              helperText="Optional"
            />
            <Input
              label={t('finance.expenseCategory')}
              error={form.formState.errors.category?.message}
              value={form.watch('category')}
              onChange={(e) => form.setValue('category', e.target.value)}
            />
            <Input
              label={t('finance.vendor')}
              value={form.watch('vendor')}
              onChange={(e) => form.setValue('vendor', e.target.value)}
              helperText="Optional"
            />
            <select
              value={form.watch('currency')}
              onChange={(e) => form.setValue('currency', e.target.value as string)}
              className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="NPR">NPR</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
            </select>
            <select
              value={form.watch('status')}
              onChange={(e) =>
                form.setValue('status', e.target.value as ExpenseFormValues['status'])
              }
              className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="APPROVED">Approved</option>
              <option value="PAID">Paid</option>
              <option value="VOID">Void</option>
            </select>
            <Input
              label={t('label.description')}
              error={form.formState.errors.description?.message}
              value={form.watch('description')}
              onChange={(e) => form.setValue('description', e.target.value)}
            />
            <Input
              label={t('label.amount')}
              type="number"
              error={form.formState.errors.amount?.message}
              value={form.watch('amount')}
              onChange={(e) => form.setValue('amount', Number(e.target.value) || 0)}
            />
            <Input
              label="Notes"
              value={form.watch('notes')}
              onChange={(e) => form.setValue('notes', e.target.value)}
              helperText="Optional"
            />
          </div>
        </div>

        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={form.formState.isSubmitting}
            onClick={() => navigate('/finance/expenses')}
          >
            {t('action.cancel')}
          </Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {t('action.save')}
          </Button>
        </div>
      </form>
    </div>
  );
}
