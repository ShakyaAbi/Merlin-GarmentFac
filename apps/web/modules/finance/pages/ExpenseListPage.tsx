import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslate } from '@/lib/useTranslate';
import { useExpenses } from '@/modules/finance/hooks';
import { Table } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StatCard } from '@/components/ui/StatCard';

const money = (value: number | string | null | undefined) =>
  new Intl.NumberFormat('en-NP', {
    style: 'currency',
    currency: 'NPR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value ?? 0));

export default function ExpenseListPage() {
  const { t } = useTranslate();
  const navigate = useNavigate();

  const { data: expenses = [], isPending, error } = useExpenses();

  const columns = [
    { key: 'expenseNumber', header: t('sales.documentNumber') },
    { key: 'expenseDate', header: t('finance.expenseDate') },
    { key: 'category', header: t('finance.expenseCategory') },
    { key: 'vendor', header: t('finance.vendor') },
    { key: 'description', header: t('label.description') },
    {
      key: 'amount',
      header: t('label.amount'),
      cell: (row: any) => money(row.amount),
    },
    {
      key: 'currency',
      header: 'Currency',
      cell: (row: any) => row.currency ?? 'NPR',
    },
    {
      key: 'status',
      header: t('label.status'),
      cell: (row: any) => (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium border-slate-200 bg-slate-100 text-slate-700`}
        >
          {row.status}
        </span>
      ),
    },
    {
      key: 'actions',
      header: t('page.materials.actions'),
      cell: (row: any) => (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => navigate(`/finance/expenses/${row.id}`)}
        >
          {t('action.edit')}
        </Button>
      ),
    },
  ];

  if (isPending) {
    return (
      <div className="p-8 text-center text-slate-500" role="status" aria-live="polite">
        {t('generic.loading')}
      </div>
    );
  }
  if (error) {
    return <div className="p-8 text-center text-red-600" role="alert">{error instanceof Error ? error.message : String(error)}</div>;
  }

  const total = expenses.reduce((sum, e) => sum + Number(e.amount ?? 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {t('page.expenses.title')}
          </h2>
          <p className="text-sm text-slate-500">{t('page.expenses.description')}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate('/finance/expenses/create')}
        >
          {t('page.expenses.create')}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <StatCard title="Expenses" value={expenses.length} />
        <StatCard title={t('label.amount')} value={money(total)} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-4">
            <Input
              id="expense-search"
              label={t('action.search')}
              placeholder="Search expenses…"
            />
            <Button type="button" className="w-auto">
              {t('action.refresh')}
            </Button>
          </div>
        </div>
        <Table
          columns={columns as never}
          data={expenses as never}
          emptyMessage={t('generic.noItems')}
        />
      </div>
    </div>
  );
}
