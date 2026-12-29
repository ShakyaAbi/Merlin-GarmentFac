import { AppError } from '../../../src/core/errors'

const stockLedgerCreate = jest.fn()
const stockLedgerFindUnique = jest.fn()
const stockLedgerFindMany = jest.fn()
const stockLedgerAggregate = jest.fn()

jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => ({
    stockLedger: {
      create: (...args: unknown[]) => stockLedgerCreate(...args),
      findUnique: (...args: unknown[]) => stockLedgerFindUnique(...args),
      findMany: (...args: unknown[]) => stockLedgerFindMany(...args),
      aggregate: (...args: unknown[]) => stockLedgerAggregate(...args),
    },
  })),
}))

import { prisma } from '../repositories/stockLedgerRepository'
import {
  createLedgerEntry,
  getLedgerEntry,
  listLedgerEntries,
  computeStockBalance,
  computeStockBalanceInTx,
  applyStockChange,
  type LedgerEntryInput,
} from '../repositories/stockLedgerRepository'

describe('stockLedgerRepository', () => {
  const mockTx = {
    stockLedger: {
      aggregate: jest.fn(),
      create: jest.fn(),
    },
  }

  beforeEach(() => {
    jest.clearAllMocks()
    stockLedgerAggregate.mockResolvedValue({ _sum: { change: 0 } })
    mockTx.stockLedger.aggregate.mockResolvedValue({ _sum: { change: 0 } })
    mockTx.stockLedger.create.mockResolvedValue({ id: 'ledger_1' })
    ;(prisma as any).$transaction = jest.fn(async (callback: any) => callback(mockTx))
  })

  test('createLedgerEntry passes data through to prisma', async () => {
    const data: LedgerEntryInput = {
      rawMaterialId: 'mat_1',
      change: 25,
      unit: 'meter',
      transactionType: 'PURCHASE_RECEIPT',
      balanceAfter: 125,
      unitCost: 90,
      referenceType: 'purchase',
      referenceId: 'pur_1',
      reason: 'purchase receipt',
      createdBy: 3,
    }
    stockLedgerCreate.mockResolvedValueOnce({ id: 'ledger_1', ...data })

    const result = await createLedgerEntry(data)

    expect(stockLedgerCreate).toHaveBeenCalledWith({ data })
    expect(result).toEqual({ id: 'ledger_1', ...data })
  })

  test('getLedgerEntry returns the entry', async () => {
    const entry = { id: 'ledger_1', rawMaterialId: 'mat_1', change: 25 }
    stockLedgerFindUnique.mockResolvedValueOnce(entry)
    expect(await getLedgerEntry('ledger_1')).toBe(entry)
    expect(stockLedgerFindUnique).toHaveBeenCalledWith({ where: { id: 'ledger_1' } })
  })

  test('getLedgerEntry throws NOT_FOUND when missing', async () => {
    stockLedgerFindUnique.mockResolvedValueOnce(null)
    await expect(getLedgerEntry('missing')).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'Stock ledger entry not found',
    })
  })

  test('listLedgerEntries filters by material, type and reference with pagination', async () => {
    stockLedgerFindMany.mockResolvedValueOnce([])
    await listLedgerEntries({
      rawMaterialId: 'mat_1',
      transactionType: 'PURCHASE_RECEIPT',
      referenceType: 'purchase',
      referenceId: 'pur_1',
      skip: 0,
      take: 25,
      from: new Date('2026-01-01'),
      to: new Date('2026-01-31'),
    })
    expect(stockLedgerFindMany).toHaveBeenCalledWith({
      where: {
        rawMaterialId: 'mat_1',
        transactionType: 'PURCHASE_RECEIPT',
        referenceType: 'purchase',
        referenceId: 'pur_1',
        createdAt: { gte: new Date('2026-01-01'), lte: new Date('2026-01-31') },
      },
      skip: 0,
      take: 25,
      orderBy: { createdAt: 'desc' },
    })
  })

  test('listLedgerEntries defaults', async () => {
    stockLedgerFindMany.mockResolvedValueOnce([])
    await listLedgerEntries()
    expect(stockLedgerFindMany).toHaveBeenCalledWith({
      where: {},
      skip: undefined,
      take: 50,
      orderBy: { createdAt: 'desc' },
    })
  })

  test('computeStockBalance sums ledger changes', async () => {
    stockLedgerAggregate.mockResolvedValueOnce({ _sum: { change: 140 } })
    expect(await computeStockBalance('mat_1')).toBe(140)
    expect(stockLedgerAggregate).toHaveBeenCalledWith({
      _sum: { change: true },
      where: { rawMaterialId: 'mat_1' },
    })
  })

  test('computeStockBalance returns zero when there are no entries', async () => {
    stockLedgerAggregate.mockResolvedValueOnce({ _sum: { change: null } })
    expect(await computeStockBalance('mat_1')).toBe(0)
  })

  test('computeStockBalanceInTx uses the transaction client', async () => {
    mockTx.stockLedger.aggregate.mockResolvedValueOnce({ _sum: { change: 45 } })
    expect(await computeStockBalanceInTx(mockTx, 'mat_1')).toBe(45)
    expect(mockTx.stockLedger.aggregate).toHaveBeenCalledWith({
      _sum: { change: true },
      where: { rawMaterialId: 'mat_1' },
    })
  })

  test('applyStockChange computes balance after and creates the entry', async () => {
    mockTx.stockLedger.aggregate.mockResolvedValueOnce({ _sum: { change: 100 } })
    mockTx.stockLedger.create.mockResolvedValueOnce({
      id: 'ledger_2',
      rawMaterialId: 'mat_1',
      change: 30,
      balanceAfter: 130,
    })

    const result = await applyStockChange(mockTx, {
      rawMaterialId: 'mat_1',
      change: 30,
      unit: 'meter',
      transactionType: 'PURCHASE_RECEIPT',
      referenceType: 'purchase',
      referenceId: 'pur_1',
      unitCost: 95,
      reason: 'purchase receipt',
      createdBy: 3,
    })

    expect(mockTx.stockLedger.create).toHaveBeenCalledWith({
      data: {
        rawMaterialId: 'mat_1',
        change: 30,
        unit: 'meter',
        transactionType: 'PURCHASE_RECEIPT',
        balanceAfter: 130,
        unitCost: 95,
        referenceType: 'purchase',
        referenceId: 'pur_1',
        reason: 'purchase receipt',
        createdBy: 3,
      },
    })
    expect(result).toEqual({ id: 'ledger_2', rawMaterialId: 'mat_1', change: 30, balanceAfter: 130 })
  })

  test('applyStockChange treats missing unit cost and creator as null', async () => {
    mockTx.stockLedger.aggregate.mockResolvedValueOnce({ _sum: { change: 0 } })
    mockTx.stockLedger.create.mockResolvedValueOnce({ id: 'ledger_3' })

    await applyStockChange(mockTx, {
      rawMaterialId: 'mat_1',
      change: 10,
      unit: 'pcs',
      transactionType: 'ADJUSTMENT',
      reason: 'stock count',
    })

    expect(mockTx.stockLedger.create).toHaveBeenCalledWith({
      data: {
        rawMaterialId: 'mat_1',
        change: 10,
        unit: 'pcs',
        transactionType: 'ADJUSTMENT',
        balanceAfter: 10,
        unitCost: null,
        referenceType: null,
        referenceId: null,
        reason: 'stock count',
        createdBy: null,
      },
    })
  })

  test('applyStockChange rejects changes that drive the balance negative', async () => {
    mockTx.stockLedger.aggregate.mockResolvedValueOnce({ _sum: { change: 4 } })

    await expect(
      applyStockChange(mockTx, {
        rawMaterialId: 'mat_1',
        change: -10,
        unit: 'meter',
        transactionType: 'PRODUCTION_ISSUE',
        reason: 'issue',
      })
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'INSUFFICIENT_STOCK',
      message: 'Insufficient stock: transaction would drive the ledger balance negative',
    })

    expect(mockTx.stockLedger.create).not.toHaveBeenCalled()
  })

  test('applyStockChange allows a change that lands exactly on zero', async () => {
    mockTx.stockLedger.aggregate.mockResolvedValueOnce({ _sum: { change: 7 } })
    mockTx.stockLedger.create.mockResolvedValueOnce({ id: 'ledger_4', balanceAfter: 0 })

    const result = await applyStockChange(mockTx, {
      rawMaterialId: 'mat_1',
      change: -7,
      unit: 'meter',
      transactionType: 'PRODUCTION_ISSUE',
      reason: 'issue',
    })

    expect(mockTx.stockLedger.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ change: -7, balanceAfter: 0 }),
    })
    expect(result.balanceAfter).toBe(0)
  })
})
