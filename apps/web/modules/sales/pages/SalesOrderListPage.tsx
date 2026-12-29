import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslate } from '@/lib/useTranslate';
import { useSalesOrders } from '@/modules/sales/hooks';
import { useCustomers } from '@/modules/sales/hooks';
import { Table } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StatCard } from '@/components/ui/StatCard';

export default function SalesOrderListPage() {
  const { t } = useTranslate();
  const navigate = useNavigate();

  const { data: orders = [], isPending, error } = useSalesOrders();
  const { data: customers = [] } = useCustomers();

  const customerNames = useMemo(
    () => new Map(customers.map((c) => [c.id, c.customerName])),
    [customers],
  );

  const columns = [
    { key: 'orderNumber', header: t('label.orderNumber') },
    {
      key: 'customerId',
      header: t('label.customer'),
      cell: (row: any) => customerNames.get(row.customerId) ?? '-',
    },
    { key: 'orderDate', header: 'Order date' },
    { key: 'requiredBy', header: t('sales.requiredBy') },
    {
      key: 'grandTotal',
      header: t('sales.grandTotal'),
      cell: (row: any) =>
        new Intl.NumberFormat('en-NP', {
          style: 'currency',
          currency: 'NPR',
        }).format(Number(row.grandTotal ?? 0)),
    },
    {
      key: 'status',
      header: t('label.status'),
      cell: (row: any) => (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
            row.status === 'CONFIRMED'
              ? 'border-blue-100 bg-blue-50 text-blue-700'
              : row.status === 'FULFILLED'
                ? 'border-emerald-100 bg-emerald-50 text-emerald-700'
                : row.status === 'CANCELLED'
                  ? 'border-rose-100 bg-rose-50 text-rose-700'
                  : 'border-slate-200 bg-slate-100 text-slate-700'
          }`}
        >
          {row.status}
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
            onClick={() => navigate(`/sales/orders/${row.id}`)}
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {t('page.orders.title')}
          </h2>
          <p className="text-sm text-slate-500">{t('page.orders.description')}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate('/sales/orders/create')}
        >
          {t('page.orders.create')}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <StatCard title="Sales orders" value={orders.length} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-4">
            <Input
              id="order-search"
              label={t('action.search')}
              placeholder="Search orders…"
            />
            <Button type="button" className="w-auto">
              {t('action.refresh')}
            </Button>
          </div>
        </div>
        <Table
          columns={columns as never}
          data={orders as never}
          emptyMessage={t('generic.noItems')}
        />
      </div>
    </div>
  );
}
