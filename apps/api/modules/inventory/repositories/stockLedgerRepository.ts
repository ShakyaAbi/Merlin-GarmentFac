import { AppError } from '../../../src/core/errors'

const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

export { prisma }

export type TransactionType =
  | 'PURCHASE_RECEIPT'
  | 'PRODUCTION_ISSUE'
  | 'PRODUCTION_RECEIPT'
  | 'SALE_OUT'
  | 'SALE_RETURN'
  | 'ADJUSTMENT'

export type LedgerEntryInput = {
  rawMaterialId: string
  change: number
  unit: string
  transactionType: TransactionType
  balanceAfter?: number | null
  unitCost?: number | null
  referenceType?: string | null
  referenceId?: string | null
  reason: string
  createdBy?: number | null
}

export type LedgerListOptions = {
  rawMaterialId?: string
  transactionType?: TransactionType
  referenceType?: string
  referenceId?: string
  skip?: number
  take?: number
  from?: Date
  to?: Date
}

export const createLedgerEntry = async (data: LedgerEntryInput) => {
  return prisma.stockLedger.create({
    data: {
      rawMaterialId: data.rawMaterialId,
      change: data.change,
      unit: data.unit,
      transactionType: data.transactionType,
      balanceAfter: data.balanceAfter ?? null,
      unitCost: data.unitCost ?? null,
      referenceType: data.referenceType ?? null,
      referenceId: data.referenceId ?? null,
      reason: data.reason,
      createdBy: data.createdBy ?? null,
    },
  })
}

export const getLedgerEntry = async (id: string) => {
  const entry = await prisma.stockLedger.findUnique({ where: { id } })
  if (!entry) throw new AppError(404, 'NOT_FOUND', 'Stock ledger entry not found')
  return entry
}

export const listLedgerEntries = async (opts: LedgerListOptions = {}) => {
  const where: Record<string, unknown> = {}
  if (opts.rawMaterialId) where.rawMaterialId = opts.rawMaterialId
  if (opts.transactionType) where.transactionType = opts.transactionType
  if (opts.referenceType) where.referenceType = opts.referenceType
  if (opts.referenceId) where.referenceId = opts.referenceId
  if (opts.from || opts.to) {
    where.createdAt = {}
    if (opts.from) where.createdAt = { ...(where.createdAt as Record<string, unknown>), gte: opts.from }
    if (opts.to) where.createdAt = { ...(where.createdAt as Record<string, unknown>), lte: opts.to }
  }
  return prisma.stockLedger.findMany({
    where,
    skip: opts.skip,
    take: opts.take ?? 50,
    orderBy: { createdAt: 'desc' },
  })
}

export const computeStockBalance = async (rawMaterialId: string) => {
  const aggregate = await prisma.stockLedger.aggregate({
    _sum: { change: true },
    where: { rawMaterialId },
  })
  return Number((aggregate._sum as { change?: number | null }).change || 0)
}

export const computeStockBalanceInTx = async (tx: any, rawMaterialId: string) => {
  const aggregate = await tx.stockLedger.aggregate({
    _sum: { change: true },
    where: { rawMaterialId },
  })
  return Number((aggregate._sum as { change?: number | null }).change || 0)
}

/**
 * Apply a stock change inside an active Prisma transaction. Computes the
 * running balance from the ledger inside the same transaction, refuses changes
 * that would drive the balance negative, and records the ledger entry with the
 * resulting balanceAfter. This is the transactional stock ledger core used by
 * purchase receipts and cancellations.
 */
export const applyStockChange = async (tx: any, params: {
  rawMaterialId: string
  change: number
  unit: string
  transactionType: TransactionType
  referenceType?: string | null
  referenceId?: string | null
  unitCost?: number | null
  reason: string
  createdBy?: number | null
}) => {
  const currentBalance = await computeStockBalanceInTx(tx, params.rawMaterialId)
  const nextBalance = currentBalance + params.change
  if (nextBalance < 0) {
    throw new AppError(
      409,
      'INSUFFICIENT_STOCK',
      'Insufficient stock: transaction would drive the ledger balance negative',
      { rawMaterialId: params.rawMaterialId }
    )
  }
  return tx.stockLedger.create({
    data: {
      rawMaterialId: params.rawMaterialId,
      change: params.change,
      unit: params.unit,
      transactionType: params.transactionType,
      balanceAfter: nextBalance,
      unitCost: params.unitCost ?? null,
      referenceType: params.referenceType ?? null,
      referenceId: params.referenceId ?? null,
      reason: params.reason,
      createdBy: params.createdBy ?? null,
    },
  })
}
