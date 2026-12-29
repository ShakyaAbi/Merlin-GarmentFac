import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslate } from '@/lib/useTranslate';
import { useCreatePayment } from '@/modules/finance/hooks';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

const paymentFormSchema = z.object({
  source: z.enum(['SALES', 'PURCHASE']),
  invoiceId: z.string().min(1, 'Invoice is required'),
  amount: z.coerce.number().positive('Amount must be greater than zero'),
  paymentMethod: z.string().min(1, 'Payment method is required'),
  paymentDate: z.string().optional(),
  note: z.string().optional(),
});

type PaymentFormValues = z.infer<typeof paymentFormSchema>;

export default function PaymentCreatePage() {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const createPayment = useCreatePayment();

  const form = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentFormSchema),
    defaultValues: {
      source: 'SALES',
      invoiceId: '',
      amount: 0,
      paymentMethod: '',
      paymentDate: '',
      note: '',
    },
  });

  const onSubmit = (values: PaymentFormValues) => {
    setServerError(null);
    createPayment.mutate(values, {
      onSuccess: () => navigate('/finance/payments'),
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
            {t('page.payments.create')}
          </h2>
          <p className="text-sm text-slate-500">
            Record money received or paid against an invoice.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate('/finance/payments')}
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
            <select
              value={form.watch('source')}
              onChange={(e) =>
                form.setValue('source', e.target.value as PaymentFormValues['source'])
              }
              className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="SALES">Customer payment (sales)</option>
              <option value="PURCHASE">Supplier payment (purchase)</option>
            </select>
            <Input
              label="Invoice reference"
              error={form.formState.errors.invoiceId?.message}
              value={form.watch('invoiceId')}
              onChange={(e) => form.setValue('invoiceId', e.target.value)}
            />
            <Input
              label={t('label.amount')}
              type="number"
              error={form.formState.errors.amount?.message}
              value={form.watch('amount')}
              onChange={(e) => form.setValue('amount', Number(e.target.value) || 0)}
            />
            <Input
              label={t('label.paymentMethod')}
              value={form.watch('paymentMethod')}
              onChange={(e) => form.setValue('paymentMethod', e.target.value)}
              placeholder="e.g. Cash, Bank transfer, Cheque"
            />
            <Input
              label={t('label.paymentDate')}
              type="date"
              value={form.watch('paymentDate')}
              onChange={(e) => form.setValue('paymentDate', e.target.value)}
              helperText="Optional"
            />
            <Input
              label="Note"
              value={form.watch('note')}
              onChange={(e) => form.setValue('note', e.target.value)}
              helperText="Optional"
            />
          </div>
        </div>

        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={form.formState.isSubmitting}
            onClick={() => navigate('/finance/payments')}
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
