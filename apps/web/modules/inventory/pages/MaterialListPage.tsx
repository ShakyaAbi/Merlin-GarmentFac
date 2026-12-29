import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslate } from '@/lib/useTranslate';
import {
  useMaterials,
  useDeleteMaterial,
  useToggleMaterial,
  useCategories,
} from '@/modules/inventory/hooks';
import { Table } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Dialog } from '@/components/ui/Dialog';
import { StatCard } from '@/components/ui/StatCard';

export default function MaterialListPage() {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const [showDeleted, setShowDeleted] = useState(false);
  const [openToggle, setOpenToggle] = useState<{ id: string } | null>(null);

  const { data: materials = [], isPending, error } = useMaterials({
    deleted: showDeleted ? 'true' : undefined,
    pageSize: 500,
  });
  const { data: categories = [] } = useCategories();
  const toggleMaterial = useToggleMaterial();
  const deleteMaterial = useDeleteMaterial();

  const categoryOptions = useMemo(
    () => categories.map((c) => ({ value: c.id, label: c.name })),
    [categories],
  );

  const lowStock = materials.filter(
    (m) =>
      m.reorderLevel != null &&
      Number(m.currentStock ?? 0) <= Number(m.reorderLevel),
  );

  const columns = [
    { key: 'sku', header: t('label.sku') },
    { key: 'name', header: t('label.name') },
    { key: 'defaultUnit', header: t('label.unit') },
    {
      key: 'categoryId',
      header: t('label.category'),
      cell: (row) =>
        categoryOptions.find((c) => c.value === row.categoryId)?.label ?? '-',
    },
    {
      key: 'currentStock',
      header: t('label.currentStock'),
      cell: (row) => String(row.currentStock ?? 0),
    },
    {
      key: 'reorderLevel',
      header: t('label.reorderLevel'),
      cell: (row) => String(row.reorderLevel ?? '-'),
    },
    {
      key: 'status',
      header: t('label.status'),
      cell: (row) => (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
            row.active
              ? 'border-emerald-100 bg-emerald-50 text-emerald-700'
              : 'border-slate-200 bg-slate-100 text-slate-700'
          }`}
        >
          {row.active ? t('status.active') : t('status.inactive')}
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
            onClick={() => navigate(`/inventory/materials/${row.id}`)}
          >
            {t('action.edit')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="danger"
            onClick={() => {
              if (window.confirm(t('generic.confirmDelete'))) {
                deleteMaterial.mutate(row.id);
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
            {row.active ? t('status.inactive') : t('status.active')}
          </Button>
        </div>
      ),
    },
  ];

  const handleToggle = (active: boolean) => {
    if (!openToggle) return;
    setOpenToggle(null);
    toggleMaterial.mutate({ id: openToggle.id, active });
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {t('page.materials.title')}
          </h2>
          <p className="text-sm text-slate-500">
            {t('page.materials.description')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/inventory/materials/create')}
          >
            {t('page.materials.create')}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <StatCard
          title={t('page.materials.currentStock')}
          value={materials.length}
        />
        <StatCard
          title={t('page.materials.lowStock')}
          value={lowStock.length}
          tone={lowStock.length ? 'warning' : 'default'}
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-4 items-end">
            <Input
              id="material-search"
              label={t('action.search')}
              placeholder="Search materials…"
            />
            <select
              className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={showDeleted ? '1' : ''}
              onChange={(e) => setShowDeleted(e.target.value === '1')}
            >
              <option value="">{t('status.active')}</option>
              <option value="1">{t('generic.showDeleted')}</option>
            </select>
            <select
              className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              onChange={() => {}}
            >
              <option>{t('label.category')}</option>
              {categoryOptions.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <Button type="button" className="w-full">
              {t('action.refresh')}
            </Button>
          </div>
        </div>
        <Table
          columns={columns}
          data={materials}
          emptyMessage={t('generic.noItems')}
        />
      </div>

      {openToggle && (
        <Dialog
          isOpen
          onClose={() => setOpenToggle(null)}
          title={t('page.materials.details')}
        >
          <p className="mb-4">
            Mark this material as {
              openToggle ? 'inactive' : 'active'
            }?
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpenToggle(null)}
            >
              {t('action.cancel')}
            </Button>
            <Button
              type="button"
              onClick={() => handleToggle(false)}
              disabled={toggleMaterial.isPending}
            >
              {t('status.inactive')}
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
