import { eventBus } from '../../../src/core/events'

/* ========================================================================
   Prisma client mock (one mock per model method)
   ======================================================================== */
const bomCreate = jest.fn()
const bomFindUnique = jest.fn()
const bomFindMany = jest.fn()
const bomCount = jest.fn()
const bomUpdate = jest.fn()

const finishedGoodProductFindUnique = jest.fn()

const workOrderCreate = jest.fn()
const workOrderFindUnique = jest.fn()
const workOrderFindMany = jest.fn()
const workOrderCount = jest.fn()
const workOrderUpdate = jest.fn()

const productionIssueCreate = jest.fn()

const productionCompletionCreate = jest.fn()
const productionCompletionAggregate = jest.fn()

const stockLedgerCreate = jest.fn()
const stockLedgerAggregate = jest.fn()

const prismaMock: any = {
  billOfMaterials: { create: bomCreate, findUnique: bomFindUnique, findMany: bomFindMany, count: bomCount, update: bomUpdate },
  finishedGoodProduct: { findUnique: finishedGoodProductFindUnique },
  workOrder: { create: workOrderCreate, findUnique: workOrderFindUnique, findMany: workOrderFindMany, count: workOrderCount, update: workOrderUpdate },
  productionIssue: { create: productionIssueCreate },
  productionCompletion: { create: productionCompletionCreate, aggregate: productionCompletionAggregate },
  stockLedger: { create: stockLedgerCreate, aggregate: stockLedgerAggregate },
}

jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => prismaMock),
}))

const emitSpy = jest.spyOn(eventBus, 'emit')

/* ========================================================================
   Imports (must come after jest.mock so the require is intercepted)
   ======================================================================== */
import {
  createBomService,
  getBomService,
  listBomsService,
  updateBomService,
} from '../services/bomService'
import {
  createWorkOrderService,
  getWorkOrderService,
  listWorkOrdersService,
  transitionWorkOrderService,
} from '../services/workOrderService'
import {
  issueMaterialService,
  completeProductionService,
} from '../services/productionService'
import { calculateNetRequirements } from '../services/mrpService'

/* Cuid-compatible ids (shared schemas validate ids with z.string().cuid()) */
const WO_ID = 'cj87kz9c0000000l6e3k4q9za'
const FG_ID = 'cj87kz9c0000000l6e3k4q9zb'
const BOM_ID = 'cj87kz9c0000000l6e3k4q9zc'
const MAT_ID = 'cj87kz9c0000000l6e3k4q9zd'

const baseWorkOrder = (overrides: any = {}) => ({
  id: WO_ID,
  finishedGoodId: FG_ID,
  finishedGoodName: 'Cotton Shirt',
  status: 'DRAFT',
  quantityPlanned: 100,
  quantityProduced: 0,
  ...overrides,
})

const baseBom = (overrides: any = {}) => ({
  id: BOM_ID,
  finishedGoodId: FG_ID,
  version: '1.0',
  yieldPercent: 100,
  scrapPercent: 0,
  status: 'ACTIVE',
  lines: [],
  ...overrides,
})

describe('manufacturingService', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    emitSpy.mockClear()
    bomCreate.mockResolvedValue({ id: BOM_ID, finishedGoodId: FG_ID, version: '1.0', lines: [] })
    bomFindUnique.mockResolvedValue(baseBom())
    bomFindMany.mockResolvedValue([])
    bomCount.mockResolvedValue(0)
    bomUpdate.mockResolvedValue({ id: BOM_ID })

    finishedGoodProductFindUnique.mockResolvedValue({ id: FG_ID, name: 'Cotton Shirt' })

    workOrderCreate.mockResolvedValue({ id: WO_ID, status: 'DRAFT' })
    workOrderFindUnique.mockResolvedValue(baseWorkOrder())
    workOrderFindMany.mockResolvedValue([])
    workOrderCount.mockResolvedValue(0)
    workOrderUpdate.mockResolvedValue({ id: WO_ID, status: 'MATERIAL_ISSUED' })

    productionIssueCreate.mockResolvedValue({ id: 'cj87kz9c0000000l6e3k4q9ze' })

    productionCompletionCreate.mockResolvedValue({ id: 'cj87kz9c0000000l6e3k4q9zf' })
    productionCompletionAggregate.mockResolvedValue({ _sum: { quantity: 0 } })

    stockLedgerCreate.mockResolvedValue({ id: 'cj87kz9c0000000l6e3k4q9zg' })
    stockLedgerAggregate.mockResolvedValue({ _sum: { change: 0 } })
  })

  afterAll(() => {
    emitSpy.mockRestore()
    eventBus.removeAllListeners()
  })

  /* ------------------------------------------------------------------ */
  describe('bomService', () => {
    test('createBomService validates input, creates BOM and emits bom.created', async () => {
      const result = await createBomService(
        {
          finishedGoodId: FG_ID,
          version: '2.0',
          yieldPercent: 98,
          scrapPercent: 2,
          lines: [{ rawMaterialId: MAT_ID, consumption: 2.5, unit: 'meter', scrapRate: 1 }],
        },
        3
      )
      expect(bomCreate).toHaveBeenCalledWith({
        data: {
          finishedGoodId: FG_ID,
          version: '2.0',
          yieldPercent: 98,
          scrapPercent: 2,
          notes: null,
          lines: {
            create: [{ rawMaterialId: MAT_ID, consumption: 2.5, unit: 'meter', scrapRate: 1, notes: null }],
          },
        },
        include: { lines: { include: { rawMaterial: true } } },
      })
      expect(result).toEqual({ id: BOM_ID, finishedGoodId: FG_ID, version: '1.0', lines: [] })
      expect(emitSpy).toHaveBeenCalledWith('bom.created', { bom: result, createdBy: 3 })
    })

    test('createBomService throws VALIDATION_ERROR on invalid input', async () => {
      await expect(createBomService({ finishedGoodId: FG_ID, lines: [] })).rejects.toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      })
    })

    test('getBomService returns the BOM', async () => {
      const bom = { id: BOM_ID, lines: [{ rawMaterial: { id: MAT_ID, name: 'Cotton' } }] }
      bomFindUnique.mockResolvedValue(bom)
      const result = await getBomService(BOM_ID)
      expect(result).toBe(bom)
    })

    test('listBomsService returns paginated result', async () => {
      bomFindMany.mockResolvedValue([{ id: BOM_ID }])
      bomCount.mockResolvedValue(25)
      const result = await listBomsService({ page: 2, pageSize: 10, search: 'shirt', finishedGoodId: FG_ID })
      expect(result.data).toEqual([{ id: BOM_ID }])
      expect(result.total).toBe(25)
      expect(result.page).toBe(2)
      expect(result.totalPages).toBe(3)
      expect(bomFindMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 10, take: 10 }))
      expect(bomCount).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ finishedGoodId: FG_ID }) })
      )
    })

    test('updateBomService applies changes and emits bom.updated', async () => {
      const updated = { id: BOM_ID, version: '2.1' }
      bomUpdate.mockResolvedValue(updated)
      const result = await updateBomService(BOM_ID, { version: '2.1', yieldPercent: 99 })
      expect(bomUpdate).toHaveBeenCalledWith({
        where: { id: BOM_ID },
        data: { version: '2.1', yieldPercent: 99 },
      })
      expect(result).toBe(updated)
      expect(emitSpy).toHaveBeenCalledWith('bom.updated', { id: BOM_ID, bom: updated })
    })
  })

  /* ------------------------------------------------------------------ */
  describe('workOrderService', () => {
    test('createWorkOrderService validates, creates order and emits workOrder.created', async () => {
      const result = await createWorkOrderService({ finishedGoodId: FG_ID, quantityPlanned: 100, notes: '  Q1 batch  ' })
      expect(finishedGoodProductFindUnique).toHaveBeenCalledWith({ where: { id: FG_ID }, select: { id: true, name: true } })
      expect(workOrderCreate).toHaveBeenCalledWith({
        data: {
          finishedGoodId: FG_ID, finishedGoodName: 'Cotton Shirt', quantityPlanned: 100,
          quantityProduced: 0, status: 'DRAFT', notes: 'Q1 batch',
        },
      })
      expect(result).toEqual({ id: WO_ID, status: 'DRAFT' })
      expect(emitSpy).toHaveBeenCalledWith('workOrder.created', { workOrder: result })
    })

    test('createWorkOrderService throws VALIDATION_ERROR on invalid input', async () => {
      await expect(createWorkOrderService({ finishedGoodId: FG_ID, quantityPlanned: 0 })).rejects.toMatchObject({
        statusCode: 400, code: 'VALIDATION_ERROR',
      })
    })

    test('getWorkOrderService returns the work order', async () => {
      const order = { id: WO_ID }
      workOrderFindUnique.mockResolvedValue(order)
      const result = await getWorkOrderService(WO_ID)
      expect(result).toBe(order)
    })

    test('listWorkOrdersService returns paginated result', async () => {
      workOrderFindMany.mockResolvedValue([{ id: WO_ID }])
      workOrderCount.mockResolvedValue(7)
      const result = await listWorkOrdersService({ page: 2, pageSize: 5, status: 'IN_PROGRESS' })
      expect(result.data).toEqual([{ id: WO_ID }])
      expect(result.total).toBe(7)
      expect(result.page).toBe(2)
      expect(result.totalPages).toBe(2)
      expect(workOrderFindMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 5, take: 5 }))
      expect(workOrderCount).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ status: 'IN_PROGRESS' }) }))
    })

    test.each([
      ['DRAFT', 'MATERIAL_ISSUED', true],
      ['DRAFT', 'IN_PROGRESS', true],
      ['DRAFT', 'CANCELLED', true],
      ['MATERIAL_ISSUED', 'IN_PROGRESS', true],
      ['MATERIAL_ISSUED', 'CANCELLED', true],
      ['IN_PROGRESS', 'COMPLETED', true],
      ['IN_PROGRESS', 'CANCELLED', true],
      ['COMPLETED', 'IN_PROGRESS', false],
      ['COMPLETED', 'CANCELLED', false],
      ['CANCELLED', 'MATERIAL_ISSUED', false],
    ] as const)('transition %s -> %s is %s', async (from, to, allowed) => {
      workOrderFindUnique.mockResolvedValue(baseWorkOrder({ status: from as any }))
      if (allowed) {
        workOrderUpdate.mockResolvedValue({ id: WO_ID, status: to })
        await transitionWorkOrderService(WO_ID, to as any)
        expect(workOrderUpdate).toHaveBeenCalledWith({
          where: { id: WO_ID },
          data: expect.objectContaining({ status: to }),
        })
        expect(emitSpy).toHaveBeenCalledWith('workOrder.statusChanged', expect.objectContaining({ from, to }))
      } else {
        await expect(transitionWorkOrderService(WO_ID, to as any)).rejects.toMatchObject({
          statusCode: 409, code: 'INVALID_STATE_TRANSITION',
        })
        expect(workOrderUpdate).not.toHaveBeenCalled()
      }
    })

    test('transition to COMPLETED emits workOrder.completed', async () => {
      workOrderFindUnique.mockResolvedValue(baseWorkOrder({ status: 'IN_PROGRESS' }))
      workOrderUpdate.mockResolvedValue({ id: WO_ID, status: 'COMPLETED' })
      await transitionWorkOrderService(WO_ID, 'COMPLETED')
      expect(emitSpy).toHaveBeenCalledWith('workOrder.completed', expect.anything())
    })

    test('transition to CANCELLED emits workOrder.cancelled', async () => {
      workOrderFindUnique.mockResolvedValue(baseWorkOrder({ status: 'IN_PROGRESS' }))
      workOrderUpdate.mockResolvedValue({ id: WO_ID, status: 'CANCELLED' })
      await transitionWorkOrderService(WO_ID, 'CANCELLED')
      expect(emitSpy).toHaveBeenCalledWith('workOrder.cancelled', expect.anything())
    })
  })

  /* ------------------------------------------------------------------ */
  describe('productionService - issueMaterialService', () => {
    const issueInput = {
      workOrderId: WO_ID,
      rawMaterialId: MAT_ID,
      quantity: 12,
      unit: 'meter',
    }

    test('issues material, deducts stock ledger, transitions DRAFT->MATERIAL_ISSUED, emits material.issued', async () => {
      workOrderFindUnique.mockResolvedValue(baseWorkOrder({ status: 'DRAFT' }))
      stockLedgerAggregate.mockResolvedValue({ _sum: { change: 50 } })
      const result = await issueMaterialService(issueInput, 3)
      expect(productionIssueCreate).toHaveBeenCalledWith({
        data: { ...issueInput, issuedBy: 3, bomConsumption: null, notes: null },
      })
      expect(stockLedgerCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({
          rawMaterialId: MAT_ID, change: -12, unit: 'meter',
          transactionType: 'PRODUCTION_ISSUE', balanceAfter: 38,
          referenceType: 'WORK_ORDER', referenceId: WO_ID, createdBy: 3,
        }),
      })
      expect(workOrderUpdate).toHaveBeenCalledWith({
        where: { id: WO_ID },
        data: expect.objectContaining({ status: 'MATERIAL_ISSUED' }),
      })
      expect(result).toEqual({ id: 'cj87kz9c0000000l6e3k4q9ze' })
      expect(emitSpy).toHaveBeenCalledWith('material.issued', {
        workOrderId: WO_ID, rawMaterialId: MAT_ID, quantity: 12, issuedBy: 3,
      })
    })

    test('throws INSUFFICIENT_STOCK when on-hand is below required', async () => {
      workOrderFindUnique.mockResolvedValue(baseWorkOrder({ status: 'DRAFT' }))
      stockLedgerAggregate.mockResolvedValue({ _sum: { change: 5 } })
      await expect(issueMaterialService(issueInput)).rejects.toMatchObject({
        statusCode: 409, code: 'INSUFFICIENT_STOCK',
      })
      expect(productionIssueCreate).not.toHaveBeenCalled()
      expect(stockLedgerCreate).not.toHaveBeenCalled()
    })

    test('throws INVALID_STATE_TRANSITION when work order is COMPLETED', async () => {
      workOrderFindUnique.mockResolvedValue(baseWorkOrder({ status: 'COMPLETED' }))
      await expect(issueMaterialService(issueInput)).rejects.toMatchObject({
        statusCode: 409, code: 'INVALID_STATE_TRANSITION',
      })
    })

    test('does not re-transition when work order is already MATERIAL_ISSUED', async () => {
      workOrderFindUnique.mockResolvedValue(baseWorkOrder({ status: 'MATERIAL_ISSUED' }))
      stockLedgerAggregate.mockResolvedValue({ _sum: { change: 50 } })
      await issueMaterialService(issueInput)
      expect(workOrderUpdate).not.toHaveBeenCalled()
    })
  })

  /* ------------------------------------------------------------------ */
  describe('productionService - completeProductionService', () => {
    const completionInput = {
      workOrderId: WO_ID,
      finishedGoodId: FG_ID,
      quantity: 100,
      unit: 'pcs',
    }

    test('completes production, transitions to IN_PROGRESS, emits production.completed', async () => {
      workOrderFindUnique.mockResolvedValue(baseWorkOrder({ status: 'MATERIAL_ISSUED', quantityPlanned: 200 }))
      productionCompletionAggregate.mockResolvedValue({ _sum: { quantity: 100 } })
      workOrderUpdate.mockResolvedValue({ id: WO_ID, status: 'IN_PROGRESS' })
      const result = await completeProductionService(completionInput, 4)
      expect(productionCompletionCreate).toHaveBeenCalledWith({
        data: { ...completionInput, completedBy: 4, notes: null },
      })
      expect(workOrderUpdate).toHaveBeenCalledWith({
        where: { id: WO_ID },
        data: expect.objectContaining({ status: 'IN_PROGRESS' }),
      })
      expect(result).toEqual({ id: 'cj87kz9c0000000l6e3k4q9zf' })
      expect(emitSpy).toHaveBeenCalledWith('production.completed', {
        workOrderId: WO_ID, finishedGoodId: FG_ID, quantity: 100, completedBy: 4, totalCompleted: 100,
      })
    })

    test('throws INVALID_STATE_TRANSITION when work order is DRAFT', async () => {
      workOrderFindUnique.mockResolvedValue(baseWorkOrder({ status: 'DRAFT' }))
      await expect(completeProductionService(completionInput)).rejects.toMatchObject({
        statusCode: 409, code: 'INVALID_STATE_TRANSITION',
      })
    })
  })

  /* ------------------------------------------------------------------ */
  describe('mrpService - calculateNetRequirements', () => {
    test('computes net requirements accounting for on-hand stock, yield and scrap', async () => {
      const bom = baseBom({
        yieldPercent: 90,
        scrapPercent: 0,
        lines: [{ rawMaterialId: MAT_ID, consumption: 2, unit: 'meter', scrapRate: 10, rawMaterial: { id: MAT_ID, name: 'Cotton Fabric' } }],
      })
      bomFindUnique.mockResolvedValue(bom)
      stockLedgerAggregate.mockResolvedValue({ _sum: { change: 100 } })

      const result = await calculateNetRequirements({ finishedGoodId: FG_ID, quantityNeeded: 50, bomId: BOM_ID })
      expect(result.bomId).toBe(BOM_ID)
      // gross = 50 * 2 * (1 + 10/100) / (90/100) = 110 / 0.9 = 122.2222
      // net   = max(0, 122.2222 - 100) = 22.2222
      expect(result.requirements[0]).toMatchObject({
        rawMaterialId: MAT_ID, consumption: 2, grossRequired: 122.2222, onHand: 100, netRequired: 22.2222,
      })
    })

    test('throws NOT_FOUND when no active BOM exists', async () => {
      bomFindMany.mockResolvedValue([])
      await expect(calculateNetRequirements({ finishedGoodId: FG_ID, quantityNeeded: 10 })).rejects.toMatchObject({
        statusCode: 404, code: 'NOT_FOUND',
      })
    })
  })
})
