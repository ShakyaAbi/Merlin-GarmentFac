import { AppError } from '../../../src/core/errors'

const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

export { prisma }

export type ManufacturingCostLedgerEntryInput = {
  productionOrderId?: string | null
  expenseId?: string | null
  periodStart: Date | string
  periodEnd: Date | string
  expenseBucket: string
  allocationBasis?: string
  baseCost?: number
  allocatedOverhead?: number
  currency?: string
  source?: string
  createdBy?: number
}

export type ManufacturingCostLedgerEntryUpdateInput = {
  productionOrderId?: string | null
  expenseId?: string | null
  periodStart?: Date | string
  periodEnd?: Date | string
  expenseBucket?: string
  allocationBasis?: string
  baseCost?: number
  allocatedOverhead?: number
  currency?: string
  source?: string
}

const parseDate = (
  value: Date | string | null | undefined
): Date | null => {
  if (!value) return null
  const date = typeof value === 'string' ? new Date(value) : value
  return Number.isNaN(date.getTime()) ? null : date
}

const dec = (value: number | null | undefined): number => Number(value ?? 0)

const ledgerFields = (
  baseCost: number,
  allocatedOverhead: number
): { fullyAbsorbedCost: number; overheadRate: number } => {
  const fullyAbsorbedCost = dec(baseCost) + dec(allocatedOverhead)
  const overheadRate = dec(baseCost) > 0 ? dec(allocatedOverhead) / dec(baseCost) : 0
  return { fullyAbsorbedCost, overheadRate }
}

export const allocateManufacturingOverhead = async (
  data: ManufacturingCostLedgerEntryInput
) => {
  if (!data.expenseBucket || !data.expenseBucket.trim()) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Expense bucket is required')
  }

  const baseCost = dec(data.baseCost)
  const allocatedOverhead = dec(data.allocatedOverhead)
  const { fullyAbsorbedCost, overheadRate } = ledgerFields(
    baseCost,
    allocatedOverhead
  )

  return prisma.manufacturingCostLedgerEntry.create({
    data: {
      productionOrderId: data.productionOrderId ?? null,
      expenseId: data.expenseId ?? null,
      periodStart: parseDate(data.periodStart) || new Date(),
      periodEnd: parseDate(data.periodEnd) || new Date(),
      expenseBucket: data.expenseBucket.trim(),
      allocationBasis: data.allocationBasis || 'PRODUCTION_BASE_COST',
      baseCost,
      allocatedOverhead,
      fullyAbsorbedCost,
      overheadRate,
      currency: data.currency || 'NPR',
      source: data.source || 'OPERATIONS_SUMMARY',
      createdBy: data.createdBy ?? null,
    },
  })
}

export const createManufacturingCostLedgerEntry = async (
  data: ManufacturingCostLedgerEntryInput
) => {
  if (!data.expenseBucket || !data.expenseBucket.trim()) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Expense bucket is required')
  }

  const baseCost = dec(data.baseCost)
  const allocatedOverhead = dec(data.allocatedOverhead)
  const { fullyAbsorbedCost, overheadRate } = ledgerFields(
    baseCost,
    allocatedOverhead
  )

  return prisma.manufacturingCostLedgerEntry.create({
    data: {
      productionOrderId: data.productionOrderId ?? null,
      expenseId: data.expenseId ?? null,
      periodStart: parseDate(data.periodStart) || new Date(),
      periodEnd: parseDate(data.periodEnd) || new Date(),
      expenseBucket: data.expenseBucket.trim(),
      allocationBasis: data.allocationBasis || 'PRODUCTION_BASE_COST',
      baseCost,
      allocatedOverhead,
      fullyAbsorbedCost,
      overheadRate,
      currency: data.currency || 'NPR',
      source: data.source || 'OPERATIONS_SUMMARY',
      createdBy: data.createdBy ?? null,
    },
  })
}

export const getManufacturingCostLedgerEntry = async (id: string) => {
  const entry = await prisma.manufacturingCostLedgerEntry.findUnique({
    where: { id },
  })
  if (!entry) {
    throw new AppError(
      404,
      'NOT_FOUND',
      'Manufacturing cost ledger entry not found'
    )
  }
  return entry
}

export const listManufacturingCostLedgerEntries = async (
  opts: {
    skip?: number
    take?: number
    productionOrderId?: string
    expenseId?: string
    expenseBucket?: string
    from?: string | Date
    to?: string | Date
  } = {}
) => {
  const where: Record<string, unknown> = {}
  if (opts.productionOrderId) where.productionOrderId = opts.productionOrderId
  if (opts.expenseId) where.expenseId = opts.expenseId
  if (opts.expenseBucket) where.expenseBucket = opts.expenseBucket
  const fromDate = parseDate(opts.from ?? null)
  const toDate = parseDate(opts.to ?? null)
  if (fromDate) where.periodStart = { gte: fromDate }
  if (toDate) where.periodEnd = { lte: toDate }

  return prisma.manufacturingCostLedgerEntry.findMany({
    where,
    skip: opts.skip ?? 0,
    take: opts.take ?? 20,
    orderBy: { periodStart: 'desc' },
  })
}

export const updateManufacturingCostLedgerEntry = async (
  id: string,
  data: ManufacturingCostLedgerEntryUpdateInput
) => {
  const existing = await prisma.manufacturingCostLedgerEntry.findUnique({
    where: { id },
  })
  if (!existing) {
    throw new AppError(
      404,
      'NOT_FOUND',
      'Manufacturing cost ledger entry not found'
    )
  }

  const baseCost = data.baseCost !== undefined ? dec(data.baseCost) : dec(existing.baseCost)
  const allocatedOverhead =
    data.allocatedOverhead !== undefined
      ? dec(data.allocatedOverhead)
      : dec(existing.allocatedOverhead)
  const { fullyAbsorbedCost, overheadRate } = ledgerFields(
    baseCost,
    allocatedOverhead
  )

  const updateData: Record<string, unknown> = {}
  if (data.productionOrderId !== undefined) {
    updateData.productionOrderId = data.productionOrderId ?? null
  }
  if (data.expenseId !== undefined) {
    updateData.expenseId = data.expenseId ?? null
  }
  if (data.periodStart !== undefined) {
    updateData.periodStart = parseDate(data.periodStart) || undefined
  }
  if (data.periodEnd !== undefined) {
    updateData.periodEnd = parseDate(data.periodEnd) || undefined
  }
  if (data.expenseBucket !== undefined) {
    updateData.expenseBucket = data.expenseBucket.trim()
  }
  if (data.allocationBasis !== undefined) {
    updateData.allocationBasis = data.allocationBasis
  }
  if (data.baseCost !== undefined) updateData.baseCost = baseCost
  if (data.allocatedOverhead !== undefined) {
    updateData.allocatedOverhead = allocatedOverhead
  }
  updateData.fullyAbsorbedCost = fullyAbsorbedCost
  updateData.overheadRate = overheadRate
  if (data.currency !== undefined) updateData.currency = data.currency
  if (data.source !== undefined) updateData.source = data.source

  return prisma.manufacturingCostLedgerEntry.update({
    where: { id },
    data: updateData,
  })
}

export const countManufacturingCostLedgerEntries = async (
  opts: {
    productionOrderId?: string
    expenseId?: string
    expenseBucket?: string
  } = {}
) => {
  const where: Record<string, unknown> = {}
  if (opts.productionOrderId) where.productionOrderId = opts.productionOrderId
  if (opts.expenseId) where.expenseId = opts.expenseId
  if (opts.expenseBucket) where.expenseBucket = opts.expenseBucket

  return prisma.manufacturingCostLedgerEntry.count({ where })
}
