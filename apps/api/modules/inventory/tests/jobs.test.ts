const addJob = jest.fn()
let capturedProcessor: (job: unknown) => unknown
const createWorker = jest.fn((_name: string, processor: (job: unknown) => unknown) => {
  capturedProcessor = processor
  return {} as any
})

jest.mock('../../../src/core/queue', () => ({
  addJob,
  createWorker,
}))

const generateLowStockAlerts = jest.fn()
const publishStockLow = jest.fn()

jest.mock('../services/inventoryService', () => ({
  generateLowStockAlerts,
}))
jest.mock('../events', () => ({
  publishStockLow,
}))

import { addJob as realAddJob } from '../../../src/core/queue'
import { LOW_STOCK_CHECK_JOB, enqueueLowStockCheck } from '../jobs'

describe('inventory BullMQ jobs', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('LOW_STOCK_CHECK_JOB', () => {
    test('defines the low-stock-check job name', () => {
      expect(LOW_STOCK_CHECK_JOB).toBe('inventory:low-stock-check')
    })
  })

  describe('enqueueLowStockCheck', () => {
    test('enqueues a low-stock-check job via addJob', async () => {
      ;(realAddJob as jest.Mock).mockResolvedValue({ id: 'job_1' })

      const result = await enqueueLowStockCheck()

      expect(realAddJob).toHaveBeenCalledWith('inventory:low-stock-check', {}, undefined)
      expect(result).toEqual({ id: 'job_1' })
    })

    test('forwards options to addJob', async () => {
      ;(realAddJob as jest.Mock).mockResolvedValue({ id: 'job_2' })

      await enqueueLowStockCheck({ delay: 60000, attempts: 5 })

      expect(realAddJob).toHaveBeenCalledWith('inventory:low-stock-check', {}, { delay: 60000, attempts: 5 })
    })
  })

  describe('lowStockCheckWorker', () => {
    test('captures the processor from createWorker', () => {
      expect(capturedProcessor).toBeDefined()
    })

    test('runs generateLowStockAlerts and publishes stock:low for each alert', async () => {
      expect(capturedProcessor).toBeDefined()

      ;(generateLowStockAlerts as jest.Mock).mockResolvedValue([
        { rawMaterialId: 'mat_1', currentStock: 10, reorderLevel: 20 },
        { rawMaterialId: 'mat_2', currentStock: 0, reorderLevel: 5 },
      ])

      const result = await (capturedProcessor as (job: unknown) => Promise<unknown>)(() => undefined as any)

      expect(generateLowStockAlerts).toHaveBeenCalledTimes(1)
      expect(publishStockLow).toHaveBeenCalledTimes(2)
      expect(publishStockLow).toHaveBeenCalledWith({
        materialId: 'mat_1',
        rawMaterialId: 'mat_1',
        currentStock: 10,
        reorderLevel: 20,
      })
      expect(publishStockLow).toHaveBeenCalledWith({
        materialId: 'mat_2',
        rawMaterialId: 'mat_2',
        currentStock: 0,
        reorderLevel: 5,
      })
      expect(result).toBeUndefined()
    })

    test('publishes nothing when there are no low-stock alerts', async () => {
      ;(generateLowStockAlerts as jest.Mock).mockResolvedValue([])

      const result = await (capturedProcessor as (job: unknown) => Promise<unknown>)(() => undefined as any)

      expect(publishStockLow).not.toHaveBeenCalled()
      expect(result).toBeUndefined()
    })
  })
})
