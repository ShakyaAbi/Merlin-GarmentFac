import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslate } from '@/lib/useTranslate';
import { useWorkOrders } from '@/modules/manufacturing/hooks';
import { Table } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StatCard } from '@/components/ui/StatCard';

export default function WorkOrderListPage() {
  const { t } = useTranslate();
  const navigate = useNavigate();

  const { data: orders = [], isPending, error } = useWorkOrders();

  const columns = [
    { key: 'finishedGoodId', header: t('manufacturing.finishGood') },
    {
      key: 'quantityPlanned',
      header: t('manufacturing.quantityPlanned'),
      cell: (row: any) => row.quantityPlanned,
    },
    {
      key: 'quantityCompleted',
      header: t('manufacturing.quantityCompleted'),
      cell: (row: any) => String(row.quantityCompleted ?? 0),
    },
    {
      key: 'status',
      header: t('label.status'),
      cell: (row: any) => (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
            row.status === 'COMPLETED'
              ? 'border-emerald-100 bg-emerald-50 text-emerald-700'
              : row.status === 'IN_PROGRESS'
                ? 'border-blue-100 bg-blue-50 text-blue-700'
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
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => navigate(`/manufacturing/work-orders/${row.id}`)}
        >
          {t('action.edit')}
        </Button>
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
            {t('page.workOrders.title')}
          </h2>
          <p className="text-sm text-slate-500">{t('page.workOrders.description')}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate('/manufacturing/work-orders/create')}
        >
          {t('page.workOrders.create')}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <StatCard title="Work orders" value={orders.length} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-4">
            <Input id="work-order-search" label={t('action.search')} placeholder="Search work orders…" />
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
