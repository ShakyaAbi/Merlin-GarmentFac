import { eventBus } from '../../src/core/events'

export type StockLowPayload = {
  materialId: string
  rawMaterialId: string
  currentStock: number
  reorderLevel: number
}

export type PurchaseCreatedPayload = {
  purchase: unknown
  items: unknown[]
  total: number
}

/**
 * Publishes the domain event `stock:low` when a material falls at or below
 * its reorder level. Subscribers (e.g. notifications, dashboards) listen on
 * this event; it is also re-emitted by the low-stock-check job.
 */
export const publishStockLow = (payload: StockLowPayload) => eventBus.emit('stock:low', payload)

/**
 * Publishes the domain event `purchase:created` after a purchase is received.
 * Re-emitted from the inventory service's `inventory.purchase.created` event.
 */
export const publishPurchaseCreated = (payload: PurchaseCreatedPayload) =>
  eventBus.emit('purchase:created', payload)

/**
 * Bridges inventory service events to the module's domain events so that
 * `inventory.low.stock.alert` becomes `stock:low` and
 * `inventory.purchase.created` becomes `purchase:created`.
 */
export function registerDomainEventSubscribers() {
  eventBus.on('inventory.low.stock.alert', async (payload: any) => {
    await eventBus.emit('stock:low', {
      materialId: payload.rawMaterialId,
      rawMaterialId: payload.rawMaterialId,
      currentStock: payload.currentStock,
      reorderLevel: payload.reorderLevel,
    })
  })

  eventBus.on('inventory.purchase.created', async (payload: any) => {
    await eventBus.emit('purchase:created', {
      purchase: payload.purchase,
      items: payload.items,
      total: payload.total,
    })
  })
}
