import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslate } from '@/lib/useTranslate';
import { usePayments } from '@/modules/finance/hooks';
import { Table } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StatCard } from '@/components/ui/StatCard';

const money = (value: number | string | null | undefined) =>
  new Intl.NumberFormat('en-NP', {
    style: 'currency',
    currency: 'NPR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value ?? 0));

export default function PaymentListPage() {
  const { t } = useTranslate();

  const { data: payments = [], isPending, error } = usePayments();
  const navigate = useNavigate();

  const columns = [
    {
      key: 'source',
      header: t('finance.source'),
      cell: (row: any) => row.source,
    },
    { key: 'invoiceNumber', header: t('sales.documentNumber') },
    {
      key: 'invoiceStatus',
      header: t('sales.invoiceStatus'),
      cell: (row: any) => row.invoiceStatus ?? '-',
    },
    { key: 'customerName', header: t('sales.customerName') },
    {
      key: 'amount',
      header: t('label.amount'),
      cell: (row: any) => money(row.amount),
    },
    { key: 'paymentMethod', header: t('label.paymentMethod') },
    { key: 'paymentDate', header: t('label.paymentDate') },
  ];

  if (isPending) {
    return (
      <div className="p-8 text-center text-slate-500" role="status" aria-live="polite">
        {t('generic.loading')}
      </div>
    );
  }
  if (error) {
    return (
      <div className="p-8 text-center text-red-600" role="alert">
        {error instanceof Error ? error.message : String(error)}
      </div>
    );
  }

  const total = payments.reduce((sum, p) => sum + Number(p.amount ?? 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {t('page.payments.title')}
          </h2>
          <p className="text-sm text-slate-500">{t('page.payments.description')}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate('/finance/payments/create')}
        >
          {t('page.payments.create')}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <StatCard title="Payments recorded" value={payments.length} />
        <StatCard title={t('label.amount')} value={money(total)} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-4">
            <Input
              id="payment-search"
              label={t('action.search')}
              placeholder="Search payments…"
            />
            <Button type="button" className="w-auto">
              {t('action.refresh')}
            </Button>
          </div>
        </div>
        <Table
          columns={columns as never}
          data={payments as never}
          emptyMessage={t('generic.noItems')}
        />
      </div>
    </div>
  );
}
