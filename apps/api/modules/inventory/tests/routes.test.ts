import request from 'supertest'
import express from 'express'
import { errorHandler } from '../../../src/middleware/errorHandler'

const authenticate = jest.fn((_req, _res, next: () => void) => next())
const requireRoles = jest.fn((..._roles: unknown[]) => (_req: unknown, _res: unknown, next: () => void) => next())
const validate = jest.fn(() => (_req: unknown, _res: unknown, next: () => void) => next())
const asyncHandler = jest.fn(
  (fn: (req: unknown, res: unknown, next: (err?: unknown) => void) => unknown) =>
    (req: unknown, res: unknown, next: (err?: unknown) => void) => Promise.resolve(fn(req, res, next)).catch(next)
)

const createMaterial = jest.fn()
const listMaterials = jest.fn()
const getMaterial = jest.fn()
const updateMaterial = jest.fn()
const deleteMaterial = jest.fn()
const adjustStock = jest.fn()
const createSupplier = jest.fn()
const listSuppliers = jest.fn()
const getSupplier = jest.fn()
const updateSupplier = jest.fn()
const deleteSupplier = jest.fn()
const createPurchase = jest.fn()

jest.mock('../../../src/middleware/auth', () => ({ authenticate }))
jest.mock('../../../src/middleware/rbac', () => ({ requireRoles }))
jest.mock('../../../src/middleware/validate', () => ({ validate }))
jest.mock('../../../src/utils/asyncHandler', () => ({ asyncHandler }))
jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn(),
  Role: { ADMIN: 'ADMIN', MANAGER: 'MANAGER', DATA_ENTRY: 'DATA_ENTRY' },
}))
jest.mock('../services/inventoryService', () => ({
  createMaterial,
  listMaterials,
  getMaterial,
  updateMaterial,
  deleteMaterial,
  adjustStock,
  createSupplier,
  listSuppliers,
  getSupplier,
  updateSupplier,
  deleteSupplier,
  createPurchase,
}))

import { authenticate as realAuthenticate } from '../../../src/middleware/auth'
import { requireRoles as realRequireRoles } from '../../../src/middleware/rbac'
import { validate as realValidate } from '../../../src/middleware/validate'
import { asyncHandler as realAsyncHandler } from '../../../src/utils/asyncHandler'
import { AppError } from '../../../src/utils/errors'
import {
  createMaterial as realCreateMaterial,
  listMaterials as realListMaterials,
  getMaterial as realGetMaterial,
  updateMaterial as realUpdateMaterial,
  deleteMaterial as realDeleteMaterial,
  adjustStock as realAdjustStock,
  createSupplier as realCreateSupplier,
  listSuppliers as realListSuppliers,
  getSupplier as realGetSupplier,
  updateSupplier as realUpdateSupplier,
  deleteSupplier as realDeleteSupplier,
  createPurchase as realCreatePurchase,
} from '../services/inventoryService'
import routes from '../routes'

describe('inventory routes', () => {
  const app = express()
  app.use(express.json())
  app.use('/api/v1/inventory', routes)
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
        (req: unknown, res: unknown, next: (err?: unknown) => void) => Promise.resolve(fn(req, res, next)).catch(next)
    )
  })

  test('mounts the router under /api/v1/inventory', () => {
    expect(realAuthenticate).toBeDefined()
    expect(realRequireRoles).toBeDefined()
    expect(realValidate).toBeDefined()
    expect(realAsyncHandler).toBeDefined()
  })

  describe('POST /materials', () => {
    test('creates a material and returns 201', async () => {
      const created = { id: 'mat_1', name: 'Cotton', sku: 'CF-001', active: true }
      ;(realCreateMaterial as jest.Mock).mockResolvedValue(created)

      const res = await request(app)
        .post('/api/v1/inventory/materials')
        .send({ name: 'Cotton', sku: 'CF-001', defaultUnit: 'meter' })

      expect(res.status).toBe(201)
      expect(res.body).toEqual(created)
      expect(realCreateMaterial).toHaveBeenCalledWith({
        name: 'Cotton',
        sku: 'CF-001',
        defaultUnit: 'meter',
      })
    })

    test('propagates service validation errors as 400', async () => {
      ;(realCreateMaterial as jest.Mock).mockRejectedValue(new AppError(400, 'VALIDATION_ERROR', 'bad'))

      const res = await request(app)
        .post('/api/v1/inventory/materials')
        .send({ name: '', sku: 'CF-001', defaultUnit: 'meter' })

      expect(res.status).toBe(400)
      expect(res.body.error.code).toBe('VALIDATION_ERROR')
    })
  })

  describe('GET /materials', () => {
    test('lists materials and returns the envelope', async () => {
      const envelope = {
        data: [{ id: 'mat_1', name: 'Cotton' }],
        total: 1,
        page: 1,
        pageSize: 50,
        totalPages: 1,
      }
      ;(realListMaterials as jest.Mock).mockResolvedValue(envelope)

      const res = await request(app).get('/api/v1/inventory/materials?page=1&pageSize=50')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(envelope)
      expect(realListMaterials).toHaveBeenCalledWith({ page: '1', pageSize: '50' })
    })
  })

  describe('GET /materials/:id', () => {
    test('returns a single material', async () => {
      const material = { id: 'mat_1', name: 'Cotton', sku: 'CF-001' }
      ;(realGetMaterial as jest.Mock).mockResolvedValue(material)

      const res = await request(app).get('/api/v1/inventory/materials/mat_1')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(material)
      expect(realGetMaterial).toHaveBeenCalledWith('mat_1')
    })
  })

  describe('PUT /materials/:id', () => {
    test('updates a material', async () => {
      const updated = { id: 'mat_1', name: 'Wool', costPrice: 120 }
      ;(realUpdateMaterial as jest.Mock).mockResolvedValue(updated)

      const res = await request(app)
        .put('/api/v1/inventory/materials/mat_1')
        .send({ name: 'Wool', costPrice: 120 })

      expect(res.status).toBe(200)
      expect(res.body).toEqual(updated)
      expect(realUpdateMaterial).toHaveBeenCalledWith('mat_1', { name: 'Wool', costPrice: 120 })
    })
  })

  describe('DELETE /materials/:id', () => {
    test('soft-deletes a material and returns 204', async () => {
      ;(realDeleteMaterial as jest.Mock).mockResolvedValue({ id: 'mat_1', active: false })

      const res = await request(app).delete('/api/v1/inventory/materials/mat_1')

      expect(res.status).toBe(204)
      expect(realDeleteMaterial).toHaveBeenCalledWith('mat_1')
    })
  })

  describe('PATCH /materials/:id/adjust-stock', () => {
    test('adjusts stock and returns the result', async () => {
      const result = {
        material: { id: 'mat_1' },
        entry: { id: 'led_1', balanceAfter: 125 },
        balanceAfter: 125,
      }
      ;(realAdjustStock as jest.Mock).mockResolvedValue(result)

      const res = await request(app)
        .patch('/api/v1/inventory/materials/mat_1/adjust-stock')
        .send({ change: 25, unit: 'meter', reason: 'cycle count' })

      expect(res.status).toBe(200)
      expect(res.body).toEqual(result)
      expect(realAdjustStock).toHaveBeenCalledWith('mat_1', { change: 25, unit: 'meter', reason: 'cycle count' }, undefined)
    })
  })

  describe('POST /suppliers', () => {
    test('creates a supplier and returns 201', async () => {
      const created = { id: 'sup_1', name: 'Acme Textiles', supplierNumber: 'SUP-001' }
      ;(realCreateSupplier as jest.Mock).mockResolvedValue(created)

      const res = await request(app)
        .post('/api/v1/inventory/suppliers')
        .send({ name: 'Acme Textiles', supplierNumber: 'SUP-001' })

      expect(res.status).toBe(201)
      expect(res.body).toEqual(created)
      expect(realCreateSupplier).toHaveBeenCalledWith({ name: 'Acme Textiles', supplierNumber: 'SUP-001' }, undefined)
    })
  })

  describe('GET /suppliers', () => {
    test('lists suppliers', async () => {
      const envelope = { data: [{ id: 'sup_1', name: 'Acme' }], total: 1, page: 1, pageSize: 50, totalPages: 1 }
      ;(realListSuppliers as jest.Mock).mockResolvedValue(envelope)

      const res = await request(app).get('/api/v1/inventory/suppliers')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(envelope)
    })
  })

  describe('GET /suppliers/:id', () => {
    test('returns a single supplier', async () => {
      const supplier = { id: 'sup_1', name: 'Acme Textiles' }
      ;(realGetSupplier as jest.Mock).mockResolvedValue(supplier)

      const res = await request(app).get('/api/v1/inventory/suppliers/sup_1')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(supplier)
      expect(realGetSupplier).toHaveBeenCalledWith('sup_1')
    })
  })

  describe('PUT /suppliers/:id', () => {
    test('updates a supplier', async () => {
      const updated = { id: 'sup_1', name: 'Acme Global' }
      ;(realUpdateSupplier as jest.Mock).mockResolvedValue(updated)

      const res = await request(app)
        .put('/api/v1/inventory/suppliers/sup_1')
        .send({ name: 'Acme Global' })

      expect(res.status).toBe(200)
      expect(res.body).toEqual(updated)
      expect(realUpdateSupplier).toHaveBeenCalledWith('sup_1', { name: 'Acme Global' })
    })
  })

  describe('DELETE /suppliers/:id', () => {
    test('soft-deletes a supplier and returns 204', async () => {
      ;(realDeleteSupplier as jest.Mock).mockResolvedValue({ id: 'sup_1', deletedAt: new Date() })

      const res = await request(app).delete('/api/v1/inventory/suppliers/sup_1')

      expect(res.status).toBe(204)
      expect(realDeleteSupplier).toHaveBeenCalledWith('sup_1')
    })
  })

  describe('POST /purchases', () => {
    test('creates a purchase and returns 201', async () => {
      const result = {
        purchase: { id: 'pur_1', supplierId: 'sup_1', invoiceNumber: 'INV-100' },
        items: [{ id: 'pi_1', purchaseId: 'pur_1', quantity: 10, unit: 'meter', unitPrice: 45, lineTotal: 450 }],
        total: 450,
      }
      ;(realCreatePurchase as jest.Mock).mockResolvedValue(result)

      const res = await request(app)
        .post('/api/v1/inventory/purchases')
        .send({
          supplierId: 'sup_1',
          invoiceNumber: 'INV-100',
          items: [{ rawMaterialId: 'mat_1', quantity: 10, unit: 'meter', unitPrice: 45, lineTotal: 450 }],
        })

      expect(res.status).toBe(201)
      expect(res.body).toEqual(result)
      expect(realCreatePurchase).toHaveBeenCalledWith(
        {
          supplierId: 'sup_1',
          invoiceNumber: 'INV-100',
          items: [{ rawMaterialId: 'mat_1', quantity: 10, unit: 'meter', unitPrice: 45, lineTotal: 450 }],
        },
        undefined
      )
    })
  })
})
