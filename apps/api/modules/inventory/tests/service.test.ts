import { eventBus } from '../../../src/core/events'

const rawMaterialCreate = jest.fn()
const rawMaterialFindUnique = jest.fn()
const rawMaterialFindMany = jest.fn()
const rawMaterialUpdate = jest.fn()
const rawMaterialCount = jest.fn()
const stockLedgerAggregate = jest.fn()
const stockLedgerCreate = jest.fn()
const supplierCreate = jest.fn()
const supplierFindUnique = jest.fn()
const supplierFindMany = jest.fn()
const supplierUpdate = jest.fn()
const supplierCount = jest.fn()
const lowStockAlertFindFirst = jest.fn()
const lowStockAlertCreate = jest.fn()
const purchaseCreate = jest.fn()
const purchaseItemCreate = jest.fn()
const purchaseUpdate = jest.fn()
const purchaseFindUnique = jest.fn()

const prismaMock = {
  rawMaterial: {
    create: rawMaterialCreate,
    findUnique: rawMaterialFindUnique,
    findMany: rawMaterialFindMany,
    update: rawMaterialUpdate,
    count: rawMaterialCount,
  },
  supplier: {
    create: supplierCreate,
    findUnique: supplierFindUnique,
    findMany: supplierFindMany,
    update: supplierUpdate,
    count: supplierCount,
  },
  stockLedger: { aggregate: stockLedgerAggregate, create: stockLedgerCreate },
  lowStockAlert: { findFirst: lowStockAlertFindFirst, create: lowStockAlertCreate },
  purchase: { create: purchaseCreate, findUnique: purchaseFindUnique, update: purchaseUpdate },
  purchaseItem: { create: purchaseItemCreate },
} as any

prismaMock.$transaction = jest.fn(async (callback: any) => callback(prismaMock))

jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => prismaMock),
}))

const emitSpy = jest.spyOn(eventBus, 'emit')

import {
  createMaterial,
  getMaterial,
  listMaterials,
  updateMaterial,
  deleteMaterial,
  adjustStock,
  createSupplier,
  getSupplier,
  listSuppliers,
  updateSupplier,
  deleteSupplier,
  createPurchase,
  generateLowStockAlerts,
} from '../services/inventoryService'

describe('inventoryService', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    emitSpy.mockClear()
    stockLedgerAggregate.mockResolvedValue({ _sum: { change: 0 } })
    stockLedgerCreate.mockResolvedValue({ id: 'ledger_1' })
  })

  afterAll(() => {
    emitSpy.mockRestore()
    eventBus.removeAllListeners()
  })

  describe('createMaterial', () => {
    test('creates the material, trims the name and emits inventory.material.created', async () => {
      rawMaterialCreate.mockResolvedValueOnce({ id: 'mat_1', name: 'Cotton Fabric', sku: 'CF-001', active: true })

      const result = await createMaterial({ name: '  Cotton Fabric  ', sku: 'CF-001', defaultUnit: 'meter', active: true })

      expect(rawMaterialCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({ name: 'Cotton Fabric', sku: 'CF-001', defaultUnit: 'meter', active: true }),
      })
      expect(result).toEqual({ id: 'mat_1', name: 'Cotton Fabric', sku: 'CF-001', active: true })
      expect(emitSpy).toHaveBeenCalledWith('inventory.material.created', { material: result })
    })

    test('rejects invalid input with VALIDATION_ERROR', async () => {
      await expect(createMaterial({ name: '', sku: 'CF-001', defaultUnit: 'meter', active: true })).rejects.toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      })
      expect(rawMaterialCreate).not.toHaveBeenCalled()
      expect(emitSpy).not.toHaveBeenCalled()
    })

    test('maps duplicate SKU to DUPLICATE_ENTRY', async () => {
      rawMaterialCreate.mockRejectedValueOnce(Object.assign(new Error('dup'), { code: 'P2002', meta: { target: ['sku'] } }))
      await expect(createMaterial({ name: 'Cotton', sku: 'EXISTS', defaultUnit: 'meter', active: true })).rejects.toMatchObject({
        statusCode: 409,
        code: 'DUPLICATE_ENTRY',
        message: 'A raw material with this SKU already exists',
      })
      expect(emitSpy).not.toHaveBeenCalled()
    })
  })

  describe('getMaterial', () => {
    test('returns the material', async () => {
      const material = { id: 'mat_1', name: 'Yarn', sku: 'Y-001' }
      rawMaterialFindUnique.mockResolvedValueOnce(material)

      expect(await getMaterial('mat_1')).toBe(material)
      expect(rawMaterialFindUnique).toHaveBeenCalledWith({
        where: { id: 'mat_1' },
        include: { category: true },
      })
    })

    test('throws NOT_FOUND when missing', async () => {
      rawMaterialFindUnique.mockResolvedValueOnce(null)
      await expect(getMaterial('missing')).rejects.toMatchObject({
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Raw material not found',
      })
    })
  })

  describe('listMaterials', () => {
    test('paginates, filters and returns the envelope', async () => {
      rawMaterialFindMany.mockResolvedValueOnce([{ id: 'mat_1', name: 'Cotton' }])
      rawMaterialCount.mockResolvedValueOnce(45)

      const result = await listMaterials({ page: 3, pageSize: 10, search: 'cotton', categoryId: 'cat_1', active: false })

      expect(rawMaterialFindMany).toHaveBeenCalledWith({
        where: {
          deletedAt: null,
          OR: [
            { name: { contains: 'cotton', mode: 'insensitive' } },
            { sku: { contains: 'cotton', mode: 'insensitive' } },
          ],
          categoryId: 'cat_1',
          active: false,
        },
        skip: 20,
        take: 10,
        orderBy: { name: 'asc' },
        include: { category: true },
      })
      expect(rawMaterialCount).toHaveBeenCalledWith({
        where: {
          deletedAt: null,
          OR: [
            { name: { contains: 'cotton', mode: 'insensitive' } },
            { sku: { contains: 'cotton', mode: 'insensitive' } },
          ],
          categoryId: 'cat_1',
        },
      })
      expect(result).toEqual({
        data: [{ id: 'mat_1', name: 'Cotton' }],
        total: 45,
        page: 3,
        pageSize: 10,
        totalPages: 5,
      })
    })

    test('defaults page and pageSize', async () => {
      rawMaterialFindMany.mockResolvedValueOnce([])
      rawMaterialCount.mockResolvedValueOnce(0)

      await listMaterials()

      expect(rawMaterialFindMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 0, take: 50, where: { deletedAt: null } })
      )
      expect(rawMaterialCount).toHaveBeenCalledWith({ where: { deletedAt: null } })
    })

    test('applies deleted filter when requested', async () => {
      rawMaterialFindMany.mockResolvedValueOnce([])
      rawMaterialCount.mockResolvedValueOnce(0)

      await listMaterials({ deleted: true })

      expect(rawMaterialFindMany).toHaveBeenCalledWith({
        where: { deletedAt: { not: null } },
        skip: 0,
        take: 50,
        orderBy: { name: 'asc' },
        include: { category: true },
      })
      expect(rawMaterialCount).toHaveBeenCalledWith({ where: { deletedAt: { not: null } } })
    })
  })

  describe('updateMaterial', () => {
    test('applies changes and emits inventory.material.updated', async () => {
      const updated = { id: 'mat_1', name: 'Wool', costPrice: 120 }
      rawMaterialUpdate.mockResolvedValueOnce(updated)

      const result = await updateMaterial('mat_1', { name: '  Wool  ', costPrice: 120 })

      expect(rawMaterialUpdate).toHaveBeenCalledWith({
        where: { id: 'mat_1' },
        data: { name: 'Wool', costPrice: 120 },
      })
      expect(result).toEqual(updated)
      expect(emitSpy).toHaveBeenCalledWith('inventory.material.updated', { material: updated })
    })

    test('throws NOT_FOUND on P2025', async () => {
      rawMaterialUpdate.mockRejectedValueOnce(Object.assign(new Error('missing'), { code: 'P2025' }))
      await expect(updateMaterial('missing', { name: 'X' })).rejects.toMatchObject({
        statusCode: 404,
        code: 'NOT_FOUND',
      })
    })

    test('rejects invalid input', async () => {
      await expect(updateMaterial('mat_1', { sku: '' })).rejects.toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      })
      expect(rawMaterialUpdate).not.toHaveBeenCalled()
    })
  })

  describe('deleteMaterial', () => {
    test('soft-deletes the material and emits inventory.material.deleted', async () => {
      const deleted = { id: 'mat_1', active: false, deletedAt: new Date() }
      rawMaterialUpdate.mockResolvedValueOnce(deleted)

      const result = await deleteMaterial('mat_1')

      expect(rawMaterialUpdate).toHaveBeenCalledWith({
        where: { id: 'mat_1' },
        data: expect.objectContaining({ active: false }),
      })
      expect(result).toEqual(deleted)
      expect(emitSpy).toHaveBeenCalledWith('inventory.material.deleted', { id: 'mat_1' })
    })

    test('throws NOT_FOUND on P2025', async () => {
      rawMaterialUpdate.mockRejectedValueOnce(Object.assign(new Error('missing'), { code: 'P2025' }))
      await expect(deleteMaterial('missing')).rejects.toMatchObject({
        statusCode: 404,
        code: 'NOT_FOUND',
      })
    })
  })

  describe('adjustStock', () => {
    test('applies the stock change inside a transaction and emits inventory.stock.adjusted', async () => {
      rawMaterialFindUnique.mockResolvedValueOnce({ id: 'mat_1', name: 'Fabric', sku: 'F-1' })
      stockLedgerAggregate.mockResolvedValueOnce({ _sum: { change: 100 } })
      stockLedgerCreate.mockResolvedValueOnce({ id: 'ledger_1', rawMaterialId: 'mat_1', change: 25, balanceAfter: 125 })

      const result = await adjustStock('mat_1', { change: 25, unit: 'meter', reason: 'cycle count' }, 7)

      expect(rawMaterialFindUnique).toHaveBeenCalledWith({ where: { id: 'mat_1' } })
      expect(stockLedgerAggregate).toHaveBeenCalledWith({ _sum: { change: true }, where: { rawMaterialId: 'mat_1' } })
      expect(stockLedgerCreate).toHaveBeenCalledWith({
        data: {
          rawMaterialId: 'mat_1',
          change: 25,
          unit: 'meter',
          transactionType: 'ADJUSTMENT',
          balanceAfter: 125,
          unitCost: null,
          referenceType: null,
          referenceId: null,
          reason: 'cycle count',
          createdBy: 7,
        },
      })
      expect(result).toEqual({
        material: { id: 'mat_1', name: 'Fabric', sku: 'F-1' },
        entry: { id: 'ledger_1', rawMaterialId: 'mat_1', change: 25, balanceAfter: 125 },
        balanceAfter: 125,
      })
      expect(emitSpy).toHaveBeenCalledWith('inventory.stock.adjusted', {
        rawMaterialId: 'mat_1',
        change: 25,
        unit: 'meter',
        transactionType: 'ADJUSTMENT',
        balanceAfter: 125,
      })
    })

    test('throws NOT_FOUND when the material does not exist', async () => {
      rawMaterialFindUnique.mockResolvedValueOnce(null)
      await expect(
        adjustStock('mat_9', { change: 10, unit: 'meter', reason: 'x' })
      ).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' })
      expect(stockLedgerCreate).not.toHaveBeenCalled()
      expect(emitSpy).not.toHaveBeenCalled()
    })

    test('rejects changes that drive the stock balance negative', async () => {
      rawMaterialFindUnique.mockResolvedValueOnce({ id: 'mat_1' })
      stockLedgerAggregate.mockResolvedValueOnce({ _sum: { change: 4 } })
      await expect(
        adjustStock('mat_1', { change: -10, unit: 'meter', reason: 'issue' })
      ).rejects.toMatchObject({ statusCode: 409, code: 'INSUFFICIENT_STOCK' })
      expect(stockLedgerCreate).not.toHaveBeenCalled()
      expect(emitSpy).not.toHaveBeenCalled()
    })

    test('rejects a zero change', async () => {
      await expect(
        adjustStock('mat_1', { change: 0, unit: 'meter', reason: 'x' })
      ).rejects.toMatchObject({ statusCode: 400, code: 'VALIDATION_ERROR' })
      expect(stockLedgerAggregate).not.toHaveBeenCalled()
    })
  })

  describe('createSupplier', () => {
    test('creates the supplier and emits inventory.supplier.created', async () => {
      supplierCreate.mockResolvedValueOnce({ id: 'sup_1', name: 'Acme Textiles', supplierNumber: 'SUP-001' })

      const result = await createSupplier({ name: '  Acme Textiles  ', supplierNumber: 'SUP-001', status: 'ACTIVE', openingBalance: 0 }, 3)

      expect(supplierCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({
          name: 'Acme Textiles',
          supplierNumber: 'SUP-001',
          status: 'ACTIVE',
          createdBy: 3,
          openingBalance: 0,
        }),
      })
      expect(result).toEqual({ id: 'sup_1', name: 'Acme Textiles', supplierNumber: 'SUP-001' })
      expect(emitSpy).toHaveBeenCalledWith('inventory.supplier.created', { supplier: result })
    })

    test('rejects invalid input', async () => {
      await expect(createSupplier({ name: '', status: 'ACTIVE', openingBalance: 0 })).rejects.toMatchObject({ statusCode: 400, code: 'VALIDATION_ERROR' })
      expect(supplierCreate).not.toHaveBeenCalled()
    })

    test('maps duplicate supplier number to DUPLICATE_ENTRY', async () => {
      supplierCreate.mockRejectedValueOnce(Object.assign(new Error('dup'), { code: 'P2002', meta: { target: ['supplierNumber'] } }))
      await expect(createSupplier({ name: 'Dup', supplierNumber: 'EXISTS', status: 'ACTIVE', openingBalance: 0 })).rejects.toMatchObject({
        statusCode: 409,
        code: 'DUPLICATE_ENTRY',
      })
    })
  })

  describe('getSupplier', () => {
    test('returns the supplier', async () => {
      const supplier = { id: 'sup_1', name: 'Acme Textiles' }
      supplierFindUnique.mockResolvedValueOnce(supplier)
      expect(await getSupplier('sup_1')).toBe(supplier)
      expect(supplierFindUnique).toHaveBeenCalledWith({
        where: { id: 'sup_1' },
        include: {
          purchases: { orderBy: { invoiceDate: 'desc' } },
          supplierPayments: { orderBy: { paymentDate: 'desc' } },
        },
      })
    })

    test('throws NOT_FOUND when missing', async () => {
      supplierFindUnique.mockResolvedValueOnce(null)
      await expect(getSupplier('missing')).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' })
    })
  })

  describe('listSuppliers', () => {
    test('paginates and searches', async () => {
      supplierFindMany.mockResolvedValueOnce([])
      supplierCount.mockResolvedValueOnce(7)

      const result = await listSuppliers({ page: 2, pageSize: 15, search: 'acme', status: 'ACTIVE' })

      expect(supplierFindMany).toHaveBeenCalledWith({
        where: { name: { contains: 'acme', mode: 'insensitive' }, status: 'ACTIVE' },
        skip: 15,
        take: 15,
        orderBy: { name: 'asc' },
      })
      expect(supplierCount).toHaveBeenCalledWith({
        where: { name: { contains: 'acme', mode: 'insensitive' }, status: 'ACTIVE' },
      })
      expect(result.total).toBe(7)
      expect(result.totalPages).toBe(1)
    })
  })

  describe('updateSupplier', () => {
    test('applies changes and emits inventory.supplier.updated', async () => {
      const updated = { id: 'sup_1', name: 'Acme Global' }
      supplierUpdate.mockResolvedValueOnce(updated)

      const result = await updateSupplier('sup_1', { name: '  Acme Global  ' })

      expect(supplierUpdate).toHaveBeenCalledWith({
        where: { id: 'sup_1' },
        data: { name: 'Acme Global' },
      })
      expect(result).toEqual(updated)
      expect(emitSpy).toHaveBeenCalledWith('inventory.supplier.updated', { supplier: updated })
    })

    test('throws NOT_FOUND on P2025', async () => {
      supplierUpdate.mockRejectedValueOnce(Object.assign(new Error('missing'), { code: 'P2025' }))
      await expect(updateSupplier('missing', { name: 'X' })).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' })
    })
  })

  describe('deleteSupplier', () => {
    test('soft-deletes the supplier and emits inventory.supplier.deleted', async () => {
      const deleted = { id: 'sup_1', deletedAt: new Date() }
      supplierUpdate.mockResolvedValueOnce(deleted)

      const result = await deleteSupplier('sup_1')

      expect(supplierUpdate).toHaveBeenCalledWith({
        where: { id: 'sup_1' },
        data: expect.objectContaining({ deletedAt: expect.any(Date) }),
      })
      expect(result).toEqual(deleted)
      expect(emitSpy).toHaveBeenCalledWith('inventory.supplier.deleted', { id: 'sup_1' })
    })
  })

  describe('createPurchase', () => {
    test('creates purchase with items, stock ledger entries and emits inventory.purchase.created', async () => {
      purchaseCreate.mockResolvedValueOnce({ id: 'pur_1', supplierId: 'sup_1', invoiceNumber: 'INV-100' })
      purchaseItemCreate
        .mockResolvedValueOnce({ id: 'pi_1', purchaseId: 'pur_1', rawMaterialId: 'cma000000000000000000000002', quantity: 10, unit: 'meter', unitPrice: 45, lineTotal: 450 })
        .mockResolvedValueOnce({ id: 'pi_2', purchaseId: 'pur_1', rawMaterialId: 'cma000000000000000000000003', quantity: 4, unit: 'kg', unitPrice: 20, lineTotal: 80 })
      stockLedgerAggregate
        .mockResolvedValueOnce({ _sum: { change: 100 } })
        .mockResolvedValueOnce({ _sum: { change: 50 } })
      stockLedgerCreate
        .mockResolvedValueOnce({ id: 'ledger_1', balanceAfter: 110 })
        .mockResolvedValueOnce({ id: 'ledger_2', balanceAfter: 54 })
      rawMaterialUpdate.mockResolvedValueOnce({ id: 'mat_1' }).mockResolvedValueOnce({ id: 'mat_2' })
      purchaseUpdate.mockResolvedValueOnce({ id: 'pur_1', totalAmount: 530 })

      const result = await createPurchase(
        {
          supplierId: 'cma000000000000000000000001',
          invoiceNumber: 'INV-100',
          currency: 'NPR',
          discountAmount: 0,
          items: [
            { rawMaterialId: 'cma000000000000000000000002', quantity: 10, unit: 'meter', unitPrice: 45, lineTotal: 450 },
            { rawMaterialId: 'cma000000000000000000000003', quantity: 4, unit: 'kg', unitPrice: 20, lineTotal: 80 },
          ],
        },
        11
      )

      expect(result).toEqual({
        purchase: { id: 'pur_1', supplierId: 'sup_1', invoiceNumber: 'INV-100' },
        items: [
          { id: 'pi_1', purchaseId: 'pur_1', rawMaterialId: 'cma000000000000000000000002', quantity: 10, unit: 'meter', unitPrice: 45, lineTotal: 450 },
          { id: 'pi_2', purchaseId: 'pur_1', rawMaterialId: 'cma000000000000000000000003', quantity: 4, unit: 'kg', unitPrice: 20, lineTotal: 80 },
        ],
        total: 530,
      })
      expect(emitSpy).toHaveBeenCalledWith('inventory.purchase.created', {
        purchase: result.purchase,
        items: result.items,
        total: 530,
      })
    })

    test('rejects invalid input', async () => {
      await expect(
        createPurchase({ supplierId: 'sup_1', invoiceNumber: 'INV-200', currency: 'NPR', discountAmount: 0, items: [] })
      ).rejects.toMatchObject({ statusCode: 400, code: 'VALIDATION_ERROR' })
      expect(emitSpy).not.toHaveBeenCalled()
    })
  })

  describe('generateLowStockAlerts', () => {
    test('creates alerts for materials at or below reorder level and emits inventory.low.stock.alert', async () => {
      rawMaterialFindMany.mockResolvedValueOnce([
        { id: 'mat_1', name: 'Fabric A', reorderLevel: 20 },
        { id: 'mat_2', name: 'Fabric B', reorderLevel: 5 },
      ])
      stockLedgerAggregate
        .mockResolvedValueOnce({ _sum: { change: 10 } })
        .mockResolvedValueOnce({ _sum: { change: 50 } })
      lowStockAlertFindFirst.mockResolvedValueOnce(null)
      lowStockAlertCreate.mockResolvedValueOnce({ id: 'alert_1', rawMaterialId: 'mat_1' })

      const result = await generateLowStockAlerts()

      expect(result).toEqual([
        { alert: { id: 'alert_1', rawMaterialId: 'mat_1' }, rawMaterialId: 'mat_1', currentStock: 10, reorderLevel: 20 },
      ])
      expect(lowStockAlertCreate).toHaveBeenCalledWith({ data: { rawMaterialId: 'mat_1' } })
      expect(lowStockAlertCreate).toHaveBeenCalledTimes(1)
      expect(emitSpy).toHaveBeenCalledTimes(1)
      expect(emitSpy).toHaveBeenCalledWith('inventory.low.stock.alert', expect.objectContaining({ alert: { id: 'alert_1', rawMaterialId: 'mat_1' } }))
    })

    test('skips materials above their reorder level', async () => {
      rawMaterialFindMany.mockResolvedValueOnce([{ id: 'mat_2', name: 'Fabric B', reorderLevel: 5 }])
      stockLedgerAggregate.mockResolvedValueOnce({ _sum: { change: 50 } })

      const result = await generateLowStockAlerts()

      expect(result).toEqual([])
      expect(lowStockAlertCreate).not.toHaveBeenCalled()
      expect(emitSpy).not.toHaveBeenCalled()
    })

    test('skips materials with an existing unacknowledged alert', async () => {
      rawMaterialFindMany.mockResolvedValueOnce([{ id: 'mat_1', name: 'Fabric A', reorderLevel: 20 }])
      stockLedgerAggregate.mockResolvedValueOnce({ _sum: { change: 10 } })
      lowStockAlertFindFirst.mockResolvedValueOnce({ id: 'alert_existing', acknowledged: false })

      const result = await generateLowStockAlerts()

      expect(result).toEqual([])
      expect(lowStockAlertCreate).not.toHaveBeenCalled()
      expect(emitSpy).not.toHaveBeenCalled()
    })

    test('returns an empty list when there are no materials with reorder levels', async () => {
      rawMaterialFindMany.mockResolvedValueOnce([])
      expect(await generateLowStockAlerts()).toEqual([])
      expect(lowStockAlertCreate).not.toHaveBeenCalled()
    })
  })
})
