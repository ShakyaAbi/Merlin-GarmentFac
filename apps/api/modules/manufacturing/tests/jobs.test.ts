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

const calculateNetRequirements = jest.fn()

jest.mock('../services/mrpService', () => ({
  calculateNetRequirements,
}))

import { addJob as realAddJob } from '../../../src/core/queue'
import {
  MRP_NET_REQUIREMENTS_JOB,
  enqueueMrpNetRequirements,
  mrpNetRequirementsWorker,
} from '../jobs'

describe('manufacturing BullMQ jobs', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('MRP_NET_REQUIREMENTS_JOB', () => {
    test('defines the mrp net requirements job name', () => {
      expect(MRP_NET_REQUIREMENTS_JOB).toBe('manufacturing:mrp-net-requirements')
    })
  })

  describe('enqueueMrpNetRequirements', () => {
    test('enqueues an mrp net requirements job via addJob', async () => {
      ;(realAddJob as jest.Mock).mockResolvedValue({ id: 'job_1' })
      const data = { finishedGoodId: 'fg_1', quantityNeeded: 50 }

      const result = await enqueueMrpNetRequirements(data)

      expect(realAddJob).toHaveBeenCalledWith('manufacturing:mrp-net-requirements', data, undefined)
      expect(result).toEqual({ id: 'job_1' })
    })

    test('forwards options to addJob', async () => {
      ;(realAddJob as jest.Mock).mockResolvedValue({ id: 'job_2' })
      const options = { delay: 60000, attempts: 5 }

      await enqueueMrpNetRequirements({ finishedGoodId: 'fg_1', quantityNeeded: 5 }, options)

      expect(realAddJob).toHaveBeenCalledWith(
        'manufacturing:mrp-net-requirements',
        { finishedGoodId: 'fg_1', quantityNeeded: 5 },
        options
      )
    })
  })

  describe('mrpNetRequirementsWorker', () => {
    test('captures the processor from createWorker', () => {
      expect(capturedProcessor).toBeDefined()
    })

    test('runs calculateNetRequirements with the job data and returns the result', async () => {
      expect(capturedProcessor).toBeDefined()
      ;(calculateNetRequirements as jest.Mock).mockResolvedValue({
        finishedGoodId: 'fg_1',
        quantityNeeded: 50,
        bomId: 'bom_1',
        requirements: [],
      })

      const result = await (capturedProcessor as (job: unknown) => Promise<unknown>)({
        data: { finishedGoodId: 'fg_1', quantityNeeded: 50, bomId: 'bom_1' },
      } as any)

      expect(calculateNetRequirements).toHaveBeenCalledWith({
        finishedGoodId: 'fg_1',
        quantityNeeded: 50,
        bomId: 'bom_1',
      })
      expect(result).toBeUndefined()
    })

    test('calls calculateNetRequirements without bomId when not provided', async () => {
      ;(calculateNetRequirements as jest.Mock).mockResolvedValue({
        finishedGoodId: 'fg_1',
        quantityNeeded: 10,
        requirements: [],
      })

      const result = await (capturedProcessor as (job: unknown) => Promise<unknown>)({
        data: { finishedGoodId: 'fg_1', quantityNeeded: 10 },
      } as any)

      expect(calculateNetRequirements).toHaveBeenCalledWith({
        finishedGoodId: 'fg_1',
        quantityNeeded: 10,
        bomId: undefined,
      })
      expect(result).toBeUndefined()
    })
  })
})
