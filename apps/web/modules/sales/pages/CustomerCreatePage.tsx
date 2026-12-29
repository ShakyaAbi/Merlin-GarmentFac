import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslate } from '@/lib/useTranslate';
import { useCreateCustomer } from '@/modules/sales/hooks';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createCustomerSchema, type CreateCustomerInput } from '@merlin/shared';

export default function CustomerCreatePage() {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const createCustomer = useCreateCustomer();

  const form = useForm<CreateCustomerInput>({
    resolver: zodResolver(createCustomerSchema),
    defaultValues: {
      customerName: '',
      customerNumber: '',
      phone: '',
      email: '',
      address: '',
      panVatNumber: '',
      customerType: '',
      notes: '',
      openingBalance: 0,
    },
  });

  const onSubmit = (values: CreateCustomerInput) => {
    setServerError(null);
    createCustomer.mutate(values, {
      onSuccess: () => navigate('/sales/customers'),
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
            {t('page.customers.create')}
          </h2>
          <p className="text-sm text-slate-500">
            Add a new customer to the sales ledger.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate('/sales/customers')}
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
              error={form.formState.errors.customerName?.message}
              value={form.watch('customerName')}
              onChange={(e) => form.setValue('customerName', e.target.value)}
            />
            <Input
              label={t('label.code')}
              value={form.watch('customerNumber')}
              onChange={(e) => form.setValue('customerNumber', e.target.value)}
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
            <Input
              label="Customer type"
              value={form.watch('customerType')}
              onChange={(e) => form.setValue('customerType', e.target.value)}
              helperText="e.g. Wholesale, Retail"
            />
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
            onClick={() => navigate('/sales/customers')}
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
