const addJob = jest.fn()
let capturedProcessor: ((job: unknown) => unknown) | undefined
const createWorker = jest.fn((_name: string, processor: (job: unknown) => unknown) => {
  capturedProcessor = processor
  return {} as any
})

jest.mock('../../../src/core/queue', () => ({
  addJob,
  createWorker,
}))

const detectOverdueInvoices = jest.fn()
jest.mock('../services/salesInvoiceService', () => ({
  detectOverdueInvoices,
}))

import { addJob as realAddJob } from '../../../src/core/queue'
import {
  OVERDUE_INVOICE_DETECTION_JOB,
  enqueueOverdueInvoiceDetection,
  overdueInvoiceDetectionWorker,
} from '../jobs'
import { eventBus } from '../../../src/core/events'

const emitSpy = jest.spyOn(eventBus, 'emit')

describe('sales BullMQ jobs', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    emitSpy.mockClear()
  })

  afterAll(() => {
    emitSpy.mockRestore()
    eventBus.removeAllListeners()
  })

  describe('OVERDUE_INVOICE_DETECTION_JOB', () => {
    test('defines the overdue-invoice-detection job name', () => {
      expect(OVERDUE_INVOICE_DETECTION_JOB).toBe('sales:overdue-invoice-detection')
    })
  })

  describe('enqueueOverdueInvoiceDetection', () => {
    test('enqueues the overdue-invoice-detection job via addJob', async () => {
      ;(realAddJob as jest.Mock).mockResolvedValue({ id: 'job_1' })

      const result = await enqueueOverdueInvoiceDetection()

      expect(realAddJob).toHaveBeenCalledWith('sales:overdue-invoice-detection', {}, undefined)
      expect(result).toEqual({ id: 'job_1' })
    })

    test('forwards options to addJob', async () => {
      ;(realAddJob as jest.Mock).mockResolvedValue({ id: 'job_2' })

      await enqueueOverdueInvoiceDetection({ delay: 3600000, attempts: 2 })

      expect(realAddJob).toHaveBeenCalledWith(
        'sales:overdue-invoice-detection',
        {},
        { delay: 3600000, attempts: 2 }
      )
    })
  })

  describe('overdueInvoiceDetectionWorker', () => {
    test('captures the processor from createWorker', () => {
      expect(capturedProcessor).toBeDefined()
    })

    test('runs detectOverdueInvoices and emits sales.invoice.overdue for each invoice', async () => {
      expect(capturedProcessor).toBeDefined()
      ;(detectOverdueInvoices as jest.Mock).mockResolvedValue([
        { id: 'ci000000000000000000000001' },
        { id: 'ci000000000000000000000002' },
      ])

      const result = await (capturedProcessor as (job: unknown) => Promise<unknown>)(() =>
        undefined as any
      )

      expect(detectOverdueInvoices).toHaveBeenCalledTimes(1)
      expect(emitSpy).toHaveBeenCalledTimes(2)
      expect(emitSpy).toHaveBeenCalledWith(
        'sales.invoice.overdue',
        expect.objectContaining({ invoice: { id: 'ci000000000000000000000001' } })
      )
      expect(emitSpy).toHaveBeenCalledWith(
        'sales.invoice.overdue',
        expect.objectContaining({ invoice: { id: 'ci000000000000000000000002' } })
      )
      expect(result).toEqual([
        { id: 'ci000000000000000000000001' },
        { id: 'ci000000000000000000000002' },
      ])
    })

    test('publishes nothing when there are no overdue invoices', async () => {
      ;(detectOverdueInvoices as jest.Mock).mockResolvedValue([])

      const result = await (capturedProcessor as (job: unknown) => Promise<unknown>)(() =>
        undefined as any
      )

      expect(emitSpy).not.toHaveBeenCalled()
      expect(result).toEqual([])
    })
  })
})
