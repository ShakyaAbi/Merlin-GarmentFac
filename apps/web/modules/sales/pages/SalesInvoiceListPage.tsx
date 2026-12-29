import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslate } from '@/lib/useTranslate';
import { useSalesInvoices } from '@/modules/sales/hooks';
import { useCustomers } from '@/modules/sales/hooks';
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

export default function SalesInvoiceListPage() {
  const { t } = useTranslate();
  const navigate = useNavigate();

  const { data: invoices = [], isPending, error } = useSalesInvoices();
  const { data: customers = [] } = useCustomers();

  const customerNames = useMemo(
    () => new Map(customers.map((c) => [c.id, c.customerName])),
    [customers],
  );

  const columns = [
    { key: 'invoiceNumber', header: t('label.invoiceNumber') },
    {
      key: 'customerId',
      header: t('label.customer'),
      cell: (row: any) => customerNames.get(row.customerId) ?? '-',
    },
    { key: 'invoiceDate', header: t('sales.invoiceDate') },
    { key: 'dueDate', header: t('label.dueDate') },
    {
      key: 'grandTotal',
      header: t('sales.grandTotal'),
      cell: (row: any) => money(row.grandTotal),
    },
    {
      key: 'paidAmount',
      header: t('sales.paidAmount'),
      cell: (row: any) => money(row.paidAmount),
    },
    {
      key: 'dueAmount',
      header: t('sales.dueAmount'),
      cell: (row: any) => money(row.dueAmount),
    },
    {
      key: 'status',
      header: t('sales.invoiceStatus'),
      cell: (row: any) => (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium border-slate-200 bg-slate-100 text-slate-700`}
        >
          {row.invoiceStatus ?? '-'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: t('page.materials.actions'),
      cell: (row: any) => (
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => navigate(`/sales/invoices/${row.id}`)}
          >
            {t('action.edit')}
          </Button>
        </div>
      ),
    },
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

  const grandTotal = invoices.reduce(
    (sum, inv) => sum + Number(inv.grandTotal ?? 0),
    0,
  );
  const dueTotal = invoices.reduce(
    (sum, inv) => sum + Number(inv.dueAmount ?? 0),
    0,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {t('page.invoices.title')}
          </h2>
          <p className="text-sm text-slate-500">{t('page.invoices.description')}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate('/sales/invoices/create')}
        >
          {t('page.invoices.create')}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <StatCard title="Sales invoices" value={invoices.length} />
        <StatCard title={t('sales.grandTotal')} value={money(grandTotal)} />
        <StatCard title={t('sales.dueAmount')} value={money(dueTotal)} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-4">
            <Input
              id="invoice-search"
              label={t('action.search')}
              placeholder="Search invoices…"
            />
            <Button type="button" className="w-auto">
              {t('action.refresh')}
            </Button>
          </div>
        </div>
        <Table
          columns={columns as never}
          data={invoices as never}
          emptyMessage={t('generic.noItems')}
        />
      </div>
    </div>
  );
}
