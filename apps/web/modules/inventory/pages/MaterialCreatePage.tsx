import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslate } from '@/lib/useTranslate';
import { useCreateMaterial, useCategories } from '@/modules/inventory/hooks';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createRawMaterialSchema, type CreateRawMaterialInput } from '@merlin/shared';

export default function MaterialCreatePage() {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const { data: categories = [] } = useCategories();
  const createMaterial = useCreateMaterial();

  const form = useForm<CreateRawMaterialInput>({
    resolver: zodResolver(createRawMaterialSchema),
    defaultValues: {
      name: '',
      sku: '',
      defaultUnit: '',
      categoryId: '',
      reorderLevel: undefined,
      costPrice: undefined,
      averageUnitCost: undefined,
      active: true,
      description: '',
      notes: '',
    },
  });

  const onSubmit = (values: CreateRawMaterialInput) => {
    setServerError(null);
    createMaterial.mutate(values, {
      onSuccess: () => navigate('/inventory/materials'),
      onError: (error) => {
        setServerError(error instanceof Error ? error.message : t('generic.error'));
      },
    });
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {t('page.materials.create')}
          </h2>
          <p className="text-sm text-slate-500">
            Add a new raw material to the catalog.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate('/inventory/materials')}
        >
          {t('action.cancel')}
        </Button>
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

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Input
              label={t('label.name')}
              error={form.formState.errors.name?.message}
              value={form.watch('name')}
              onChange={(e) => form.setValue('name', e.target.value)}
            />
            <Input
              label={t('label.sku')}
              error={form.formState.errors.sku?.message}
              value={form.watch('sku')}
              onChange={(e) => form.setValue('sku', e.target.value)}
            />
            <Input
              label={t('label.unit')}
              error={form.formState.errors.defaultUnit?.message}
              placeholder="e.g. meters, kg, pieces"
              value={form.watch('defaultUnit')}
              onChange={(e) => form.setValue('defaultUnit', e.target.value)}
            />
            <select
              value={form.watch('categoryId') ?? ''}
              onChange={(e) => form.setValue('categoryId', e.target.value)}
              className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">{t('label.category')}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <Input
              label={t('label.reorderLevel')}
              type="number"
              error={form.formState.errors.reorderLevel?.message}
              value={form.watch('reorderLevel')}
              onChange={(e) =>
                form.setValue('reorderLevel', Number(e.target.value) || undefined)
              }
              helperText="Optional"
            />
            <Input
              label={t('label.price')}
              type="number"
              error={form.formState.errors.costPrice?.message}
              value={form.watch('costPrice')}
              onChange={(e) =>
                form.setValue('costPrice', Number(e.target.value) || undefined)
              }
              helperText="Optional"
            />
            <Input
              label={t('label.description')}
              error={form.formState.errors.description?.message}
              value={form.watch('description')}
              onChange={(e) => form.setValue('description', e.target.value)}
              helperText="Optional"
            />
            <Input
              label="Notes"
              error={form.formState.errors.notes?.message}
              value={form.watch('notes')}
              onChange={(e) => form.setValue('notes', e.target.value)}
              helperText="Optional"
            />
          </div>
          <div className="mt-4 flex items-center gap-2">
            <input
              id="material-active"
              checked={form.watch('active') ?? true}
              onChange={(e) => form.setValue('active', e.target.checked)}
              className="rounded-slate border-slate-300 bg-white focus:ring-blue-500"
              type="checkbox"
            />
            <label htmlFor="material-active" className="text-sm text-slate-700">
              Active
            </label>
          </div>
        </div>

        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={form.formState.isSubmitting}
            onClick={() => navigate('/inventory/materials')}
          >
            {t('action.cancel')}
          </Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {t('action.save')}
          </Button>
        </div>
      </form>
    </div>
  );
}
