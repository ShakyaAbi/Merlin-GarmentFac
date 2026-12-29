import { AppError } from '../../../src/core/errors'
import {
  applyStockChange,
  computeStockBalanceInTx,
  type TransactionType,
} from './stockLedgerRepository'

const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

export { prisma }

export type PurchaseItemInput = {
  rawMaterialId: string
  quantity: number
  unit: string
  unitPrice: number
  lineTotal?: number
}

export type PurchaseCreateInput = {
  supplierId: string
  invoiceNumber: string
  invoiceDate?: Date | string | null
  dueDate?: Date | string | null
  currency?: string
  discountAmount?: number
  notes?: string | null
  items: PurchaseItemInput[]
}

export type PurchasePaymentInput = {
  amount: number
  paymentMethod: string
  paymentDate?: Date | string | null
  note?: string | null
  bankAccountId?: string | null
}

type PaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID'

const mapPaymentStatus = (paidAmount: number, totalAmount: number): PaymentStatus => {
  if (paidAmount >= totalAmount) return 'PAID'
  if (paidAmount > 0) return 'PARTIAL'
  return 'UNPAID'
}

const parseDate = (value: Date | string | null | undefined): Date | null => {
  if (!value) return null
  const date = typeof value === 'string' ? new Date(value) : value
  return Number.isNaN(date.getTime()) ? null : date
}

const toMoney = (value: number | null | undefined) => Number(value ?? 0)

async function refreshPurchaseTotals(tx: any, purchaseId: string) {
  const purchase = await tx.purchase.findUnique({
    where: { id: purchaseId },
    select: { totalAmount: true },
  })
  if (!purchase) throw new AppError(404, 'NOT_FOUND', 'Purchase not found')
  const aggregate = await tx.purchasePayment.aggregate({
    where: { purchaseId },
    _sum: { amount: true },
  })
  const paidAmount = toMoney(aggregate._sum.amount)
  const totalAmount = toMoney(purchase.totalAmount)
  const dueAmount = totalAmount - paidAmount
  await tx.purchase.update({
    where: { id: purchaseId },
    data: { paidAmount, dueAmount, paymentStatus: mapPaymentStatus(paidAmount, totalAmount) },
  })
}

async function getPurchaseOrThrow(tx: any, id: string) {
  const purchase = await tx.purchase.findUnique({ where: { id }, include: { items: true } })
  if (!purchase) throw new AppError(404, 'NOT_FOUND', 'Purchase not found')
  return purchase
}

/**
 * Creates a purchase, its line items and the matching stock ledger entries
 * (PURCHASE_RECEIPT, one per item) inside a single Prisma transaction. The
 * ledger balance is computed inside the transaction so concurrent receipts
 * cannot corrupt running balances. Raw material cost prices are updated to the
 * last purchase price (last-price policy).
 */
export const createPurchase = async (data: PurchaseCreateInput, userId?: number) => {
  if (!data.items || data.items.length === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'At least one purchase item is required')
  }

  const invoiceDate = parseDate(data.invoiceDate) || new Date()
  const discountAmount = toMoney(data.discountAmount)

  return prisma.$transaction(async (tx: any) => {
    const purchase = await tx.purchase.create({
      data: {
        supplierId: data.supplierId,
        invoiceNumber: data.invoiceNumber,
        invoiceDate,
        dueDate: parseDate(data.dueDate),
        currency: data.currency ?? 'NPR',
        discountAmount,
        notes: data.notes ?? null,
        createdBy: userId ?? null,
        status: 'received',
        totalAmount: 0,
        paidAmount: 0,
        dueAmount: 0,
        paymentStatus: 'UNPAID',
      },
    })

    const createdItems: unknown[] = []
    for (const item of data.items) {
      const quantity = Number(item.quantity)
      const unitPrice = toMoney(item.unitPrice)
      const lineTotal = toMoney(item.lineTotal ?? quantity * unitPrice)

      const created = await tx.purchaseItem.create({
        data: {
          purchaseId: purchase.id,
          rawMaterialId: item.rawMaterialId,
          quantity,
          unit: item.unit,
          unitPrice,
          lineTotal,
        },
      })
      createdItems.push(created)

      await applyStockChange(tx, {
        rawMaterialId: item.rawMaterialId,
        change: quantity,
        unit: item.unit,
        transactionType: 'PURCHASE_RECEIPT' as TransactionType,
        referenceType: 'purchase',
        referenceId: purchase.id,
        unitCost: unitPrice,
        reason: 'purchase receipt',
        createdBy: userId ?? null,
      })

      await tx.rawMaterial.update({
        where: { id: item.rawMaterialId },
        data: { costPrice: unitPrice },
      })
    }

    const subtotal = createdItems.reduce(
      (sum: number, item: unknown) => sum + Number((item as { lineTotal: number }).lineTotal),
      0
    )
    const totalAmount = subtotal - discountAmount

    await tx.purchase.update({
      where: { id: purchase.id },
      data: {
        totalAmount,
        paidAmount: 0,
        dueAmount: totalAmount,
        paymentStatus: 'UNPAID',
        discountAmount,
      },
    })

    return {
      purchase,
      items: createdItems,
      total: totalAmount,
    }
  })
}

export const getPurchase = async (id: string) => {
  const purchase = await prisma.purchase.findUnique({
    where: { id },
    include: {
      supplier: true,
      items: {
        include: { rawMaterial: true },
      },
      payments: { orderBy: { paymentDate: 'desc' } },
    },
  })
  if (!purchase) throw new AppError(404, 'NOT_FOUND', 'Purchase not found')
  return purchase
}

export const listPurchases = async (opts: {
  skip?: number
  take?: number
  supplierId?: string
  from?: Date
  to?: Date
} = {}) => {
  const where: Record<string, unknown> = {}
  if (opts.supplierId) where.supplierId = opts.supplierId
  if (opts.from || opts.to) {
    where.invoiceDate = {}
    if (opts.from) where.invoiceDate = { ...(where.invoiceDate as Record<string, unknown>), gte: opts.from }
    if (opts.to) where.invoiceDate = { ...(where.invoiceDate as Record<string, unknown>), lte: opts.to }
  }
  return prisma.purchase.findMany({
    where,
    skip: opts.skip,
    take: opts.take ?? 50,
    orderBy: { invoiceDate: 'desc' },
    include: { supplier: { select: { id: true, name: true } } },
  })
}

export const countPurchases = async (opts: { supplierId?: string } = {}) => {
  const where: Record<string, unknown> = {}
  if (opts.supplierId) where.supplierId = opts.supplierId
  return prisma.purchase.count({ where })
}

/**
 * Cancels a purchase inside a transaction: reverses each received item with a
 * negative ADJUSTMENT ledger entry (refusing reversal that would drive stock
 * negative), then marks the purchase cancelled.
 */
export const cancelPurchase = async (id: string, reason: string, userId?: number) => {
  return prisma.$transaction(async (tx: any) => {
    const purchase = await getPurchaseOrThrow(tx, id)
    if (purchase.status === 'cancelled') {
      throw new AppError(409, 'INVALID_STATUS', 'Purchase is already cancelled')
    }

    for (const item of purchase.items) {
      const currentBalance = await computeStockBalanceInTx(tx, item.rawMaterialId)
      const nextBalance = currentBalance - Number(item.quantity)
      if (nextBalance < 0) {
        throw new AppError(
          409,
          'INSUFFICIENT_STOCK',
          'Cannot cancel this purchase: reversing it would drive stock negative',
          { rawMaterialId: item.rawMaterialId }
        )
      }
      await applyStockChange(tx, {
        rawMaterialId: item.rawMaterialId,
        change: -Number(item.quantity),
        unit: item.unit,
        transactionType: 'ADJUSTMENT' as TransactionType,
        referenceType: 'purchase',
        referenceId: purchase.id,
        unitCost: toMoney(item.unitPrice),
        reason: 'purchase.cancel',
        createdBy: userId ?? null,
      })
    }

    await tx.purchase.update({
      where: { id },
      data: {
        status: 'cancelled',
        cancelledBy: userId ?? null,
        cancelledAt: new Date(),
        cancellationReason: reason,
      },
    })

    return tx.purchase.findUnique({
      where: { id },
      include: {
        supplier: true,
        items: { include: { rawMaterial: true } },
        payments: { orderBy: { paymentDate: 'desc' } },
      },
    })
  })
}

export const recordPurchasePayment = async (id: string, payment: PurchasePaymentInput, userId?: number) => {
  return prisma.$transaction(async (tx: any) => {
    const purchase = await getPurchaseOrThrow(tx, id)
    if (purchase.status === 'cancelled') {
      throw new AppError(409, 'INVALID_STATUS', 'Cannot record a payment for a cancelled purchase')
    }

    const amount = toMoney(payment.amount)
    const dueAmount = toMoney(purchase.totalAmount) - toMoney(purchase.paidAmount)
    if (amount > dueAmount) {
      throw new AppError(400, 'PAYMENT_EXCEEDS_DUE', 'Payment amount exceeds the remaining due amount')
    }

    await tx.purchasePayment.create({
      data: {
        purchaseId: id,
        paymentDate: parseDate(payment.paymentDate) || new Date(),
        amount,
        paymentMethod: payment.paymentMethod,
        note: payment.note ?? null,
        createdBy: userId ?? null,
        bankAccountId: payment.bankAccountId ?? null,
      },
    })

    await refreshPurchaseTotals(tx, id)

    return tx.purchase.findUnique({
      where: { id },
      include: {
        supplier: true,
        items: { include: { rawMaterial: true } },
        payments: { orderBy: { paymentDate: 'desc' } },
      },
    })
  })
}

export const listPurchasePayments = async (purchaseId: string) => {
  const purchase = await prisma.purchase.findUnique({ where: { id: purchaseId }, select: { id: true } })
  if (!purchase) throw new AppError(404, 'NOT_FOUND', 'Purchase not found')
  return prisma.purchasePayment.findMany({
    where: { purchaseId },
    orderBy: { paymentDate: 'desc' },
    include: {
      bankAccount: { select: { id: true, bankName: true, accountName: true, accountNumber: true } },
    },
  })
}
