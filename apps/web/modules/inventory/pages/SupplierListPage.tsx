import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslate } from '@/lib/useTranslate';
import {
  useSuppliers,
  useDeleteSupplier,
  useToggleSupplier,
} from '@/modules/inventory/hooks';
import { Table } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Dialog } from '@/components/ui/Dialog';
import { StatCard } from '@/components/ui/StatCard';

export default function SupplierListPage() {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const [openToggle, setOpenToggle] = useState<{ id: string } | null>(null);

  const { data: suppliers = [], isPending, error } = useSuppliers();
  const toggleSupplier = useToggleSupplier();
  const deleteSupplier = useDeleteSupplier();

  const columns = [
    { key: 'name', header: t('label.name') },
    { key: 'supplierNumber', header: t('label.code') },
    { key: 'contactName', header: 'Contact' },
    { key: 'phone', header: 'Phone' },
    { key: 'email', header: 'Email' },
    {
      key: 'currentBalance',
      header: 'Balance',
      cell: (row) =>
        Number(row.currentBalance ?? 0) !== 0
          ? new Intl.NumberFormat('en-NP', {
              style: 'currency',
              currency: 'NPR',
            }).format(Number(row.currentBalance ?? 0))
          : '-',
    },
    {
      key: 'status',
      header: t('label.status'),
      cell: (row) => (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
            row.status === 'ACTIVE'
              ? 'border-emerald-100 bg-emerald-50 text-emerald-700'
              : 'border-slate-200 bg-slate-100 text-slate-700'
          }`}
        >
          {row.status === 'ACTIVE' ? t('status.active') : t('status.inactive')}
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
            onClick={() => navigate(`/inventory/suppliers/${row.id}`)}
          >
            {t('action.edit')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="danger"
            onClick={() => {
              if (window.confirm(t('generic.confirmDelete'))) {
                deleteSupplier.mutate(row.id);
              }
            }}
          >
            {t('action.delete')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setOpenToggle({ id: row.id })}
          >
            {row.status === 'ACTIVE' ? t('status.inactive') : t('status.active')}
          </Button>
        </div>
      ),
    },
  ];

  const handleToggle = (active: 'ACTIVE' | 'INACTIVE') => {
    if (!openToggle) return;
    setOpenToggle(null);
    toggleSupplier.mutate({ id: openToggle.id, status: active });
  };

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

  const activeCount = suppliers.filter((s) => s.status === 'ACTIVE').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {t('page.suppliers.title')}
          </h2>
          <p className="text-sm text-slate-500">
            {t('page.suppliers.description')}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate('/inventory/suppliers/create')}
        >
          {t('page.suppliers.create')}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <StatCard title="Suppliers" value={suppliers.length} />
        <StatCard title="Active" value={activeCount} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-4">
            <Input id="supplier-search" label={t('action.search')} placeholder="Search suppliers…" />
            <Button type="button" className="w-auto">
              {t('action.refresh')}
            </Button>
          </div>
        </div>
        <Table
          columns={columns}
          data={suppliers}
          emptyMessage={t('generic.noItems')}
        />
      </div>

      {openToggle && (
        <Dialog isOpen onClose={() => setOpenToggle(null)} title={t('page.suppliers.details')}>
          <p className="mb-4">
            Mark this supplier as{' '}
            {openToggle ? 'inactive' : 'active'}?
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setOpenToggle(null)}>
              {t('action.cancel')}
            </Button>
            <Button
              type="button"
              onClick={() => {
                handleToggle(openToggle ? 'INACTIVE' : 'ACTIVE');
              }}
              disabled={toggleSupplier.isPending}
            >
              {t('action.save')}
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
