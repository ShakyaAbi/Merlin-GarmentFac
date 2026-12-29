import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslate } from '@/lib/useTranslate';
import {
  useMaterial,
  useToggleMaterial,
  useDeleteMaterial,
  useAdjustStock,
} from '@/modules/inventory/hooks';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Dialog } from '@/components/ui/Dialog';
import { StatCard } from '@/components/ui/StatCard';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { adjustStockSchema, type AdjustStockInput } from '@merlin/shared';

const money = (value: number | string | null | undefined) =>
  new Intl.NumberFormat('en-NP', {
    style: 'currency',
    currency: 'NPR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value ?? 0));

export default function MaterialDetailPage() {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const { id } = useParams();

  const { data: material, isPending, error } = useMaterial(id);
  const toggleMaterial = useToggleMaterial();
  const deleteMaterial = useDeleteMaterial();
  const adjustStock = useAdjustStock();

  const [adjustOpen, setAdjustOpen] = useState(false);
  const adjustForm = useForm<AdjustStockInput>({
    resolver: zodResolver(adjustStockSchema),
    defaultValues: {
      change: 0,
      unit: material?.defaultUnit ?? '',
      reason: '',
      transactionType: 'ADJUSTMENT',
      unitCost: 0,
    },
  });

  if (isPending) {
    return (
      <div className="p-8 text-center text-slate-500" role="status" aria-live="polite">
        {t('generic.loading')}
      </div>
    );
  }
  if (error || !material) {
    return (
      <div className="p-8 text-center text-red-600" role="alert">
        {error instanceof Error ? error.message : String(error ?? 'Material not found.')}
      </div>
    );
  }

  const onAdjust = (values: AdjustStockInput) => {
    adjustStock.mutate(
      {
        id: material.id,
        data: {
          ...values,
          unitCost: values.unitCost || undefined,
        },
      },
      {
        onSuccess: () => {
          setAdjustOpen(false);
          adjustForm.reset();
        },
      },
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">{material.name}</h2>
          <p className="text-sm text-slate-500">
            {material.sku} &bull; {material.defaultUnit}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              navigate(`/inventory/materials/${material.id}?edit=1`)
            }
          >
            {t('action.edit')}
          </Button>
          <Button type="button" onClick={() => setAdjustOpen(true)}>
            {t('page.materials.actions')}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <StatCard title={t('label.currentStock')} value={material.currentStock} />
        <StatCard
          title={t('label.reorderLevel')}
          value={material.reorderLevel ?? '-'}
        />
        <StatCard
          title={t('label.price')}
          value={money(material.costPrice ?? 0)}
        />
        <StatCard
          title={t('status.active')}
          value={material.active ? t('status.active') : t('status.inactive')}
          tone={material.active ? 'default' : 'warning'}
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h3 className="text-sm font-semibold text-slate-700 mb-3">
          Details
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-sm">
          <div className="flex flex-col gap-1">
            <span className="text-slate-500">SKU</span>
            <span className="text-slate-900">{material.sku}</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-slate-500">Category</span>
            <span className="text-slate-900">{material.categoryId ?? '-'}</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-slate-500">{t('label.description')}</span>
            <span className="text-slate-900">{material.description ?? '-'}</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-slate-500">Notes</span>
            <span className="text-slate-900">{material.notes ?? '-'}</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-slate-500">Created</span>
            <span className="text-slate-900">{new Date(material.createdAt).toLocaleDateString()}</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-slate-500">Updated</span>
            <span className="text-slate-900">{new Date(material.updatedAt).toLocaleDateString()}</span>
          </div>
        </div>
      </div>

      <Dialog
        isOpen={adjustOpen}
        onClose={() => setAdjustOpen(false)}
        title="Adjust stock"
        size="md"
      >
        <form
          onSubmit={adjustForm.handleSubmit(onAdjust)}
          className="space-y-4"
        >
          <Input
            label="Change in stock"
            error={adjustForm.formState.errors.change?.message}
            id="adjust-change"
            type="number"
            value={adjustForm.watch('change')}
            onChange={(e) =>
              adjustForm.setValue('change', Number(e.target.value) || 0)
            }
          />
          <Input
            label="Unit"
            value={adjustForm.watch('unit')}
            onChange={(e) => adjustForm.setValue('unit', e.target.value)}
          />
          <Input
            label="Reason"
            error={adjustForm.formState.errors.reason?.message}
            value={adjustForm.watch('reason')}
            onChange={(e) => adjustForm.setValue('reason', e.target.value)}
          />
          <div className="text-xs font-semibold text-slate-700 mb-1">
            Transaction type
          </div>
          <select
            value={adjustForm.watch('transactionType')}
            onChange={(e) =>
              adjustForm.setValue('transactionType', e.target.value as AdjustStockInput['transactionType'])
            }
            className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ADJUSTMENT">Adjustment</option>
            <option value="PURCHASE_RECEIPT">Purchase receipt</option>
            <option value="PRODUCTION_ISSUE">Production issue</option>
            <option value="PRODUCTION_RECEIPT">Production receipt</option>
            <option value="SALE_OUT">Sale out</option>
            <option value="SALE_RETURN">Sale return</option>
          </select>
          <Input
            label="Unit cost"
            type="number"
            value={adjustForm.watch('unitCost')}
            onChange={(e) =>
              adjustForm.setValue('unitCost', Number(e.target.value) || 0)
            }
            helperText="Optional"
          />
          <div className="flex gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAdjustOpen(false)}>
              {t('action.cancel')}
            </Button>
            <Button type="submit" disabled={adjustForm.formState.isSubmitting}>
              Save adjustment
            </Button>
          </div>
        </form>
      </Dialog>

      <div className="mt-6 flex gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            toggleMaterial.mutate({ id: material.id, active: !material.active })
          }
          disabled={toggleMaterial.isPending}
        >
          {material.active ? t('status.inactive') : t('status.active')}
        </Button>
        <Button
          type="button"
          variant="danger"
          onClick={() => {
            if (window.confirm(t('generic.confirmDelete'))) {
              deleteMaterial.mutate(material.id);
            }
          }}
          disabled={deleteMaterial.isPending}
        >
          {t('action.delete')}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate('/inventory/materials')}
        >
          {t('action.back')}
        </Button>
      </div>
    </div>
  );
}
