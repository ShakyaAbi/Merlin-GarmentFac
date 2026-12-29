import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslate } from '@/lib/useTranslate';
import { useQuery } from '@tanstack/react-query';
import { useCreateSalesInvoice, useCustomers } from '@/modules/sales/hooks';
import { salesApi } from '@/modules/sales/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createSalesInvoiceSchema, type CreateSalesInvoiceInput } from '@merlin/shared';

export default function SalesInvoiceCreatePage() {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const { data: customers = [] } = useCustomers();
  const { data: products = [], isPending: productsPending } = useQuery({
    queryKey: ['sales', 'products-all'],
    queryFn: () => salesApi.listProducts(),
  });
  const createSalesInvoice = useCreateSalesInvoice();

  const form = useForm<CreateSalesInvoiceInput>({
    resolver: zodResolver(createSalesInvoiceSchema),
    defaultValues: {
      customerId: '',
      salesOrderId: '',
      invoiceDate: '',
      dueDate: '',
      discountAmount: 0,
      taxableAmount: 0,
      nonTaxableAmount: 0,
      taxAmount: 0,
      notes: '',
      items: [
        {
          productId: '',
          quantity: 0,
          unitPrice: 0,
          discountAmount: 0,
          taxableAmount: 0,
          taxAmount: 0,
        },
      ],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'items',
  });

  const onSubmit = (values: CreateSalesInvoiceInput) => {
    setServerError(null);
    createSalesInvoice.mutate(values, {
      onSuccess: () => navigate('/sales/invoices'),
      onError: (error) => {
        setServerError(error instanceof Error ? error.message : t('generic.error'));
      },
    });
  };

  const addRow = () => {
    append({
      productId: '',
      quantity: 0,
      unitPrice: 0,
      discountAmount: 0,
      taxableAmount: 0,
      taxAmount: 0,
    });
  };

  if (productsPending) {
    return (
      <div className="p-8 text-center text-slate-500" role="status" aria-live="polite">
        {t('generic.loading')}
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {t('page.invoices.create')}
          </h2>
          <p className="text-sm text-slate-500">
            Issue a new sales invoice for a customer.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate('/sales/invoices')}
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
              value={form.watch('customerId')}
              onChange={(e) => form.setValue('customerId', e.target.value)}
              className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">{t('label.customer')}</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.customerName}</option>
              ))}
            </select>
            <select
              value={form.watch('salesOrderId')}
              onChange={(e) => form.setValue('salesOrderId', e.target.value)}
              className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">None</option>
            </select>
            <Input
              label={t('sales.invoiceDate')}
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
              label="Taxable amount"
              type="number"
              value={String(form.watch('taxableAmount') ?? 0)}
              onChange={(e) =>
                form.setValue('taxableAmount', Number(e.target.value) || 0)
              }
              helperText="Optional"
            />
            <Input
              label="Non-taxable amount"
              type="number"
              value={String(form.watch('nonTaxableAmount') ?? 0)}
              onChange={(e) =>
                form.setValue('nonTaxableAmount', Number(e.target.value) || 0)
              }
              helperText="Optional"
            />
            <Input
              label="Tax amount"
              type="number"
              value={String(form.watch('taxAmount') ?? 0)}
              onChange={(e) => form.setValue('taxAmount', Number(e.target.value) || 0)}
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
            <Button type="button" size="sm" variant="outline" onClick={addRow}>
              Add item
            </Button>
          </div>
          <table className="w-full text-sm divide-y divide-slate-100">
            <thead>
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500">Product</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500">Qty</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500">Unit price</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500">Discount</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500">Taxable</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500">Tax</th>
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
                        value={itemValues?.productId ?? ''}
                        onChange={(e) =>
                          form.setValue(`items.${index}.productId`, e.target.value)
                        }
                        className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">Select product</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}{p.sku ? ` (${p.sku})` : ''}
                          </option>
                        ))}
                      </select>
                      {error?.productId?.message && (
                        <p className="text-xs text-red-600 mt-1">
                          {error.productId.message}
                        </p>
                      )}
                    </td>
                    <td>
                      <Input
                        id={`invoice-qty-${field.id}`}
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
                        id={`invoice-price-${field.id}`}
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
                        id={`invoice-disc-${field.id}`}
                        label="Discount"
                        type="number"
                        value={String(itemValues?.discountAmount ?? 0)}
                        onChange={(e) =>
                          form.setValue(
                            `items.${index}.discountAmount`,
                            Number(e.target.value) || 0,
                          )
                        }
                      />
                    </td>
                    <td>
                      <Input
                        id={`invoice-taxable-${field.id}`}
                        label="Taxable"
                        type="number"
                        value={String(itemValues?.taxableAmount ?? 0)}
                        onChange={(e) =>
                          form.setValue(
                            `items.${index}.taxableAmount`,
                            Number(e.target.value) || 0,
                          )
                        }
                      />
                    </td>
                    <td>
                      <Input
                        id={`invoice-tax-${field.id}`}
                        label="Tax"
                        type="number"
                        value={String(itemValues?.taxAmount ?? 0)}
                        onChange={(e) =>
                          form.setValue(`items.${index}.taxAmount`, Number(e.target.value) || 0)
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
            onClick={() => navigate('/sales/invoices')}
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
