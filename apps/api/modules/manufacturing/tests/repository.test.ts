import { AppError } from '../../../src/core/errors'

/* ========================================================================
   Prisma client mocks (one mock per model method)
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

const workOrderOperationCreate = jest.fn()
const workOrderOperationFindUnique = jest.fn()
const workOrderOperationFindMany = jest.fn()
const workOrderOperationUpdate = jest.fn()

const productionIssueCreate = jest.fn()
const productionIssueFindUnique = jest.fn()
const productionIssueFindMany = jest.fn()
const productionIssueCount = jest.fn()
const productionIssueAggregate = jest.fn()

const productionCompletionCreate = jest.fn()
const productionCompletionFindUnique = jest.fn()
const productionCompletionFindMany = jest.fn()
const productionCompletionCount = jest.fn()
const productionCompletionAggregate = jest.fn()

jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => ({
    billOfMaterials: {
      create: (...args: unknown[]) => bomCreate(...args),
      findUnique: (...args: unknown[]) => bomFindUnique(...args),
      findMany: (...args: unknown[]) => bomFindMany(...args),
      count: (...args: unknown[]) => bomCount(...args),
      update: (...args: unknown[]) => bomUpdate(...args),
    },
    finishedGoodProduct: {
      findUnique: (...args: unknown[]) => finishedGoodProductFindUnique(...args),
    },
    workOrder: {
      create: (...args: unknown[]) => workOrderCreate(...args),
      findUnique: (...args: unknown[]) => workOrderFindUnique(...args),
      findMany: (...args: unknown[]) => workOrderFindMany(...args),
      count: (...args: unknown[]) => workOrderCount(...args),
      update: (...args: unknown[]) => workOrderUpdate(...args),
    },
    workOrderOperation: {
      create: (...args: unknown[]) => workOrderOperationCreate(...args),
      findUnique: (...args: unknown[]) => workOrderOperationFindUnique(...args),
      findMany: (...args: unknown[]) => workOrderOperationFindMany(...args),
      update: (...args: unknown[]) => workOrderOperationUpdate(...args),
    },
    productionIssue: {
      create: (...args: unknown[]) => productionIssueCreate(...args),
      findUnique: (...args: unknown[]) => productionIssueFindUnique(...args),
      findMany: (...args: unknown[]) => productionIssueFindMany(...args),
      count: (...args: unknown[]) => productionIssueCount(...args),
      aggregate: (...args: unknown[]) => productionIssueAggregate(...args),
    },
    productionCompletion: {
      create: (...args: unknown[]) => productionCompletionCreate(...args),
      findUnique: (...args: unknown[]) => productionCompletionFindUnique(...args),
      findMany: (...args: unknown[]) => productionCompletionFindMany(...args),
      count: (...args: unknown[]) => productionCompletionCount(...args),
      aggregate: (...args: unknown[]) => productionCompletionAggregate(...args),
    },
  })),
}))

/* ========================================================================
   Imports (must come after jest.mock so the require is intercepted)
   ======================================================================== */

import { prisma } from '../repositories/bomRepository'

import {
  createBom,
  getBom,
  listBoms,
  countBoms,
  updateBom,
} from '../repositories/bomRepository'
import {
  createWorkOrder,
  getWorkOrder,
  listWorkOrders,
  countWorkOrders,
  updateWorkOrder,
  transitionWorkOrderStatus,
} from '../repositories/workOrderRepository'
import {
  createWorkOrderOperation,
  getWorkOrderOperation,
  listWorkOrderOperations,
  updateWorkOrderOperation,
} from '../repositories/workOrderOperationRepository'
import {
  createProductionIssue,
  getProductionIssue,
  listProductionIssues,
  countProductionIssues,
  getTotalIssuedQuantity,
} from '../repositories/productionIssueRepository'
import {
  createProductionCompletion,
  getProductionCompletion,
  listProductionCompletions,
  countProductionCompletions,
  getTotalCompletedQuantity,
} from '../repositories/productionCompletionRepository'

describe('bomRepository', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  test('createBom creates a BOM with its lines', async () => {
    const created = {
      id: 'bom_1',
      finishedGoodId: 'fg_1',
      version: '2.0',
      lines: [],
    }
    bomCreate.mockResolvedValueOnce(created)

    const result = await createBom({
      finishedGoodId: 'fg_1',
      version: '2.0',
      yieldPercent: 98,
      scrapPercent: 2,
      notes: '  trial run  ',
      lines: [
        { rawMaterialId: 'mat_1', consumption: 2.5, unit: 'meter', scrapRate: 1 },
        { rawMaterialId: 'mat_2', consumption: 1, unit: 'kg' },
      ],
    })

    expect(bomCreate).toHaveBeenCalledWith({
      data: {
        finishedGoodId: 'fg_1',
        version: '2.0',
        yieldPercent: 98,
        scrapPercent: 2,
        notes: 'trial run',
        lines: {
          create: [
            { rawMaterialId: 'mat_1', consumption: 2.5, unit: 'meter', scrapRate: 1, notes: null },
            { rawMaterialId: 'mat_2', consumption: 1, unit: 'kg', scrapRate: 0, notes: null },
          ],
        },
      },
      include: { lines: { include: { rawMaterial: true } } },
    })
    expect(result).toBe(created)
  })

  test('createBom applies defaults when optional fields are omitted', async () => {
    bomCreate.mockResolvedValueOnce({ id: 'bom_1' })

    await createBom({ finishedGoodId: 'fg_1', lines: [{ rawMaterialId: 'mat_1', consumption: 1, unit: 'pcs' }] })

    expect(bomCreate).toHaveBeenCalledWith({
      data: {
        finishedGoodId: 'fg_1',
        version: '1.0',
        yieldPercent: 100,
        scrapPercent: 0,
        notes: null,
        lines: { create: [{ rawMaterialId: 'mat_1', consumption: 1, unit: 'pcs', scrapRate: 0, notes: null }] },
      },
      include: { lines: { include: { rawMaterial: true } } },
    })
  })

  test('createBom maps duplicate BOM version to DUPLICATE_ENTRY (P2002)', async () => {
    bomCreate.mockRejectedValueOnce(
      Object.assign(new Error('Unique constraint'), { code: 'P2002', meta: { target: ['finishedGoodId', 'version'] } })
    )

    await expect(createBom({ finishedGoodId: 'fg_1', version: '1.0', lines: [] })).rejects.toMatchObject({
      statusCode: 409,
      code: 'DUPLICATE_ENTRY',
      message: 'A BOM with this version already exists for this finished good',
    })
  })

  test('getBom returns BOM with lines and raw materials', async () => {
    const bom = { id: 'bom_1', lines: [{ rawMaterial: { id: 'mat_1', name: 'Cotton' } }] }
    bomFindUnique.mockResolvedValueOnce(bom)

    const result = await getBom('bom_1')

    expect(bomFindUnique).toHaveBeenCalledWith({
      where: { id: 'bom_1' },
      include: {
        lines: { include: { rawMaterial: true }, orderBy: { id: 'asc' } },
      },
    })
    expect(result).toBe(bom)
  })

  test('getBom throws NOT_FOUND when missing', async () => {
    bomFindUnique.mockResolvedValueOnce(null)
    await expect(getBom('missing')).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'BOM not found',
    })
  })

  test('listBoms applies filters, pagination and ordering', async () => {
    bomFindMany.mockResolvedValueOnce([])

    await listBoms({ skip: 5, take: 10, search: 'shirt', finishedGoodId: 'fg_1', status: 'ACTIVE' })

    expect(bomFindMany).toHaveBeenCalledWith({
      where: {
        OR: [{ finishedGood: { name: { contains: 'shirt', mode: 'insensitive' } } }],
        finishedGoodId: 'fg_1',
        status: 'ACTIVE',
      },
      skip: 5,
      take: 10,
      orderBy: { createdAt: 'desc' },
      include: { lines: { include: { rawMaterial: true } } },
    })
  })

  test('listBoms defaults skip, take and no filters', async () => {
    bomFindMany.mockResolvedValueOnce([])
    await listBoms()
    expect(bomFindMany).toHaveBeenCalledWith({
      where: {},
      skip: 0,
      take: 20,
      orderBy: { createdAt: 'desc' },
      include: { lines: { include: { rawMaterial: true } } },
    })
  })

  test('countBoms applies where filters', async () => {
    bomCount.mockResolvedValueOnce(4)
    expect(await countBoms({ search: 'shirt', status: 'DRAFT' })).toBe(4)
    expect(bomCount).toHaveBeenCalledWith({
      where: {
        OR: [{ finishedGood: { name: { contains: 'shirt', mode: 'insensitive' } } }],
        status: 'DRAFT',
      },
    })
  })

  test('updateBom applies changes', async () => {
    const updated = { id: 'bom_1', version: '2.1' }
    bomUpdate.mockResolvedValueOnce(updated)
    const result = await updateBom('bom_1', { version: '2.1', yieldPercent: 99 })
    expect(bomUpdate).toHaveBeenCalledWith({
      where: { id: 'bom_1' },
      data: { version: '2.1', yieldPercent: 99 },
    })
    expect(result).toBe(updated)
  })

  test('updateBom throws NOT_FOUND on missing record (P2025)', async () => {
    bomUpdate.mockRejectedValueOnce(Object.assign(new Error('Not found'), { code: 'P2025' }))
    await expect(updateBom('missing', { version: '2.1' })).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'BOM not found',
    })
  })

  test('updateBom maps duplicate version to DUPLICATE_ENTRY (P2002)', async () => {
    bomUpdate.mockRejectedValueOnce(Object.assign(new Error('Unique constraint'), { code: 'P2002' }))
    await expect(updateBom('bom_1', { version: '1.0' })).rejects.toMatchObject({
      statusCode: 409,
      code: 'DUPLICATE_ENTRY',
    })
  })
})

describe('workOrderRepository', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  test('createWorkOrder resolves finished good name and creates the order', async () => {
    finishedGoodProductFindUnique.mockResolvedValueOnce({ id: 'fg_1', name: 'Cotton Shirt' })
    workOrderCreate.mockResolvedValueOnce({ id: 'wo_1', finishedGoodName: 'Cotton Shirt' })

    const result = await createWorkOrder({ finishedGoodId: 'fg_1', quantityPlanned: 100, notes: '  Q1 batch  ' })

    expect(finishedGoodProductFindUnique).toHaveBeenCalledWith({
      where: { id: 'fg_1' },
      select: { id: true, name: true },
    })
    expect(workOrderCreate).toHaveBeenCalledWith({
      data: {
        finishedGoodId: 'fg_1',
        finishedGoodName: 'Cotton Shirt',
        quantityPlanned: 100,
        quantityProduced: 0,
        status: 'DRAFT',
        notes: 'Q1 batch',
      },
    })
    expect(result).toEqual({ id: 'wo_1', finishedGoodName: 'Cotton Shirt' })
  })

  test('createWorkOrder throws NOT_FOUND when finished good is missing', async () => {
    finishedGoodProductFindUnique.mockResolvedValueOnce(null)
    await expect(createWorkOrder({ finishedGoodId: 'missing', quantityPlanned: 10 })).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'Finished good not found',
    })
    expect(workOrderCreate).not.toHaveBeenCalled()
  })

  test('getWorkOrder returns order with issues, completions and operations', async () => {
    const order = { id: 'wo_1' }
    workOrderFindUnique.mockResolvedValueOnce(order)

    const result = await getWorkOrder('wo_1')

    expect(workOrderFindUnique).toHaveBeenCalledWith({
      where: { id: 'wo_1' },
      include: {
        issues: { include: { rawMaterial: true } },
        completions: { include: { finishedGood: true } },
        operations: { orderBy: { createdAt: 'asc' } },
      },
    })
    expect(result).toBe(order)
  })

  test('getWorkOrder throws NOT_FOUND when missing', async () => {
    workOrderFindUnique.mockResolvedValueOnce(null)
    await expect(getWorkOrder('missing')).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'Work order not found',
    })
  })

  test('listWorkOrders filters, paginates and orders', async () => {
    workOrderFindMany.mockResolvedValueOnce([])
    await listWorkOrders({ skip: 0, take: 15, finishedGoodId: 'fg_1', status: 'IN_PROGRESS' })

    expect(workOrderFindMany).toHaveBeenCalledWith({
      where: { finishedGoodId: 'fg_1', status: 'IN_PROGRESS' },
      skip: 0,
      take: 15,
      orderBy: { createdAt: 'desc' },
      include: {
        issues: true,
        completions: true,
        operations: { orderBy: { createdAt: 'asc' } },
      },
    })
  })

  test('countWorkOrders applies filters', async () => {
    workOrderCount.mockResolvedValueOnce(2)
    expect(await countWorkOrders({ status: 'COMPLETED' })).toBe(2)
    expect(workOrderCount).toHaveBeenCalledWith({ where: { status: 'COMPLETED' } })
  })

  test('updateWorkOrder applies changes', async () => {
    workOrderUpdate.mockResolvedValueOnce({ id: 'wo_1', notes: 'updated' })
    const result = await updateWorkOrder('wo_1', { quantityPlanned: 120, notes: 'updated' })
    expect(workOrderUpdate).toHaveBeenCalledWith({
      where: { id: 'wo_1' },
      data: { quantityPlanned: 120, notes: 'updated' },
    })
    expect(result).toEqual({ id: 'wo_1', notes: 'updated' })
  })

  test('updateWorkOrder throws NOT_FOUND on missing record (P2025)', async () => {
    workOrderUpdate.mockRejectedValueOnce(Object.assign(new Error('Not found'), { code: 'P2025' }))
    await expect(updateWorkOrder('missing', { notes: 'x' })).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'Work order not found',
    })
  })

  test.each([
    ['MATERIAL_ISSUED', 'issuedAt'],
    ['IN_PROGRESS', 'startedAt'],
    ['COMPLETED', 'completedAt'],
    ['CANCELLED', 'cancelledAt'],
  ] as const)('transitionWorkOrderStatus sets %s and %s', async (status, field) => {
    workOrderUpdate.mockResolvedValueOnce({ id: 'wo_1', status })
    await transitionWorkOrderStatus('wo_1', status as any)
    expect(workOrderUpdate).toHaveBeenCalledWith({
      where: { id: 'wo_1' },
      data: { status, [field]: expect.any(Date) },
    })
  })

  test('transitionWorkOrderStatus for DRAFT sets only the status', async () => {
    workOrderUpdate.mockResolvedValueOnce({ id: 'wo_1', status: 'DRAFT' })
    await transitionWorkOrderStatus('wo_1', 'DRAFT')
    expect(workOrderUpdate).toHaveBeenCalledWith({ where: { id: 'wo_1' }, data: { status: 'DRAFT' } })
  })

  test('transitionWorkOrderStatus throws NOT_FOUND on missing record (P2025)', async () => {
    workOrderUpdate.mockRejectedValueOnce(Object.assign(new Error('Not found'), { code: 'P2025' }))
    await expect(transitionWorkOrderStatus('missing', 'COMPLETED')).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'Work order not found',
    })
  })
})

describe('workOrderOperationRepository', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  test('createWorkOrderOperation defaults status to PENDING', async () => {
    workOrderOperationCreate.mockResolvedValueOnce({ id: 'op_1', status: 'PENDING' })

    const result = await createWorkOrderOperation({
      workOrderId: 'wo_1',
      operationType: 'cutting',
      plannedHours: 8,
    })

    expect(workOrderOperationCreate).toHaveBeenCalledWith({
      data: {
        workOrderId: 'wo_1',
        operationType: 'cutting',
        plannedHours: 8,
        actualHours: null,
        operatorName: null,
        status: 'PENDING',
        startedAt: null,
        completedAt: null,
        notes: null,
      },
    })
    expect(result).toEqual({ id: 'op_1', status: 'PENDING' })
  })

  test('getWorkOrderOperation returns the operation', async () => {
    const operation = { id: 'op_1' }
    workOrderOperationFindUnique.mockResolvedValueOnce(operation)
    const result = await getWorkOrderOperation('op_1')
    expect(workOrderOperationFindUnique).toHaveBeenCalledWith({ where: { id: 'op_1' } })
    expect(result).toBe(operation)
  })

  test('getWorkOrderOperation throws NOT_FOUND when missing', async () => {
    workOrderOperationFindUnique.mockResolvedValueOnce(null)
    await expect(getWorkOrderOperation('missing')).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'Work order operation not found',
    })
  })

  test('listWorkOrderOperations lists operations for a work order ordered by createdAt', async () => {
    workOrderOperationFindMany.mockResolvedValueOnce([])
    await listWorkOrderOperations('wo_1', { skip: 0, take: 10 })
    expect(workOrderOperationFindMany).toHaveBeenCalledWith({
      where: { workOrderId: 'wo_1' },
      skip: 0,
      take: 10,
      orderBy: { createdAt: 'asc' },
    })
  })

  test('updateWorkOrderOperation completes the operation and stamps completedAt', async () => {
    const updated = { id: 'op_1', status: 'COMPLETED' }
    workOrderOperationUpdate.mockResolvedValueOnce(updated)
    const result = await updateWorkOrderOperation('op_1', { status: 'COMPLETED', actualHours: 7.5 })
    expect(workOrderOperationUpdate).toHaveBeenCalledWith({
      where: { id: 'op_1' },
      data: {
        actualHours: 7.5,
        status: 'COMPLETED',
        completedAt: expect.any(Date),
      },
    })
    expect(result).toBe(updated)
  })

  test('updateWorkOrderOperation uses an explicitly provided completedAt', async () => {
    const completedAt = new Date('2026-01-05T10:00:00Z')
    workOrderOperationUpdate.mockResolvedValueOnce({ id: 'op_1' })
    await updateWorkOrderOperation('op_1', { status: 'COMPLETED', completedAt })
    expect(workOrderOperationUpdate).toHaveBeenCalledWith({
      where: { id: 'op_1' },
      data: { status: 'COMPLETED', completedAt },
    })
  })

  test('updateWorkOrderOperation throws NOT_FOUND on missing record (P2025)', async () => {
    workOrderOperationUpdate.mockRejectedValueOnce(Object.assign(new Error('Not found'), { code: 'P2025' }))
    await expect(updateWorkOrderOperation('missing', { status: 'COMPLETED' })).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'Work order operation not found',
    })
  })
})

describe('productionIssueRepository', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  test('createProductionIssue creates an issue line', async () => {
    const created = { id: 'pi_1', workOrderId: 'wo_1', rawMaterialId: 'mat_1', quantity: 12 }
    productionIssueCreate.mockResolvedValueOnce(created)

    const result = await createProductionIssue({
      workOrderId: 'wo_1',
      rawMaterialId: 'mat_1',
      quantity: 12,
      unit: 'meter',
      bomConsumption: 10,
      notes: '  issue note  ',
      issuedBy: 3,
    })

    expect(productionIssueCreate).toHaveBeenCalledWith({
      data: {
        workOrderId: 'wo_1',
        rawMaterialId: 'mat_1',
        quantity: 12,
        unit: 'meter',
        bomConsumption: 10,
        notes: 'issue note',
        issuedBy: 3,
      },
    })
    expect(result).toBe(created)
  })

  test('getProductionIssue returns issue with raw material', async () => {
    const issue = { id: 'pi_1', rawMaterial: { id: 'mat_1', name: 'Fabric' } }
    productionIssueFindUnique.mockResolvedValueOnce(issue)
    const result = await getProductionIssue('pi_1')
    expect(productionIssueFindUnique).toHaveBeenCalledWith({
      where: { id: 'pi_1' },
      include: { rawMaterial: true },
    })
    expect(result).toBe(issue)
  })

  test('getProductionIssue throws NOT_FOUND when missing', async () => {
    productionIssueFindUnique.mockResolvedValueOnce(null)
    await expect(getProductionIssue('missing')).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'Production issue not found',
    })
  })

  test('listProductionIssues lists issues for a work order', async () => {
    productionIssueFindMany.mockResolvedValueOnce([])
    await listProductionIssues('wo_1', { skip: 1, take: 5 })
    expect(productionIssueFindMany).toHaveBeenCalledWith({
      where: { workOrderId: 'wo_1' },
      skip: 1,
      take: 5,
      orderBy: { issuedAt: 'desc' },
      include: { rawMaterial: true },
    })
  })

  test('countProductionIssues counts issues for a work order', async () => {
    productionIssueCount.mockResolvedValueOnce(7)
    expect(await countProductionIssues('wo_1')).toBe(7)
    expect(productionIssueCount).toHaveBeenCalledWith({ where: { workOrderId: 'wo_1' } })
  })

  test('getTotalIssuedQuantity sums issued quantities', async () => {
    productionIssueAggregate.mockResolvedValueOnce({ _sum: { quantity: 42 } })
    expect(await getTotalIssuedQuantity('wo_1')).toBe(42)
    expect(productionIssueAggregate).toHaveBeenCalledWith({
      _sum: { quantity: true },
      where: { workOrderId: 'wo_1' },
    })
  })

  test('getTotalIssuedQuantity can filter by raw material and returns zero when empty', async () => {
    productionIssueAggregate.mockResolvedValueOnce({ _sum: { quantity: null } })
    expect(await getTotalIssuedQuantity('wo_1', 'mat_1')).toBe(0)
    expect(productionIssueAggregate).toHaveBeenCalledWith({
      _sum: { quantity: true },
      where: { workOrderId: 'wo_1', rawMaterialId: 'mat_1' },
    })
  })
})

describe('productionCompletionRepository', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  test('createProductionCompletion creates a completion line', async () => {
    const created = { id: 'pc_1', workOrderId: 'wo_1', finishedGoodId: 'fg_1', quantity: 50 }
    productionCompletionCreate.mockResolvedValueOnce(created)

    const result = await createProductionCompletion({
      workOrderId: 'wo_1',
      finishedGoodId: 'fg_1',
      quantity: 50,
      unit: 'pcs',
      notes: '  completion note  ',
      completedBy: 4,
    })

    expect(productionCompletionCreate).toHaveBeenCalledWith({
      data: {
        workOrderId: 'wo_1',
        finishedGoodId: 'fg_1',
        quantity: 50,
        unit: 'pcs',
        notes: 'completion note',
        completedBy: 4,
      },
    })
    expect(result).toBe(created)
  })

  test('getProductionCompletion returns completion with finished good', async () => {
    const completion = { id: 'pc_1', finishedGood: { id: 'fg_1', name: 'Cotton Shirt' } }
    productionCompletionFindUnique.mockResolvedValueOnce(completion)
    const result = await getProductionCompletion('pc_1')
    expect(productionCompletionFindUnique).toHaveBeenCalledWith({
      where: { id: 'pc_1' },
      include: { finishedGood: true },
    })
    expect(result).toBe(completion)
  })

  test('getProductionCompletion throws NOT_FOUND when missing', async () => {
    productionCompletionFindUnique.mockResolvedValueOnce(null)
    await expect(getProductionCompletion('missing')).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'Production completion not found',
    })
  })

  test('listProductionCompletions lists completions for a work order', async () => {
    productionCompletionFindMany.mockResolvedValueOnce([])
    await listProductionCompletions('wo_1', { skip: 0, take: 10 })
    expect(productionCompletionFindMany).toHaveBeenCalledWith({
      where: { workOrderId: 'wo_1' },
      skip: 0,
      take: 10,
      orderBy: { completedAt: 'desc' },
      include: { finishedGood: true },
    })
  })

  test('countProductionCompletions counts completions for a work order', async () => {
    productionCompletionCount.mockResolvedValueOnce(3)
    expect(await countProductionCompletions('wo_1')).toBe(3)
    expect(productionCompletionCount).toHaveBeenCalledWith({ where: { workOrderId: 'wo_1' } })
  })

  test('getTotalCompletedQuantity sums completed quantities', async () => {
    productionCompletionAggregate.mockResolvedValueOnce({ _sum: { quantity: 110 } })
    expect(await getTotalCompletedQuantity('wo_1')).toBe(110)
    expect(productionCompletionAggregate).toHaveBeenCalledWith({
      _sum: { quantity: true },
      where: { workOrderId: 'wo_1' },
    })
  })

  test('getTotalCompletedQuantity returns zero when there are no completions', async () => {
    productionCompletionAggregate.mockResolvedValueOnce({ _sum: { quantity: null } })
    expect(await getTotalCompletedQuantity('wo_1')).toBe(0)
  })
})

describe('repository sanity checks', () => {
  test('prisma client is exported from repositories', () => {
    expect(prisma).toBeDefined()
    expect(typeof prisma.billOfMaterials).toBe('object')
  })
})
