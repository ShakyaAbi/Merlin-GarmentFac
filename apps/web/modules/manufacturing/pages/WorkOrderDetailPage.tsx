import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslate } from '@/lib/useTranslate';
import {
  useWorkOrder,
  useTransitionWorkOrder,
  useIssueMaterial,
  useCompleteWorkOrder,
} from '@/modules/manufacturing/hooks';
import { useMaterials } from '@/modules/inventory/hooks';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Dialog } from '@/components/ui/Dialog';
import { StatCard } from '@/components/ui/StatCard';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import {
  issueMaterialSchema,
  completeProductionSchema,
} from '@merlin/shared';

const money = (value: number | string | null | undefined) =>
  new Intl.NumberFormat('en-NP', {
    style: 'currency',
    currency: 'NPR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value ?? 0));

export default function WorkOrderDetailPage() {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const { id } = useParams();

  const { data: order, isPending, error } = useWorkOrder(id);
  const { data: materials = [] } = useMaterials();
  const transitionOrder = useTransitionWorkOrder();
  const issueMaterial = useIssueMaterial();
  const completeWorkOrder = useCompleteWorkOrder();

  const [issueOpen, setIssueOpen] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);

  const issueForm = useForm<z.infer<typeof issueMaterialSchema>>({
    resolver: zodResolver(issueMaterialSchema),
    defaultValues: { rawMaterialId: '', quantity: 0, unit: '', notes: '' },
  });

  const completeForm = useForm<z.infer<typeof completeProductionSchema>>({
    resolver: zodResolver(completeProductionSchema),
    defaultValues: {
      finishedGoodId: order?.finishedGoodId ?? '',
      quantity: 0,
      unit: '',
      notes: '',
    },
  });

  const onIssue = (values: z.infer<typeof issueMaterialSchema>) => {
    issueMaterial.mutate(
      { id: order!.id, data: { ...values, workOrderId: order!.id } },
      { onSuccess: () => setIssueOpen(false) },
    );
  };

  const onComplete = (values: z.infer<typeof completeProductionSchema>) => {
    completeWorkOrder.mutate(
      { id: order!.id, data: { ...values, workOrderId: order!.id } },
      { onSuccess: () => setCompleteOpen(false) },
    );
  };

  if (isPending) {
    return (
      <div className="p-8 text-center text-slate-500" role="status" aria-live="polite">
        {t('generic.loading')}
      </div>
    );
  }
  if (error || !order) {
    return (
      <div className="p-8 text-center text-red-600" role="alert">
        {error instanceof Error ? error.message : String(error ?? 'Work order not found.')}
      </div>
    );
  }

  const status = order.status;
  const canIssue = status === 'DRAFT' || status === 'MATERIAL_ISSUED';
  const canProgress = status === 'DRAFT' || status === 'MATERIAL_ISSUED';
  const canComplete =
    status === 'MATERIAL_ISSUED' || status === 'IN_PROGRESS';

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {t('page.workOrders.details')}
          </h2>
          <p className="text-sm text-slate-500">
            Work order for finished-goods production.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/manufacturing/work-orders')}
          >
            {t('action.back')}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <StatCard title={t('manufacturing.quantityPlanned')} value={order.quantityPlanned} />
        <StatCard title={t('manufacturing.quantityCompleted')} value={order.quantityCompleted ?? 0} />
        <StatCard title={t('label.status')} value={status} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-700 mb-1">
              Finished good
            </h3>
            <p className="text-sm text-slate-900">{order.finishedGoodId}</p>
          </div>
          <p className="text-sm text-slate-500">
            Created {new Date(order.createdAt).toLocaleDateString()}
          </p>
        </div>
        {order.notes && (
          <p className="mt-4 text-sm text-slate-600">{order.notes}</p>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        {canIssue && (
          <Button
            type="button"
            onClick={() => setIssueOpen(true)}
            disabled={issueMaterial.isPending || completeWorkOrder.isPending}
          >
            {t('manufacturing.material')} issue
          </Button>
        )}
        {canProgress && (
          <Button
            type="button"
            onClick={() => transitionOrder.mutate({ id: order.id, status: 'IN_PROGRESS' })}
            disabled={transitionOrder.isPending}
          >
            Start production
          </Button>
        )}
        {canComplete && (
          <Button
            type="button"
            onClick={() => setCompleteOpen(true)}
            disabled={completeWorkOrder.isPending || issueMaterial.isPending}
          >
            {t('manufacturing.quantityCompleted')}
          </Button>
        )}
        {status !== 'CANCELLED' && status !== 'COMPLETED' && (
          <Button
            type="button"
            variant="danger"
            onClick={() => {
              if (window.confirm(t('generic.confirmDelete'))) {
                transitionOrder.mutate({ id: order.id, status: 'CANCELLED' });
              }
            }}
            disabled={transitionOrder.isPending}
          >
            {t('status.cancelled')}
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate('/manufacturing/work-orders')}
        >
          {t('action.back')}
        </Button>
      </div>

      <Dialog
        isOpen={issueOpen}
        onClose={() => setIssueOpen(false)}
        title="Issue material"
        size="md"
      >
        <form onSubmit={issueForm.handleSubmit(onIssue)} className="space-y-4">
          <div className="space-y-1">
            <label className="block text-sm font-semibold text-slate-700">
              {t('label.material')}
            </label>
            <select
              value={issueForm.watch('rawMaterialId')}
              onChange={(e) =>
                issueForm.setValue('rawMaterialId', e.target.value)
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
            {issueForm.formState.errors.rawMaterialId?.message && (
              <p className="text-xs text-red-600">
                {issueForm.formState.errors.rawMaterialId.message}
              </p>
            )}
          </div>
          <Input
            label={t('label.quantity')}
            type="number"
            error={issueForm.formState.errors.quantity?.message}
            value={issueForm.watch('quantity')}
            onChange={(e) => issueForm.setValue('quantity', Number(e.target.value) || 0)}
          />
          <Input
            label={t('label.unit')}
            value={issueForm.watch('unit')}
            onChange={(e) => issueForm.setValue('unit', e.target.value)}
          />
          <Input
            label="Notes"
            value={issueForm.watch('notes')}
            onChange={(e) => issueForm.setValue('notes', e.target.value)}
            helperText="Optional"
          />
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setIssueOpen(false)}>
              {t('action.cancel')}
            </Button>
            <Button type="submit" disabled={issueForm.formState.isSubmitting}>
              {t('action.save')}
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        isOpen={completeOpen}
        onClose={() => setCompleteOpen(false)}
        title="Complete production"
        size="md"
      >
        <form onSubmit={completeForm.handleSubmit(onComplete)} className="space-y-4">
          <Input
            label={t('manufacturing.finishGood')}
            value={completeForm.watch('finishedGoodId')}
            onChange={(e) =>
              completeForm.setValue('finishedGoodId', e.target.value)
            }
          />
          <Input
            label={t('manufacturing.quantityCompleted')}
            type="number"
            error={completeForm.formState.errors.quantity?.message}
            value={completeForm.watch('quantity')}
            onChange={(e) =>
              completeForm.setValue('quantity', Number(e.target.value) || 0)
            }
          />
          <Input
            label={t('label.unit')}
            value={completeForm.watch('unit')}
            onChange={(e) => completeForm.setValue('unit', e.target.value)}
          />
          <Input
            label="Notes"
            value={completeForm.watch('notes')}
            onChange={(e) => completeForm.setValue('notes', e.target.value)}
            helperText="Optional"
          />
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setCompleteOpen(false)}>
              {t('action.cancel')}
            </Button>
            <Button type="submit" disabled={completeForm.formState.isSubmitting}>
              {t('action.save')}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
