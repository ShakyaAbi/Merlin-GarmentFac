import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslate } from '@/lib/useTranslate';
import { useSalesOrder, useConfirmSalesOrder, useFulfillSalesOrder, useCancelSalesOrder } from '@/modules/sales/hooks';
import { Button } from '@/components/ui/Button';
import { Table } from '@/components/ui/Table';
import { StatCard } from '@/components/ui/StatCard';

const money = (value: number | string | null | undefined) =>
  new Intl.NumberFormat('en-NP', {
    style: 'currency',
    currency: 'NPR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value ?? 0));

export default function SalesOrderDetailPage() {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const { id } = useParams();

  const { data: order, isPending, error } = useSalesOrder(id);
  const confirmOrder = useConfirmSalesOrder();
  const fulfillOrder = useFulfillSalesOrder();
  const cancelOrder = useCancelSalesOrder();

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
        {error instanceof Error ? error.message : String(error ?? 'Order not found.')}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {t('page.orders.details')}
          </h2>
          <p className="text-sm text-slate-500">
            {order.orderNumber ?? '-'} &bull; {order.customerId}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/sales/orders')}
          >
            {t('action.back')}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <StatCard title={t('sales.orderDate')} value={order.orderDate ?? '-'} />
        <StatCard title={t('sales.requiredBy')} value={order.requiredBy ?? '-'} />
        <StatCard title={t('sales.grandTotal')} value={money(order.grandTotal)} />
        <StatCard title={t('label.status')} value={order.status} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h3 className="text-sm font-semibold text-slate-700 mb-3">
          Items
        </h3>
        <Table
          columns={[
            { key: 'productName', header: 'Product' },
            { key: 'quantity', header: t('label.quantity') },
            { key: 'unitPrice', header: t('label.price') },
            { key: 'lineTotal', header: t('label.total') },
          ]}
          data={order.items ?? []}
          emptyMessage={t('generic.noItems')}
        />
      </div>

      <div className="flex gap-2">
        {order.status === 'DRAFT' && (
          <Button
            type="button"
            onClick={() => confirmOrder.mutate(order.id)}
            disabled={confirmOrder.isPending}
          >
            {t('status.confirmed')}
          </Button>
        )}
        {order.status === 'CONFIRMED' && (
          <Button
            type="button"
            onClick={() => fulfillOrder.mutate(order.id)}
            disabled={fulfillOrder.isPending}
          >
            {t('status.fulfilled')}
          </Button>
        )}
        {!['FULFILLED', 'CANCELLED'].includes(order.status) && (
          <Button
            type="button"
            variant="danger"
            onClick={() => {
              if (window.confirm(t('generic.confirmDelete'))) {
                cancelOrder.mutate({ id: order.id, reason: '' });
              }
            }}
            disabled={cancelOrder.isPending}
          >
            {t('status.cancelled')}
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate('/sales/orders')}
        >
          {t('action.back')}
        </Button>
      </div>
    </div>
  );
}
