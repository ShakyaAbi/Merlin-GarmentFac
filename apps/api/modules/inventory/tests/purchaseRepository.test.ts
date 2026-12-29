import { AppError } from '../../../src/core/errors'

const purchaseCreate = jest.fn()
const purchaseItemCreate = jest.fn()
const rawMaterialUpdate = jest.fn()
const purchaseUpdate = jest.fn()
const purchaseFindUnique = jest.fn()
const purchaseFindMany = jest.fn()
const purchaseCount = jest.fn()
const purchasePaymentCreate = jest.fn()
const purchasePaymentAggregate = jest.fn()
const purchasePaymentFindMany = jest.fn()
const stockLedgerAggregate = jest.fn()
const stockLedgerCreate = jest.fn()

const txMock = {
  purchase: {
    create: (...args: unknown[]) => purchaseCreate(...args),
    findUnique: (...args: unknown[]) => purchaseFindUnique(...args),
    update: (...args: unknown[]) => purchaseUpdate(...args),
  },
  purchaseItem: {
    create: (...args: unknown[]) => purchaseItemCreate(...args),
  },
  rawMaterial: {
    update: (...args: unknown[]) => rawMaterialUpdate(...args),
  },
  stockLedger: {
    aggregate: (...args: unknown[]) => stockLedgerAggregate(...args),
    create: (...args: unknown[]) => stockLedgerCreate(...args),
  },
  purchasePayment: {
    create: (...args: unknown[]) => purchasePaymentCreate(...args),
    aggregate: (...args: unknown[]) => purchasePaymentAggregate(...args),
  },
}

jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => ({
    $transaction: jest.fn(async (callback: any) => callback(txMock)),
    purchase: {
      create: (...args: unknown[]) => purchaseCreate(...args),
      findUnique: (...args: unknown[]) => purchaseFindUnique(...args),
      findMany: (...args: unknown[]) => purchaseFindMany(...args),
      update: (...args: unknown[]) => purchaseUpdate(...args),
      count: (...args: unknown[]) => purchaseCount(...args),
    },
    purchaseItem: {
      create: (...args: unknown[]) => purchaseItemCreate(...args),
    },
    rawMaterial: {
      update: (...args: unknown[]) => rawMaterialUpdate(...args),
    },
    stockLedger: {
      aggregate: (...args: unknown[]) => stockLedgerAggregate(...args),
      create: (...args: unknown[]) => stockLedgerCreate(...args),
    },
    purchasePayment: {
      create: (...args: unknown[]) => purchasePaymentCreate(...args),
      aggregate: (...args: unknown[]) => purchasePaymentAggregate(...args),
      findMany: (...args: unknown[]) => purchasePaymentFindMany(...args),
    },
  })),
}))

import { prisma } from '../repositories/purchaseRepository'
import {
  createPurchase,
  getPurchase,
  listPurchases,
  countPurchases,
  cancelPurchase,
  recordPurchasePayment,
  listPurchasePayments,
} from '../repositories/purchaseRepository'

describe('purchaseRepository', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    stockLedgerAggregate.mockResolvedValue({ _sum: { change: 0 } })
    stockLedgerCreate.mockResolvedValue({ id: 'ledger_auto' })
    ;(prisma as any).$transaction = jest.fn(async (callback: any) => callback(txMock))
  })

  test('createPurchase creates purchase, items and stock ledger entries transactionally', async () => {
    const createdPurchase = {
      id: 'pur_1',
      supplierId: 'sup_1',
      invoiceNumber: 'INV-100',
      status: 'received',
    }
    purchaseCreate.mockResolvedValueOnce(createdPurchase)
    purchaseItemCreate
      .mockResolvedValueOnce({ id: 'pi_1', purchaseId: 'pur_1', rawMaterialId: 'mat_1', quantity: 10, unit: 'meter', unitPrice: 45, lineTotal: 450 })
      .mockResolvedValueOnce({ id: 'pi_2', purchaseId: 'pur_1', rawMaterialId: 'mat_2', quantity: 4, unit: 'kg', unitPrice: 20, lineTotal: 80 })
    stockLedgerAggregate
      .mockResolvedValueOnce({ _sum: { change: 100 } })
      .mockResolvedValueOnce({ _sum: { change: 50 } })
    stockLedgerCreate
      .mockResolvedValueOnce({ id: 'ledger_1', balanceAfter: 110 })
      .mockResolvedValueOnce({ id: 'ledger_2', balanceAfter: 55 })
    rawMaterialUpdate
      .mockResolvedValueOnce({ id: 'mat_1' })
      .mockResolvedValueOnce({ id: 'mat_2' })
    purchaseUpdate.mockResolvedValueOnce({ ...createdPurchase, totalAmount: 530 })

    const result = await createPurchase(
      {
        supplierId: 'sup_1',
        invoiceNumber: 'INV-100',
        invoiceDate: new Date('2026-01-05T09:00:00Z'),
        currency: 'NPR',
        discountAmount: 0,
        notes: 'Q1 fabric',
        items: [
          { rawMaterialId: 'mat_1', quantity: 10, unit: 'meter', unitPrice: 45, lineTotal: 450 },
          { rawMaterialId: 'mat_2', quantity: 4, unit: 'kg', unitPrice: 20, lineTotal: 80 },
        ],
      },
      11
    )

    expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    expect(purchaseCreate).toHaveBeenCalledWith({
      data: {
        supplierId: 'sup_1',
        invoiceNumber: 'INV-100',
        invoiceDate: new Date('2026-01-05T09:00:00Z'),
        dueDate: null,
        currency: 'NPR',
        discountAmount: 0,
        notes: 'Q1 fabric',
        createdBy: 11,
        status: 'received',
        totalAmount: 0,
        paidAmount: 0,
        dueAmount: 0,
        paymentStatus: 'UNPAID',
      },
    })
    expect(purchaseItemCreate).toHaveBeenCalledWith({
      data: { purchaseId: 'pur_1', rawMaterialId: 'mat_1', quantity: 10, unit: 'meter', unitPrice: 45, lineTotal: 450 },
    })
    expect(purchaseItemCreate).toHaveBeenCalledWith({
      data: { purchaseId: 'pur_1', rawMaterialId: 'mat_2', quantity: 4, unit: 'kg', unitPrice: 20, lineTotal: 80 },
    })
    expect(stockLedgerCreate).toHaveBeenCalledWith({
      data: {
        rawMaterialId: 'mat_1',
        change: 10,
        unit: 'meter',
        transactionType: 'PURCHASE_RECEIPT',
        balanceAfter: 110,
        unitCost: 45,
        referenceType: 'purchase',
        referenceId: 'pur_1',
        reason: 'purchase receipt',
        createdBy: 11,
      },
    })
    expect(stockLedgerCreate).toHaveBeenCalledWith({
      data: {
        rawMaterialId: 'mat_2',
        change: 4,
        unit: 'kg',
        transactionType: 'PURCHASE_RECEIPT',
        balanceAfter: 54,
        unitCost: 20,
        referenceType: 'purchase',
        referenceId: 'pur_1',
        reason: 'purchase receipt',
        createdBy: 11,
      },
    })
    expect(rawMaterialUpdate).toHaveBeenCalledWith({ where: { id: 'mat_1' }, data: { costPrice: 45 } })
    expect(rawMaterialUpdate).toHaveBeenCalledWith({ where: { id: 'mat_2' }, data: { costPrice: 20 } })
    expect(purchaseUpdate).toHaveBeenCalledWith({
      where: { id: 'pur_1' },
      data: { totalAmount: 530, paidAmount: 0, dueAmount: 530, paymentStatus: 'UNPAID', discountAmount: 0 },
    })
    expect(result).toEqual({
      purchase: createdPurchase,
      items: [
        { id: 'pi_1', purchaseId: 'pur_1', rawMaterialId: 'mat_1', quantity: 10, unit: 'meter', unitPrice: 45, lineTotal: 450 },
        { id: 'pi_2', purchaseId: 'pur_1', rawMaterialId: 'mat_2', quantity: 4, unit: 'kg', unitPrice: 20, lineTotal: 80 },
      ],
      total: 530,
    })
  })

  test('createPurchase rejects empty item list without starting a transaction', async () => {
    await expect(
      createPurchase({ supplierId: 'sup_1', invoiceNumber: 'INV-200', items: [] })
    ).rejects.toMatchObject({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'At least one purchase item is required',
    })
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  test('getPurchase returns purchase with supplier, items and payments', async () => {
    const purchase = { id: 'pur_1', invoiceNumber: 'INV-100' }
    purchaseFindUnique.mockResolvedValueOnce(purchase)
    const result = await getPurchase('pur_1')
    expect(purchaseFindUnique).toHaveBeenCalledWith({
      where: { id: 'pur_1' },
      include: {
        supplier: true,
        items: { include: { rawMaterial: true } },
        payments: { orderBy: { paymentDate: 'desc' } },
      },
    })
    expect(result).toBe(purchase)
  })

  test('getPurchase throws NOT_FOUND when missing', async () => {
    purchaseFindUnique.mockResolvedValueOnce(null)
    await expect(getPurchase('missing')).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'Purchase not found',
    })
  })

  test('listPurchases paginates and orders by invoice date', async () => {
    purchaseFindMany.mockResolvedValueOnce([])
    await listPurchases({ skip: 0, take: 20 })
    expect(purchaseFindMany).toHaveBeenCalledWith({
      where: {},
      skip: 0,
      take: 20,
      orderBy: { invoiceDate: 'desc' },
      include: { supplier: { select: { id: true, name: true } } },
    })
  })

  test('listPurchases filters by supplier and date range', async () => {
    purchaseFindMany.mockResolvedValueOnce([])
    await listPurchases({
      supplierId: 'sup_1',
      from: new Date('2026-01-01'),
      to: new Date('2026-02-01'),
    })
    expect(purchaseFindMany).toHaveBeenCalledWith({
      where: {
        supplierId: 'sup_1',
        invoiceDate: { gte: new Date('2026-01-01'), lte: new Date('2026-02-01') },
      },
      skip: undefined,
      take: 50,
      orderBy: { invoiceDate: 'desc' },
      include: { supplier: { select: { id: true, name: true } } },
    })
  })

  test('countPurchases applies filters', async () => {
    purchaseCount.mockResolvedValueOnce(6)
    expect(await countPurchases({ supplierId: 'sup_1' })).toBe(6)
    expect(purchaseCount).toHaveBeenCalledWith({ where: { supplierId: 'sup_1' } })
  })

  test('cancelPurchase reverses stock ledger and marks purchase cancelled', async () => {
    const purchase = {
      id: 'pur_1',
      status: 'received',
      supplierId: 'sup_1',
      items: [{ rawMaterialId: 'mat_1', quantity: 5, unit: 'meter', unitPrice: 40 }],
    }
    purchaseFindUnique
      .mockResolvedValueOnce(purchase)
      .mockResolvedValueOnce({ ...purchase, status: 'cancelled' })
    stockLedgerAggregate
      .mockResolvedValueOnce({ _sum: { change: 20 } })
      .mockResolvedValueOnce({ _sum: { change: 20 } })
    stockLedgerCreate.mockResolvedValueOnce({ id: 'ledger_rev', balanceAfter: 15 })
    purchaseUpdate.mockResolvedValueOnce({ ...purchase, status: 'cancelled' })

    const result = await cancelPurchase('pur_1', 'returned to supplier', 7)

    expect(stockLedgerCreate).toHaveBeenCalledWith({
      data: {
        rawMaterialId: 'mat_1',
        change: -5,
        unit: 'meter',
        transactionType: 'ADJUSTMENT',
        balanceAfter: 15,
        unitCost: 40,
        referenceType: 'purchase',
        referenceId: 'pur_1',
        reason: 'purchase.cancel',
        createdBy: 7,
      },
    })
    expect(purchaseUpdate).toHaveBeenCalledWith({
      where: { id: 'pur_1' },
      data: {
        status: 'cancelled',
        cancelledBy: 7,
        cancelledAt: expect.any(Date),
        cancellationReason: 'returned to supplier',
      },
    })
    expect(result).toEqual({ ...purchase, status: 'cancelled' })
  })

  test('cancelPurchase rejects already cancelled purchases', async () => {
    purchaseFindUnique.mockResolvedValueOnce({ id: 'pur_1', status: 'cancelled' })
    await expect(cancelPurchase('pur_1', 'reason', 7)).rejects.toMatchObject({
      statusCode: 409,
      code: 'INVALID_STATUS',
      message: 'Purchase is already cancelled',
    })
    expect(stockLedgerCreate).not.toHaveBeenCalled()
    expect(purchaseUpdate).not.toHaveBeenCalled()
  })

  test('cancelPurchase rejects when reversal would drive stock negative', async () => {
    purchaseFindUnique.mockResolvedValueOnce({
      id: 'pur_1',
      status: 'received',
      items: [{ rawMaterialId: 'mat_1', quantity: 8, unitPrice: 40 }],
    })
    stockLedgerAggregate.mockResolvedValueOnce({ _sum: { change: 3 } })

    await expect(cancelPurchase('pur_1', 'returned', 7)).rejects.toMatchObject({
      statusCode: 409,
      code: 'INSUFFICIENT_STOCK',
    })
    expect(stockLedgerCreate).not.toHaveBeenCalled()
    expect(purchaseUpdate).not.toHaveBeenCalled()
  })

  test('recordPurchasePayment applies payment and refreshes totals', async () => {
    const purchase = { id: 'pur_1', totalAmount: 1000, paidAmount: 300, status: 'received', supplierId: 'sup_1', invoiceNumber: 'INV-100' }
    purchaseFindUnique
      .mockResolvedValueOnce(purchase)
      .mockResolvedValueOnce({ totalAmount: 1000 })
      .mockResolvedValueOnce({ ...purchase, paidAmount: 1000, paymentStatus: 'PAID' })
    purchasePaymentCreate.mockResolvedValueOnce({
      id: 'pay_1',
      purchaseId: 'pur_1',
      amount: 700,
      paymentDate: new Date('2026-01-10T12:00:00Z'),
    })
    purchasePaymentAggregate.mockResolvedValueOnce({ _sum: { amount: 1000 } })
    purchaseUpdate.mockResolvedValueOnce({ ...purchase, paidAmount: 1000, dueAmount: 0, paymentStatus: 'PAID' })

    const result = await recordPurchasePayment(
      'pur_1',
      { amount: 700, paymentMethod: 'bank_transfer', paymentDate: new Date('2026-01-10T12:00:00Z'), bankAccountId: 'ba_1' },
      9
    )

    expect(purchasePaymentCreate).toHaveBeenCalledWith({
      data: {
        purchaseId: 'pur_1',
        paymentDate: new Date('2026-01-10T12:00:00Z'),
        amount: 700,
        paymentMethod: 'bank_transfer',
        note: null,
        createdBy: 9,
        bankAccountId: 'ba_1',
      },
    })
    expect(purchaseUpdate).toHaveBeenCalledWith({
      where: { id: 'pur_1' },
      data: { paidAmount: 1000, dueAmount: 0, paymentStatus: 'PAID' },
    })
    expect(result.paidAmount).toBe(1000)
    expect(result.paymentStatus).toBe('PAID')
  })

  test('recordPurchasePayment rejects payment exceeding due amount', async () => {
    purchaseFindUnique.mockResolvedValueOnce({ id: 'pur_1', totalAmount: 1000, paidAmount: 300, status: 'received' })
    await expect(
      recordPurchasePayment('pur_1', { amount: 800, paymentMethod: 'cash' }, 9)
    ).rejects.toMatchObject({
      statusCode: 400,
      code: 'PAYMENT_EXCEEDS_DUE',
      message: 'Payment amount exceeds the remaining due amount',
    })
    expect(purchasePaymentCreate).not.toHaveBeenCalled()
  })

  test('recordPurchasePayment rejects cancelled purchases', async () => {
    purchaseFindUnique.mockResolvedValueOnce({ id: 'pur_1', status: 'cancelled', totalAmount: 1000, paidAmount: 0 })
    await expect(
      recordPurchasePayment('pur_1', { amount: 100, paymentMethod: 'cash' }, 9)
    ).rejects.toMatchObject({ statusCode: 409, code: 'INVALID_STATUS' })
    expect(purchasePaymentCreate).not.toHaveBeenCalled()
  })

  test('listPurchasePayments returns payments for the purchase', async () => {
    purchaseFindUnique.mockResolvedValueOnce({ id: 'pur_1' })
    purchasePaymentFindMany.mockResolvedValueOnce([])
    await listPurchasePayments('pur_1')
    expect(purchaseFindUnique).toHaveBeenCalledWith({ where: { id: 'pur_1' }, select: { id: true } })
    expect(purchasePaymentFindMany).toHaveBeenCalledWith({
      where: { purchaseId: 'pur_1' },
      orderBy: { paymentDate: 'desc' },
      include: {
        bankAccount: { select: { id: true, bankName: true, accountName: true, accountNumber: true } },
      },
    })
  })

  test('listPurchasePayments throws NOT_FOUND for unknown purchase', async () => {
    purchaseFindUnique.mockResolvedValueOnce(null)
    await expect(listPurchasePayments('missing')).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
    })
  })
})
