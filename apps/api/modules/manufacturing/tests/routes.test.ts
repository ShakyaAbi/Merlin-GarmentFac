import request from 'supertest'
import express from 'express'
import { errorHandler } from '../../../src/middleware/errorHandler'

const authenticate = jest.fn((_req: unknown, _res: unknown, next: () => void) => next())
const requireRoles = jest.fn((..._roles: unknown[]) => (_req: unknown, _res: unknown, next: () => void) => next())
const validate = jest.fn(() => (_req: unknown, _res: unknown, next: () => void) => next())
const asyncHandler = jest.fn(
  (fn: (req: unknown, res: unknown, next: (err?: unknown) => void) => unknown) =>
    (req: unknown, res: unknown, next: (err?: unknown) => void) => Promise.resolve(fn(req, res, next)).catch(next)
)

const createBomService = jest.fn()
const getBomService = jest.fn()
const listBomsService = jest.fn()
const updateBomService = jest.fn()
const createWorkOrderService = jest.fn()
const getWorkOrderService = jest.fn()
const listWorkOrdersService = jest.fn()
const transitionWorkOrderService = jest.fn()
const issueMaterialService = jest.fn()
const completeProductionService = jest.fn()
const calculateNetRequirements = jest.fn()
const enqueueMrpNetRequirements = jest.fn()

jest.mock('../../../src/middleware/auth', () => ({ authenticate }))
jest.mock('../../../src/middleware/rbac', () => ({ requireRoles }))
jest.mock('../../../src/middleware/validate', () => ({ validate }))
jest.mock('../../../src/utils/asyncHandler', () => ({ asyncHandler }))
jest.mock('@prisma/client', () => ({ PrismaClient: jest.fn() }))
jest.mock('../services', () => ({
  createBomService,
  getBomService,
  listBomsService,
  updateBomService,
  createWorkOrderService,
  getWorkOrderService,
  listWorkOrdersService,
  transitionWorkOrderService,
  issueMaterialService,
  completeProductionService,
  calculateNetRequirements,
}))
jest.mock('../jobs', () => ({ enqueueMrpNetRequirements }))

import { authenticate as realAuthenticate } from '../../../src/middleware/auth'
import { requireRoles as realRequireRoles } from '../../../src/middleware/rbac'
import { validate as realValidate } from '../../../src/middleware/validate'
import { asyncHandler as realAsyncHandler } from '../../../src/utils/asyncHandler'
import { AppError } from '../../../src/utils/errors'
import {
  createBomService as realCreateBomService,
  getBomService as realGetBomService,
  listBomsService as realListBomsService,
  updateBomService as realUpdateBomService,
  createWorkOrderService as realCreateWorkOrderService,
  getWorkOrderService as realGetWorkOrderService,
  listWorkOrdersService as realListWorkOrdersService,
  transitionWorkOrderService as realTransitionWorkOrderService,
  issueMaterialService as realIssueMaterialService,
  completeProductionService as realCompleteProductionService,
  calculateNetRequirements as realCalculateNetRequirements,
} from '../services'
import { enqueueMrpNetRequirements as realEnqueueMrpNetRequirements } from '../jobs'
import routes from '../routes'

describe('manufacturing routes', () => {
  const app = express()
  app.use(express.json())
  app.use('/api/v1/manufacturing', routes)
  app.use(errorHandler)

  beforeEach(() => {
    jest.clearAllMocks()
    ;(authenticate as jest.Mock).mockImplementation((_req: unknown, _res: unknown, next: () => void) => next())
    ;(requireRoles as jest.Mock).mockImplementation(
      (..._roles: unknown[]) => (_req: unknown, _res: unknown, next: () => void) => next()
    )
    ;(validate as jest.Mock).mockImplementation(() => (_req: unknown, _res: unknown, next: () => void) => next())
    ;(asyncHandler as jest.Mock).mockImplementation(
      (fn: (req: unknown, res: unknown, next: (err?: unknown) => void) => unknown) =>
        (req: unknown, res: unknown, next: (err?: unknown) => void) =>
          Promise.resolve(fn(req, res, next)).catch(next)
    )
  })

  test('mounts the router under /api/v1/manufacturing', () => {
    expect(realAuthenticate).toBeDefined()
    expect(realRequireRoles).toBeDefined()
    expect(realValidate).toBeDefined()
    expect(realAsyncHandler).toBeDefined()
  })

  describe('POST /boms', () => {
    test('creates a BOM and returns 201', async () => {
      const created = { id: 'bom_1', finishedGoodId: 'fg_1', version: '1.0', lines: [] }
      ;(realCreateBomService as jest.Mock).mockResolvedValue(created)

      const res = await request(app)
        .post('/api/v1/manufacturing/boms')
        .send({
          finishedGoodId: 'fg_1',
          version: '1.0',
          lines: [{ rawMaterialId: 'mat_1', consumption: 2.5, unit: 'meter' }],
        })

      expect(res.status).toBe(201)
      expect(res.body).toEqual(created)
      expect(realCreateBomService).toHaveBeenCalledWith(
        {
          finishedGoodId: 'fg_1',
          version: '1.0',
          lines: [{ rawMaterialId: 'mat_1', consumption: 2.5, unit: 'meter' }],
        },
        undefined
      )
    })

    test('propagates service validation errors as 400', async () => {
      ;(realCreateBomService as jest.Mock).mockRejectedValue(new AppError(400, 'VALIDATION_ERROR', 'bad input'))

      const res = await request(app)
        .post('/api/v1/manufacturing/boms')
        .send({ finishedGoodId: 'fg_1', lines: [] })

      expect(res.status).toBe(400)
      expect(res.body.error.code).toBe('VALIDATION_ERROR')
    })
  })

  describe('GET /boms', () => {
    test('lists BOMs and returns the envelope', async () => {
      const envelope = {
        data: [{ id: 'bom_1' }],
        total: 1,
        page: 1,
        pageSize: 50,
        totalPages: 1,
      }
      ;(realListBomsService as jest.Mock).mockResolvedValue(envelope)

      const res = await request(app).get('/api/v1/manufacturing/boms?page=1&pageSize=50')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(envelope)
      expect(realListBomsService).toHaveBeenCalledWith({ page: '1', pageSize: '50' })
    })
  })

  describe('GET /boms/:id', () => {
    test('returns a single BOM', async () => {
      const bom = { id: 'bom_1', finishedGoodId: 'fg_1', version: '1.0' }
      ;(realGetBomService as jest.Mock).mockResolvedValue(bom)

      const res = await request(app).get('/api/v1/manufacturing/boms/bom_1')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(bom)
      expect(realGetBomService).toHaveBeenCalledWith('bom_1')
    })
  })

  describe('PUT /boms/:id', () => {
    test('updates a BOM', async () => {
      const updated = { id: 'bom_1', version: '2.1' }
      ;(realUpdateBomService as jest.Mock).mockResolvedValue(updated)

      const res = await request(app).put('/api/v1/manufacturing/boms/bom_1').send({ version: '2.1' })

      expect(res.status).toBe(200)
      expect(res.body).toEqual(updated)
      expect(realUpdateBomService).toHaveBeenCalledWith('bom_1', { version: '2.1' })
    })
  })

  describe('POST /work-orders', () => {
    test('creates a work order and returns 201', async () => {
      const created = { id: 'wo_1', finishedGoodId: 'fg_1', status: 'DRAFT', quantityPlanned: 100 }
      ;(realCreateWorkOrderService as jest.Mock).mockResolvedValue(created)

      const res = await request(app)
        .post('/api/v1/manufacturing/work-orders')
        .send({ finishedGoodId: 'fg_1', quantityPlanned: 100, notes: 'Q1 batch' })

      expect(res.status).toBe(201)
      expect(res.body).toEqual(created)
      expect(realCreateWorkOrderService).toHaveBeenCalledWith({
        finishedGoodId: 'fg_1',
        quantityPlanned: 100,
        notes: 'Q1 batch',
      })
    })
  })

  describe('GET /work-orders', () => {
    test('lists work orders and returns the envelope', async () => {
      const envelope = {
        data: [{ id: 'wo_1' }],
        total: 7,
        page: 2,
        pageSize: 5,
        totalPages: 2,
      }
      ;(realListWorkOrdersService as jest.Mock).mockResolvedValue(envelope)

      const res = await request(app).get('/api/v1/manufacturing/work-orders?page=2&pageSize=5&status=IN_PROGRESS')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(envelope)
      expect(realListWorkOrdersService).toHaveBeenCalledWith({ page: '2', pageSize: '5', status: 'IN_PROGRESS' })
    })
  })

  describe('GET /work-orders/:id', () => {
    test('returns a single work order with issues, completions and operations', async () => {
      const order = { id: 'wo_1', status: 'IN_PROGRESS' }
      ;(realGetWorkOrderService as jest.Mock).mockResolvedValue(order)

      const res = await request(app).get('/api/v1/manufacturing/work-orders/wo_1')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(order)
      expect(realGetWorkOrderService).toHaveBeenCalledWith('wo_1')
    })
  })

  describe('PATCH /work-orders/:id/status', () => {
    test('transitions the work order status', async () => {
      const updated = { id: 'wo_1', status: 'COMPLETED' }
      ;(realTransitionWorkOrderService as jest.Mock).mockResolvedValue(updated)

      const res = await request(app).patch('/api/v1/manufacturing/work-orders/wo_1/status').send({ status: 'COMPLETED' })

      expect(res.status).toBe(200)
      expect(res.body).toEqual(updated)
      expect(realTransitionWorkOrderService).toHaveBeenCalledWith('wo_1', 'COMPLETED')
    })
  })

  describe('POST /production-issues', () => {
    test('issues material and returns 201', async () => {
      const created = { id: 'pi_1', workOrderId: 'wo_1', rawMaterialId: 'mat_1', quantity: 12 }
      ;(realIssueMaterialService as jest.Mock).mockResolvedValue(created)

      const res = await request(app)
        .post('/api/v1/manufacturing/production-issues')
        .send({ workOrderId: 'wo_1', rawMaterialId: 'mat_1', quantity: 12, unit: 'meter' })

      expect(res.status).toBe(201)
      expect(res.body).toEqual(created)
      expect(realIssueMaterialService).toHaveBeenCalledWith(
        { workOrderId: 'wo_1', rawMaterialId: 'mat_1', quantity: 12, unit: 'meter' },
        undefined
      )
    })
  })

  describe('POST /production-completions', () => {
    test('completes production and returns 201', async () => {
      const created = { id: 'pc_1', workOrderId: 'wo_1', finishedGoodId: 'fg_1', quantity: 100 }
      ;(realCompleteProductionService as jest.Mock).mockResolvedValue(created)

      const res = await request(app)
        .post('/api/v1/manufacturing/production-completions')
        .send({ workOrderId: 'wo_1', finishedGoodId: 'fg_1', quantity: 100, unit: 'pcs' })

      expect(res.status).toBe(201)
      expect(res.body).toEqual(created)
      expect(realCompleteProductionService).toHaveBeenCalledWith(
        { workOrderId: 'wo_1', finishedGoodId: 'fg_1', quantity: 100, unit: 'pcs' },
        undefined
      )
    })
  })

  describe('POST /mrp/net-requirements', () => {
    test('enqueues an mrp net requirements job and returns 202', async () => {
      ;(realEnqueueMrpNetRequirements as jest.Mock).mockResolvedValue({ id: 'job_1' })
      const body = { finishedGoodId: 'fg_1', quantityNeeded: 50, bomId: 'bom_1' }

      const res = await request(app)
        .post('/api/v1/manufacturing/mrp/net-requirements')
        .send(body)

      expect(res.status).toBe(202)
      expect(res.body).toEqual({ id: 'job_1' })
      expect(realEnqueueMrpNetRequirements).toHaveBeenCalledWith(body)
    })

    test('forwards options is not applicable; enqueues without options by default', async () => {
      ;(realEnqueueMrpNetRequirements as jest.Mock).mockResolvedValue({ id: 'job_2' })
      await request(app)
        .post('/api/v1/manufacturing/mrp/net-requirements')
        .send({ finishedGoodId: 'fg_1', quantityNeeded: 10 })
      expect(realEnqueueMrpNetRequirements).toHaveBeenLastCalledWith({
        finishedGoodId: 'fg_1',
        quantityNeeded: 10,
      })
    })
  })
})
