import React, { useState } from 'react';
import { useTranslate } from '@/lib/useTranslate';
import { useCategories, useCreateCategory, useDeleteCategory } from '@/modules/inventory/hooks';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Table } from '@/components/ui/Table';
import { Dialog } from '@/components/ui/Dialog';
import { StatCard } from '@/components/ui/StatCard';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

const categoryFormSchema = z.object({
  categoryName: z.string().min(1, 'Category name is required'),
  description: z.string().default(''),
});

type Category = { id: string; name: string; description?: string };

export default function CategoryListPage() {
  const { t } = useTranslate();
  const [openCreate, setOpenCreate] = useState(false);
  const [openDelete, setOpenDelete] = useState<string | null>(null);

  const { data: categories = [], isPending, error } = useCategories();
  const createCategory = useCreateCategory();
  const deleteCategory = useDeleteCategory();

  const form = useForm({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: { categoryName: '', description: '' },
  });

  const onCreate = (values: { categoryName: string; description: string }) => {
    createCategory.mutate(values, {
      onSuccess: () => {
        setOpenCreate(false);
        form.reset();
      },
    });
  };

  const handleDelete = (id: string) => {
    if (!window.confirm(t('generic.confirmDelete'))) return;
    setOpenDelete(null);
    deleteCategory.mutate(id);
  };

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

  const columns = [
    { key: 'name', header: t('label.name') },
    { key: 'description', header: t('label.description') },
    {
      key: 'actions',
      header: t('page.materials.actions'),
      cell: (row: Category) => (
        <Button
          type="button"
          size="sm"
          variant="danger"
          onClick={() => setOpenDelete(row.id)}
        >
          {t('action.delete')}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {t('page.categories.title')}
          </h2>
          <p className="text-sm text-slate-500">
            {t('page.categories.description')}
          </p>
        </div>
        <Button type="button" onClick={() => setOpenCreate(true)}>
          {t('page.categories.create')}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <StatCard title="Categories" value={categories.length} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <Table
          columns={columns as never}
          data={categories as never}
          emptyMessage={t('generic.noItems')}
        />
      </div>

      <Dialog
        isOpen={openCreate}
        onClose={() => setOpenCreate(false)}
        title={t('page.categories.create')}
      >
        <form onSubmit={form.handleSubmit(onCreate)} className="space-y-4">
          <Input
            label={t('label.name')}
            error={form.formState.errors.categoryName?.message}
            value={form.watch('categoryName')}
            onChange={(e) => form.setValue('categoryName', e.target.value)}
          />
          <Input
            label={t('label.description')}
            value={form.watch('description')}
            onChange={(e) => form.setValue('description', e.target.value)}
            helperText="Optional"
          />
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setOpenCreate(false)}>
              {t('action.cancel')}
            </Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {t('action.save')}
            </Button>
          </div>
        </form>
      </Dialog>

      {openDelete && (
        <Dialog isOpen onClose={() => setOpenDelete(null)} title={t('action.delete')}>
          <p className="mb-4">{t('generic.confirmDelete')}</p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setOpenDelete(null)}>
              {t('action.cancel')}
            </Button>
            <Button
              type="button"
              onClick={() => handleDelete(openDelete)}
              disabled={deleteCategory.isPending}
            >
              {t('action.delete')}
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
