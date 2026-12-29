import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslate } from '@/lib/useTranslate';
import { useCreateSupplier } from '@/modules/inventory/hooks';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createSupplierSchema, type CreateSupplierInput } from '@merlin/shared';

export default function SupplierCreatePage() {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const createSupplier = useCreateSupplier();

  const form = useForm<CreateSupplierInput>({
    resolver: zodResolver(createSupplierSchema),
    defaultValues: {
      name: '',
      supplierNumber: '',
      contactName: '',
      phone: '',
      email: '',
      address: '',
      panVatNumber: '',
      status: 'ACTIVE',
      notes: '',
      openingBalance: 0,
    },
  });

  const onSubmit = (values: CreateSupplierInput) => {
    setServerError(null);
    createSupplier.mutate(values, {
      onSuccess: () => navigate('/inventory/suppliers'),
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
            {t('page.suppliers.create')}
          </h2>
          <p className="text-sm text-slate-500">
            Add a new supplier to the purchasing catalog.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate('/inventory/suppliers')}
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
              label={t('label.code')}
              error={form.formState.errors.supplierNumber?.message}
              value={form.watch('supplierNumber')}
              onChange={(e) => form.setValue('supplierNumber', e.target.value)}
              helperText="Optional"
            />
            <Input
              label="Contact name"
              value={form.watch('contactName')}
              onChange={(e) => form.setValue('contactName', e.target.value)}
              helperText="Optional"
            />
            <Input
              label={t('label.phone')}
              type="tel"
              value={form.watch('phone')}
              onChange={(e) => form.setValue('phone', e.target.value)}
              helperText="Optional"
            />
            <Input
              label="Email"
              type="email"
              error={form.formState.errors.email?.message}
              value={form.watch('email')}
              onChange={(e) => form.setValue('email', e.target.value)}
              helperText="Optional"
            />
            <Input
              label={t('label.address')}
              value={form.watch('address')}
              onChange={(e) => form.setValue('address', e.target.value)}
              helperText="Optional"
            />
            <Input
              label="PAN / VAT number"
              value={form.watch('panVatNumber')}
              onChange={(e) => form.setValue('panVatNumber', e.target.value)}
              helperText="Optional"
            />
            <select
              value={form.watch('status')}
              onChange={(e) =>
                form.setValue('status', e.target.value as CreateSupplierInput['status'])
              }
              className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ACTIVE">{t('status.active')}</option>
              <option value="INACTIVE">{t('status.inactive')}</option>
            </select>
            <Input
              label="Opening balance"
              type="number"
              value={String(form.watch('openingBalance') ?? 0)}
              onChange={(e) =>
                form.setValue('openingBalance', Number(e.target.value) || 0)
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

        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={form.formState.isSubmitting}
            onClick={() => navigate('/inventory/suppliers')}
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
