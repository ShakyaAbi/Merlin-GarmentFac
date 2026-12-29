import { addJob, createWorker } from '../../src/core/queue'
import { eventBus } from '../../src/core/events'
import { detectOverdueInvoices } from './services/salesInvoiceService'

export const OVERDUE_INVOICE_DETECTION_JOB = 'sales:overdue-invoice-detection'

/**
 * Enqueues a `sales:overdue-invoice-detection` job. Callers (scheduler, CLI,
 * admin endpoint) use this to scan for overdue sales invoices on demand or on
 * a schedule.
 */
export const enqueueOverdueInvoiceDetection = (options?: Parameters<typeof addJob>[2]) =>
  addJob(OVERDUE_INVOICE_DETECTION_JOB, {}, options)

/**
 * BullMQ worker for `sales:overdue-invoice-detection`. Detects invoices whose
 * due date has passed and that are neither cancelled nor paid, and publishes a
 * `sales.invoice.overdue` domain event for each.
 */
export const overdueInvoiceDetectionWorker = createWorker(
  OVERDUE_INVOICE_DETECTION_JOB,
  async (_job: unknown) => {
    const overdue = await detectOverdueInvoices()
    for (const invoice of overdue) {
      await eventBus.emit('sales.invoice.overdue', {
        invoice,
        dueDate: invoice.dueDate,
      })
    }
    return overdue
  }
)
