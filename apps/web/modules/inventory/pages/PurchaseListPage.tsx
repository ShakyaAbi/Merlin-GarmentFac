import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslate } from '@/lib/useTranslate';
import { usePurchases, useDeletePurchase, useSuppliers } from '@/modules/inventory/hooks';
import { Table } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StatCard } from '@/components/ui/StatCard';

export default function PurchaseListPage() {
  const { t } = useTranslate();
  const navigate = useNavigate();

  const { data: purchases = [], isPending, error } = usePurchases();
  const { data: suppliers = [] } = useSuppliers();
  const deletePurchase = useDeletePurchase();

  const supplierNames = useMemo(
    () =>
      new Map(suppliers.map((s) => [s.id, s.name])),
    [suppliers],
  );

  const columns = [
    { key: 'invoiceNumber', header: t('label.invoiceNumber') },
    {
      key: 'supplierId',
      header: t('label.supplier'),
      cell: (row) => supplierNames.get(row.supplierId) ?? row.supplierId,
    },
    { key: 'invoiceDate', header: 'Invoice date' },
    { key: 'dueDate', header: t('label.dueDate') },
    {
      key: 'grandTotal',
      header: t('sales.grandTotal'),
      cell: (row) =>
        new Intl.NumberFormat('en-NP', {
          style: 'currency',
          currency: 'NPR',
        }).format(row.grandTotal ?? 0),
    },
    {
      key: 'status',
      header: t('label.status'),
      cell: (row) => (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium border-slate-200 bg-slate-100 text-slate-700`}
        >
          {row.status}
        </span>
      ),
    },
    {
      key: 'actions',
      header: t('page.materials.actions'),
      cell: (row) => (
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => navigate(`/inventory/purchases/${row.id}`)}
          >
            {t('action.edit')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="danger"
            onClick={() => {
              if (window.confirm(t('generic.confirmDelete'))) {
                deletePurchase.mutate(row.id);
              }
            }}
          >
            {t('action.delete')}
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
    return <div className="p-8 text-center text-red-600" role="alert">{error instanceof Error ? error.message : String(error)}</div>;
  }

  const grandTotal = purchases.reduce(
    (sum, p) => sum + Number(p.grandTotal ?? 0),
    0,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {t('page.purchases.title')}
          </h2>
          <p className="text-sm text-slate-500">
            {t('page.purchases.description')}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate('/inventory/purchases/create')}
        >
          {t('page.purchases.create')}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <StatCard title="Purchase invoices" value={purchases.length} />
        <StatCard title={t('sales.grandTotal')} value={grandTotal} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-4">
            <Input
              id="purchase-search"
              label={t('action.search')}
              placeholder="Search purchases…"
            />
            <Button type="button" className="w-auto">
              {t('action.refresh')}
            </Button>
          </div>
        </div>
        <Table
          columns={columns}
          data={purchases}
          emptyMessage={t('generic.noItems')}
        />
      </div>
    </div>
  );
}
