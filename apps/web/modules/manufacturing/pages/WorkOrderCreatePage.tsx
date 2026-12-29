import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslate } from '@/lib/useTranslate';
import { useCreateWorkOrder, useFinishedGoods } from '@/modules/manufacturing/hooks';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createWorkOrderSchema, type CreateWorkOrderInput } from '@merlin/shared';

export default function WorkOrderCreatePage() {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const { data: finishedGoods = [] } = useFinishedGoods();
  const createWorkOrder = useCreateWorkOrder();

  const form = useForm<CreateWorkOrderInput>({
    resolver: zodResolver(createWorkOrderSchema),
    defaultValues: {
      finishedGoodId: '',
      quantityPlanned: 0,
      notes: '',
    },
  });

  const onSubmit = (values: CreateWorkOrderInput) => {
    setServerError(null);
    createWorkOrder.mutate(values, {
      onSuccess: () => navigate('/manufacturing/work-orders'),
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
            {t('page.workOrders.create')}
          </h2>
          <p className="text-sm text-slate-500">
            Plan a new production batch for a finished article.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate('/manufacturing/work-orders')}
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
              label={t('manufacturing.quantityPlanned')}
              type="number"
              error={form.formState.errors.quantityPlanned?.message}
              value={form.watch('quantityPlanned')}
              onChange={(e) =>
                form.setValue('quantityPlanned', Number(e.target.value) || 0)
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

        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={form.formState.isSubmitting}
            onClick={() => navigate('/manufacturing/work-orders')}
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
