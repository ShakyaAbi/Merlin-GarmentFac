import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslate } from '@/lib/useTranslate';
import { useCreatePurchase, useMaterials, useSuppliers } from '@/modules/inventory/hooks';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createPurchaseSchema, type CreatePurchaseInput } from '@merlin/shared';

export default function PurchaseCreatePage() {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const { data: materials = [] } = useMaterials();
  const { data: suppliers = [] } = useSuppliers();
  const createPurchase = useCreatePurchase();

  const form = useForm<CreatePurchaseInput>({
    resolver: zodResolver(createPurchaseSchema),
    defaultValues: {
      supplierId: '',
      invoiceNumber: '',
      invoiceDate: '',
      dueDate: '',
      currency: 'NPR',
      discountAmount: 0,
      notes: '',
      items: [
        {
          rawMaterialId: '',
          quantity: 0,
          unit: '',
          unitPrice: 0,
          lineTotal: 0,
        },
      ],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'items',
  });

  const onSubmit = (values: CreatePurchaseInput) => {
    setServerError(null);
    createPurchase.mutate(values, {
      onSuccess: () => navigate('/inventory/purchases'),
      onError: (error) => {
        setServerError(error instanceof Error ? error.message : t('generic.error'));
      },
    });
  };

  const addRow = () => {
    append({
      rawMaterialId: '',
      quantity: 0,
      unit: '',
      unitPrice: 0,
      lineTotal: 0,
    });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {t('page.purchases.create')}
          </h2>
          <p className="text-sm text-slate-500">
            Record a purchase receipt against a supplier.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate('/inventory/purchases')}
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
              value={form.watch('supplierId')}
              onChange={(e) =>
                form.setValue('supplierId', e.target.value as CreatePurchaseInput['supplierId'])
              }
              className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">{t('label.supplier')}</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <Input
              label={t('label.invoiceNumber')}
              error={form.formState.errors.invoiceNumber?.message}
              value={form.watch('invoiceNumber')}
              onChange={(e) => form.setValue('invoiceNumber', e.target.value)}
            />
            <Input
              label="Invoice date"
              type="date"
              value={form.watch('invoiceDate')}
              onChange={(e) => form.setValue('invoiceDate', e.target.value)}
              helperText="Optional"
            />
            <Input
              label={t('label.dueDate')}
              type="date"
              value={form.watch('dueDate')}
              onChange={(e) => form.setValue('dueDate', e.target.value)}
              helperText="Optional"
            />
            <select
              value={form.watch('currency')}
              onChange={(e) => form.setValue('currency', e.target.value as string)}
              className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="NPR">NPR</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
            </select>
            <Input
              label="Discount amount"
              type="number"
              value={String(form.watch('discountAmount') ?? 0)}
              onChange={(e) =>
                form.setValue('discountAmount', Number(e.target.value) || 0)
              }
              helperText="Optional"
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
            <h3 className="text-sm font-semibold text-slate-700">Items</h3>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={addRow}
            >
              Add item
            </Button>
          </div>
          <table className="w-full text-sm divide-y divide-slate-100">
            <thead>
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500">Material</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500">Qty</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500">Unit</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500">Unit price</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500">Line total</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500"></th>
              </tr>
            </thead>
            <tbody>
              {fields.map((field, index) => {
                const itemValues = form.watch('items')?.[index];
                const error = form.formState.errors.items?.[index];
                return (
                  <tr key={field.id} className="px-4 py-3">
                    <td>
                      <select
                        value={itemValues?.rawMaterialId ?? ''}
                        onChange={(e) =>
                          form.setValue(
                            `items.${index}.rawMaterialId`,
                            e.target.value,
                          )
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
                        id={`purchase-quantity-${field.id}`}
                        label={t('label.quantity')}
                        error={error?.quantity?.message}
                        type="number"
                        value={itemValues?.quantity ?? 0}
                        onChange={(e) =>
                          form.setValue(`items.${index}.quantity`, Number(e.target.value) || 0)
                        }
                      />
                    </td>
                    <td>
                      <Input
                        id={`purchase-unit-${field.id}`}
                        label={t('label.unit')}
                        value={itemValues?.unit ?? ''}
                        onChange={(e) =>
                          form.setValue(`items.${index}.unit`, e.target.value)
                        }
                      />
                    </td>
                    <td>
                      <Input
                        id={`purchase-unit-price-${field.id}`}
                        label={t('label.price')}
                        error={error?.unitPrice?.message}
                        type="number"
                        value={itemValues?.unitPrice ?? 0}
                        onChange={(e) =>
                          form.setValue(`items.${index}.unitPrice`, Number(e.target.value) || 0)
                        }
                      />
                    </td>
                    <td>
                      <Input
                        id={`purchase-line-total-${field.id}`}
                        label="Line total"
                        error={error?.lineTotal?.message}
                        type="number"
                        value={itemValues?.lineTotal ?? 0}
                        onChange={(e) =>
                          form.setValue(`items.${index}.lineTotal`, Number(e.target.value) || 0)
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
              Add at least one item.
            </p>
          )}
        </div>

        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={form.formState.isSubmitting}
            onClick={() => navigate('/inventory/purchases')}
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
