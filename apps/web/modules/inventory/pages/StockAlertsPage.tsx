import React from 'react';
import { useTranslate } from '@/lib/useTranslate';
import { useAlerts, useAcknowledgeAlert } from '@/modules/inventory/hooks';
import { Table } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { StatCard } from '@/components/ui/StatCard';

export default function StockAlertsPage() {
  const { t } = useTranslate();

  const { data: alerts = [], isPending, error } = useAlerts();
  const acknowledgeAlert = useAcknowledgeAlert();

  const unacknowledged = alerts.filter((a) => !a.acknowledged).length;

  const columns = [
    { key: 'rawMaterialId', header: 'Material' },
    {
      key: 'rawMaterial',
      header: t('label.name'),
      cell: (row: any) => row.rawMaterial?.name ?? row.rawMaterialId,
    },
    { key: 'createdAt', header: t('label.date') },
    {
      key: 'acknowledged',
      header: 'Acknowledged',
      cell: (row: any) =>
        row.acknowledged ? t('status.paid') : t('status.unpaid'),
    },
    {
      key: 'actions',
      header: t('page.materials.actions'),
      cell: (row: any) => (
        <Button
          type="button"
          size="sm"
          variant={row.acknowledged ? 'outline' : 'primary'}
          disabled={row.acknowledged}
          onClick={() => acknowledgeAlert.mutate(row.id)}
        >
          {t('page.alerts.acknowledge')}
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {t('page.alerts.title')}
          </h2>
          <p className="text-sm text-slate-500">
            {t('page.alerts.description')}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <StatCard title="Open alerts" value={unacknowledged} tone="warning" />
        <StatCard title="Total alerts" value={alerts.length} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <Table
          columns={columns as never}
          data={alerts as never}
          emptyMessage={t('generic.noItems')}
        />
      </div>
    </div>
  );
}
