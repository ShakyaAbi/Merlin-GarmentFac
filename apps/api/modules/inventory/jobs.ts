import { addJob, createWorker } from '../../src/core/queue'
import { generateLowStockAlerts } from './services/inventoryService'
import { publishStockLow } from './events'

export const LOW_STOCK_CHECK_JOB = 'inventory:low-stock-check'

/**
 * Enqueues a `low-stock-check` job. Callers (scheduler, CLI, admin endpoint)
 * use this to trigger a low-stock scan on demand or on a schedule.
 */
export const enqueueLowStockCheck = (options?: Parameters<typeof addJob>[2]) =>
  addJob(LOW_STOCK_CHECK_JOB, {}, options)

/**
 * BullMQ worker for `inventory:low-stock-check`. Runs the low-stock alert
 * generator and publishes a `stock:low` domain event for every new alert.
 */
export const lowStockCheckWorker = createWorker(LOW_STOCK_CHECK_JOB, async (_job: any) => {
  const created = await generateLowStockAlerts()
  for (const alert of created) {
    await publishStockLow({
      materialId: alert.rawMaterialId,
      rawMaterialId: alert.rawMaterialId,
      currentStock: alert.currentStock,
      reorderLevel: alert.reorderLevel,
    })
  }
})
