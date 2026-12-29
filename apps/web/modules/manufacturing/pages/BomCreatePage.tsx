import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslate } from '@/lib/useTranslate';
import { useCreateBom, useFinishedGoods } from '@/modules/manufacturing/hooks';
import { useMaterials } from '@/modules/inventory/hooks';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createBomSchema, type CreateBomInput } from '@merlin/shared';

export default function BomCreatePage() {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const { data: finishedGoods = [] } = useFinishedGoods();
  const { data: materials = [] } = useMaterials();
  const createBom = useCreateBom();

  const form = useForm<CreateBomInput>({
    resolver: zodResolver(createBomSchema),
    defaultValues: {
      finishedGoodId: '',
      version: '1.0',
      yieldPercent: 100,
      scrapPercent: 0,
      notes: '',
      lines: [
        { rawMaterialId: '', consumption: 0, unit: '', scrapRate: 0 },
      ],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'lines',
  });

  const onSubmit = (values: CreateBomInput) => {
    setServerError(null);
    createBom.mutate(values, {
      onSuccess: () => navigate('/manufacturing/boms'),
      onError: (error) => {
        setServerError(error instanceof Error ? error.message : t('generic.error'));
      },
    });
  };

  const addRow = () => {
    append({ rawMaterialId: '', consumption: 0, unit: '', scrapRate: 0 });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {t('page.boms.create')}
          </h2>
          <p className="text-sm text-slate-500">
            Define which materials go into a finished article.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate('/manufacturing/boms')}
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
            <select
              value={form.watch('finishedGoodId')}
              onChange={(e) => form.setValue('finishedGoodId', e.target.value)}
              className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">{t('manufacturing.finishGood')}</option>
              {finishedGoods.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}{g.sku ? ` (${g.sku})` : ''}
                </option>
              ))}
            </select>
            <Input
              label={t('manufacturing.version')}
              value={form.watch('version')}
              onChange={(e) => form.setValue('version', e.target.value)}
            />
            <Input
              label="Yield %"
              type="number"
              value={String(form.watch('yieldPercent'))}
              onChange={(e) =>
                form.setValue('yieldPercent', Number(e.target.value) || 100)
              }
            />
            <Input
              label="Scrap %"
              type="number"
              value={String(form.watch('scrapPercent'))}
              onChange={(e) =>
                form.setValue('scrapPercent', Number(e.target.value) || 0)
              }
            />
            <Input
              label="Notes"
              value={form.watch('notes')}
              onChange={(e) => form.setValue('notes', e.target.value)}
              helperText="Optional"
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-700">BOM lines</h3>
            <Button type="button" size="sm" variant="outline" onClick={addRow}>
              Add line
            </Button>
          </div>
          <table className="w-full text-sm divide-y divide-slate-100">
            <thead>
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500">Material</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500">Consumption</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500">Unit</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500">Scrap %</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500"></th>
              </tr>
            </thead>
            <tbody>
              {fields.map((field, index) => {
                const lineValues = form.watch('lines')?.[index];
                const error = form.formState.errors.lines?.[index];
                return (
                  <tr key={field.id} className="px-4 py-3">
                    <td>
                      <select
                        value={lineValues?.rawMaterialId ?? ''}
                        onChange={(e) =>
                          form.setValue(`lines.${index}.rawMaterialId`, e.target.value)
                        }
                        className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">{t('label.material')}</option>
                        {materials.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.sku})
                          </option>
                        ))}
                      </select>
                      {error?.rawMaterialId?.message && (
                        <p className="text-xs text-red-600 mt-1">
                          {error.rawMaterialId.message}
                        </p>
                      )}
                    </td>
                    <td>
                      <Input
                        id={`bom-consumption-${field.id}`}
                        label={t('manufacturing.consumption')}
                        error={error?.consumption?.message}
                        type="number"
                        value={lineValues?.consumption ?? 0}
                        onChange={(e) =>
                          form.setValue(`lines.${index}.consumption`, Number(e.target.value) || 0)
                        }
                      />
                    </td>
                    <td>
                      <Input
                        id={`bom-unit-${field.id}`}
                        label={t('label.unit')}
                        value={lineValues?.unit ?? ''}
                        onChange={(e) =>
                          form.setValue(`lines.${index}.unit`, e.target.value)
                        }
                      />
                    </td>
                    <td>
                      <Input
                        id={`bom-scrap-${field.id}`}
                        label="Scrap %"
                        type="number"
                        value={String(lineValues?.scrapRate ?? 0)}
                        onChange={(e) =>
                          form.setValue(`lines.${index}.scrapRate`, Number(e.target.value) || 0)
                        }
                      />
                    </td>
                    <td className="text-right">
                      <Button
                        type="button"
                        size="sm"
                        variant="danger"
                        onClick={() => remove(index)}
                        className="h-8 w-8 p-0"
                      >
                        ×
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {fields.length === 0 && (
            <p className="text-sm text-slate-500 text-center py-4">
              Add at least one line.
            </p>
          )}
        </div>

        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={form.formState.isSubmitting}
            onClick={() => navigate('/manufacturing/boms')}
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
