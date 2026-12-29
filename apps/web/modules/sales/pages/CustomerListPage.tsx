import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslate } from '@/lib/useTranslate';
import { useCustomers, useDeleteCustomer } from '@/modules/sales/hooks';
import { Table } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Dialog } from '@/components/ui/Dialog';
import { StatCard } from '@/components/ui/StatCard';

export default function CustomerListPage() {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const [openDelete, setOpenDelete] = useState<string | null>(null);

  const { data: customers = [], isPending, error } = useCustomers();
  const deleteCustomer = useDeleteCustomer();

  const columns = [
    { key: 'customerName', header: t('label.name') },
    { key: 'customerNumber', header: t('label.code') },
    { key: 'phone', header: 'Phone' },
    { key: 'email', header: 'Email' },
    {
      key: 'currentBalance',
      header: 'Balance',
      cell: (row: any) =>
        Number(row.currentBalance ?? 0) !== 0
          ? new Intl.NumberFormat('en-NP', {
              style: 'currency',
              currency: 'NPR',
            }).format(Number(row.currentBalance ?? 0))
          : '-',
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
            onClick={() => navigate(`/sales/customers/${row.id}`)}
          >
            {t('action.edit')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="danger"
            onClick={() => setOpenDelete(row.id)}
          >
            {t('action.delete')}
          </Button>
        </div>
      ),
    },
  ];

  const handleDelete = (id: string) => {
    if (!window.confirm(t('generic.confirmDelete'))) return;
    setOpenDelete(null);
    deleteCustomer.mutate(id);
  };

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

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {t('page.customers.title')}
          </h2>
          <p className="text-sm text-slate-500">
            {t('page.customers.description')}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate('/sales/customers/create')}
        >
          {t('page.customers.create')}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <StatCard title="Customers" value={customers.length} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-4">
            <Input
              id="customer-search"
              label={t('action.search')}
              placeholder="Search customers…"
            />
            <Button type="button" className="w-auto">
              {t('action.refresh')}
            </Button>
          </div>
        </div>
        <Table
          columns={columns as never}
          data={customers as never}
          emptyMessage={t('generic.noItems')}
        />
      </div>

      {openDelete && (
        <Dialog isOpen onClose={() => setOpenDelete(null)} title={t('action.delete')}>
          <p className="mb-4">{t('generic.confirmDelete')}</p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setOpenDelete(null)}>
              {t('action.cancel')}
            </Button>
            <Button
              type="button"
              onClick={() => handleDelete(openDelete)}
              disabled={deleteCustomer.isPending}
            >
              {t('action.delete')}
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
