import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslate } from '@/lib/useTranslate';
import { useSalesInvoice, useIssueSalesInvoice, useRecordSalesInvoicePayment, useCancelSalesInvoice } from '@/modules/sales/hooks';
import { Button } from '@/components/ui/Button';
import { Table } from '@/components/ui/Table';
import { StatCard } from '@/components/ui/StatCard';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

const money = (value: number | string | null | undefined) =>
  new Intl.NumberFormat('en-NP', {
    style: 'currency',
    currency: 'NPR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value ?? 0));

const paymentFormSchema = z.object({
  amount: z.coerce.number().positive('Amount must be greater than zero'),
  paymentMethod: z.string().min(1, 'Payment method is required'),
  paymentDate: z.string().optional(),
  note: z.string().optional(),
});

type PaymentFormValues = z.infer<typeof paymentFormSchema>;

export default function SalesInvoiceDetailPage() {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const { id } = useParams();
  const [serverError, setServerError] = useState<string | null>(null);

  const { data: invoice, isPending, error } = useSalesInvoice(id);
  const issueInvoice = useIssueSalesInvoice();
  const recordPayment = useRecordSalesInvoicePayment();
  const cancelInvoice = useCancelSalesInvoice();

  const [paymentOpen, setPaymentOpen] = useState(false);
  const paymentForm = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentFormSchema),
    defaultValues: { amount: 0, paymentMethod: '', paymentDate: '', note: '' },
  });

  const onPay = (values: PaymentFormValues) => {
    setServerError(null);
    recordPayment.mutate(
      {
        id: invoice!.id,
        body: {
          amount: values.amount,
          paymentMethod: values.paymentMethod,
          paymentDate: values.paymentDate || undefined,
          note: values.note || undefined,
        },
      },
      {
        onSuccess: () => {
          setPaymentOpen(false);
          paymentForm.reset();
        },
      },
    );
  };

  if (isPending) {
    return (
      <div className="p-8 text-center text-slate-500" role="status" aria-live="polite">
        {t('generic.loading')}
      </div>
    );
  }
  if (error || !invoice) {
    return (
      <div className="p-8 text-center text-red-600" role="alert">
        {error instanceof Error ? error.message : String(error ?? 'Invoice not found.')}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {t('page.invoices.details')}
          </h2>
          <p className="text-sm text-slate-500">
            {invoice.invoiceNumber ?? '-'} &bull; {invoice.customerId}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/sales/invoices')}
          >
            {t('action.back')}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <StatCard title={t('sales.invoiceDate')} value={invoice.invoiceDate ?? '-'} />
        <StatCard title={t('sales.grandTotal')} value={money(invoice.grandTotal)} />
        <StatCard title={t('sales.paidAmount')} value={money(invoice.paidAmount)} />
        <StatCard title={t('sales.dueAmount')} value={money(invoice.dueAmount)} />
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

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Items</h3>
        <Table
          columns={[
            { key: 'productName', header: 'Product' },
            { key: 'quantity', header: t('label.quantity') },
            { key: 'unitPrice', header: t('label.price') },
            { key: 'lineTotal', header: t('label.total') },
          ]}
          data={invoice.items ?? []}
          emptyMessage={t('generic.noItems')}
        />
      </div>

      <div className="flex gap-2">
        {invoice.invoiceStatus !== 'ISSUED' && (
          <Button
            type="button"
            onClick={() => issueInvoice.mutate(invoice.id)}
            disabled={issueInvoice.isPending}
          >
            {t('page.invoices.issue')}
          </Button>
        )}
        {invoice.paymentStatus !== 'PAID' && (
          <Button
            type="button"
            onClick={() => setPaymentOpen(true)}
            disabled={recordPayment.isPending}
          >
            {t('action.save')}
          </Button>
        )}
        {!['ISSUED', 'CANCELLED'].includes(invoice.invoiceStatus ?? '') && (
          <Button
            type="button"
            variant="danger"
            onClick={() => {
              if (window.confirm(t('generic.confirmDelete'))) {
                cancelInvoice.mutate({ id: invoice.id });
              }
            }}
            disabled={cancelInvoice.isPending}
          >
            {t('status.cancelled')}
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate('/sales/invoices')}
        >
          {t('action.back')}
        </Button>
      </div>

      <Dialog
        isOpen={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        title="Record payment"
        size="md"
      >
        <form onSubmit={paymentForm.handleSubmit(onPay)} className="space-y-4">
          <Input
            label={t('sales.paidAmount')}
            type="number"
            error={paymentForm.formState.errors.amount?.message}
            value={paymentForm.watch('amount')}
            onChange={(e) => paymentForm.setValue('amount', Number(e.target.value) || 0)}
          />
          <Input
            label={t('label.paymentMethod')}
            value={paymentForm.watch('paymentMethod')}
            onChange={(e) => paymentForm.setValue('paymentMethod', e.target.value)}
          />
          <Input
            label={t('label.paymentDate')}
            type="date"
            value={paymentForm.watch('paymentDate')}
            onChange={(e) => paymentForm.setValue('paymentDate', e.target.value)}
            helperText="Optional"
          />
          <Input
            label="Note"
            value={paymentForm.watch('note')}
            onChange={(e) => paymentForm.setValue('note', e.target.value)}
            helperText="Optional"
          />
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setPaymentOpen(false)}>
              {t('action.cancel')}
            </Button>
            <Button
              type="submit"
              disabled={paymentForm.formState.isSubmitting || recordPayment.isPending}
            >
              {t('action.save')}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
