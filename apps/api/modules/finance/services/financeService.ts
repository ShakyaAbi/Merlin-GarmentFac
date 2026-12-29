import { AppError, ERROR_CODES } from '../../../src/core/errors'
import { eventBus } from '../../../src/core/events'

import {
  createExpense as createExpenseRepo,
  getExpense as getExpenseRepo,
  listExpenses as listExpensesRepo,
  updateExpense as updateExpenseRepo,
  voidExpense as voidExpenseRepo,
  countExpenses as countExpensesRepo,
  type ExpenseCreateInput,
  type ExpenseUpdateInput,
} from '../repositories/expenseRepository'
import {
  createOrganizationBankAccount as createBankAccountRepo,
  getOrganizationBankAccount as getBankAccountRepo,
  listActiveOrganizationBankAccounts as listActiveBankAccountsRepo,
  listOrganizationBankAccounts as listBankAccountsRepo,
  updateOrganizationBankAccount as updateBankAccountRepo,
  deactivateOrganizationBankAccount as deactivateBankAccountRepo,
  type OrganizationBankAccountCreateInput,
  type OrganizationBankAccountUpdateInput,
} from '../repositories/organizationBankAccountRepository'
import {
  allocateManufacturingOverhead as allocateOverheadRepo,
  createManufacturingCostLedgerEntry as createCostLedgerEntryRepo,
  getManufacturingCostLedgerEntry as getCostLedgerEntryRepo,
  listManufacturingCostLedgerEntries as listCostLedgerEntriesRepo,
  updateManufacturingCostLedgerEntry as updateCostLedgerEntryRepo,
  countManufacturingCostLedgerEntries as countCostLedgerEntriesRepo,
  type ManufacturingCostLedgerEntryInput,
  type ManufacturingCostLedgerEntryUpdateInput,
} from '../repositories/manufacturingCostLedgerRepository'

// The generated Prisma client is not available in this environment, so the
// service instantiates its own client, exactly as the repository layer does.
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

const dec = (value: number | null | undefined): number => Number(value ?? 0)

function requireNonEmpty(value: string | undefined | null, field: string): void {
  if (!value || !value.trim()) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, `${field} is required`)
  }
}

function computeCostLedger(baseCost: number, allocatedOverhead: number) {
  const fullyAbsorbedCost = dec(baseCost) + dec(allocatedOverhead)
  const overheadRate = dec(baseCost) > 0 ? dec(allocatedOverhead) / dec(baseCost) : 0
  return { fullyAbsorbedCost, overheadRate }
}

export type CreateExpenseInput = ExpenseCreateInput & {
  supplierId?: string | null
}

/* ========================================================================
   Expenses (CRUD with double-entry ledger entries)
   ======================================================================== */

/**
 * Creates an expense and posts the matching double-entry ledger when the
 * vendor is linked to a supplier:
 *   credit  supplier ledger (PURCHASE_INVOICE)   -> amount owed to supplier
 *   debit   supplier ledger (PAYMENT_MADE)       -> only when status is PAID
 * Both ledger entries are committed atomically in prisma.$transaction.
 */
export const createExpense = async (data: CreateExpenseInput, userId?: number) => {
  requireNonEmpty(data.category, 'Expense category')
  requireNonEmpty(data.description, 'Expense description')
  const amount = dec(data.amount)
  if (!Number.isFinite(amount) || amount < 0) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Expense amount must be zero or positive')
  }

  const normalizedData: CreateExpenseInput = {
    ...data,
    category: data.category.trim(),
    description: data.description.trim(),
  }
  const expense = await createExpenseRepo(normalizedData, userId)

  if (data.supplierId) {
    await prisma.$transaction(async (tx: any) => {
      await tx.supplierLedgerEntry.create({
        data: {
          supplierId: data.supplierId,
          entryType: 'PURCHASE_INVOICE',
          entryDate: data.expenseDate ? new Date(data.expenseDate) : new Date(),
          referenceType: 'expense',
          referenceId: expense.id,
          documentNumber: null,
          description: `Expense: ${normalizedData.description}`,
          debit: 0,
          credit: amount,
          createdBy: userId ?? null,
        },
      })
      if (data.status === 'PAID') {
        await tx.supplierLedgerEntry.create({
          data: {
            supplierId: data.supplierId,
            entryType: 'PAYMENT_MADE',
            entryDate: data.paymentDate ? new Date(data.paymentDate) : new Date(),
            referenceType: 'expense_payment',
            referenceId: expense.id,
            documentNumber: null,
            description: `Payment for expense: ${data.description}`,
            debit: amount,
            credit: 0,
            createdBy: userId ?? null,
          },
        })
      }
    })
    await eventBus.emit('finance.expense.ledger.posted', {
      expenseId: expense.id,
      supplierId: data.supplierId,
      amount,
    })
  }

  await eventBus.emit('finance.expense.created', { expense })
  return expense
}

export const getExpense = async (id: string) => getExpenseRepo(id)

export const listExpenses = async (opts: {
  skip?: number
  take?: number
  status?: string
  category?: string
  search?: string
} = {}) => listExpensesRepo(opts)

export const countExpenses = async (opts: {
  status?: string
  category?: string
  search?: string
} = {}) => countExpensesRepo(opts)

export const updateExpense = async (id: string, data: ExpenseUpdateInput, userId?: number) => {
  const normalized: ExpenseUpdateInput = { ...data }
  if (data.category !== undefined) {
    normalized.category = data.category.trim()
  }
  if (data.description !== undefined) {
    normalized.description = data.description.trim()
  }
  const updated = await updateExpenseRepo(id, normalized, userId)
  await eventBus.emit('finance.expense.updated', { expense: updated })
  return updated
}

export const voidExpense = async (
  id: string,
  userId?: number,
  options: { supplierId?: string | null } = {}
) => {
  const existing = await getExpenseRepo(id)
  const voided = await voidExpenseRepo(id, userId)

  if (options.supplierId) {
    const amount = dec(existing.amount)
    await prisma.$transaction(async (tx: any) => {
      // Reverse the payable (credit) recognised when the expense was created.
      await tx.supplierLedgerEntry.create({
        data: {
          supplierId: options.supplierId,
          entryType: 'PAYMENT_MADE',
          entryDate: new Date(),
          referenceType: 'expense_reversal',
          referenceId: id,
          documentNumber: null,
          description: `Reversal of expense ${id}`,
          debit: amount,
          credit: 0,
          createdBy: userId ?? null,
        },
      })
      // Reverse the payment (debit) recognised when the expense was paid.
      if (existing.status === 'PAID') {
        await tx.supplierLedgerEntry.create({
          data: {
            supplierId: options.supplierId,
            entryType: 'PURCHASE_INVOICE',
            entryDate: new Date(),
            referenceType: 'expense_reversal',
            referenceId: id,
            documentNumber: null,
            description: `Reversal of expense payment ${id}`,
            debit: 0,
            credit: amount,
            createdBy: userId ?? null,
          },
        })
      }
    })
    await eventBus.emit('finance.expense.ledger.reversed', {
      expenseId: id,
      supplierId: options.supplierId,
      amount,
    })
  }

  await eventBus.emit('finance.expense.voided', { expense: voided })
  return voided
}

/* ========================================================================
   Organization bank accounts
   ======================================================================== */

export const createOrganizationBankAccount = async (
  organizationId: number,
  data: OrganizationBankAccountCreateInput
) => {
  requireNonEmpty(data.bankName, 'Bank name')
  requireNonEmpty(data.accountName, 'Account name')
  requireNonEmpty(data.accountNumber, 'Account number')

  const account = await createBankAccountRepo(organizationId, {
    bankName: data.bankName.trim(),
    accountName: data.accountName.trim(),
    accountNumber: data.accountNumber.trim(),
    branchName: data.branchName,
    branchCode: data.branchCode,
    accountType: data.accountType || 'CURRENT',
    currency: data.currency || 'NPR',
    active: data.active ?? true,
  })

  await eventBus.emit('finance.bankAccount.created', { account, organizationId })
  return account
}

export const getOrganizationBankAccount = (id: string, organizationId: number) =>
  getBankAccountRepo(id, organizationId)

export const listActiveOrganizationBankAccounts = (organizationId: number) =>
  listActiveBankAccountsRepo(organizationId)

export const listOrganizationBankAccounts = (organizationId: number) =>
  listBankAccountsRepo(organizationId)

export const updateOrganizationBankAccount = async (
  id: string,
  organizationId: number,
  data: OrganizationBankAccountUpdateInput
) => {
  const updated = await updateBankAccountRepo(id, organizationId, data)
  await eventBus.emit('finance.bankAccount.updated', {
    accountId: id,
    organizationId,
    changes: data,
  })
  return updated
}

export const deactivateOrganizationBankAccount = async (id: string, organizationId: number) => {
  const deactivated = await deactivateBankAccountRepo(id, organizationId)
  await eventBus.emit('finance.bankAccount.deactivated', {
    accountId: id,
    organizationId,
  })
  return deactivated
}

/* ========================================================================
   Manufacturing cost ledger (overhead absorption)
   ======================================================================== */

/**
 * Allocates manufacturing overhead to a period/production order and enforces
 * fullyAbsorbedCost = baseCost + allocatedOverhead before persisting.
 */
export const allocateManufacturingOverhead = async (
  data: ManufacturingCostLedgerEntryInput,
  userId?: number
) => {
  requireNonEmpty(data.expenseBucket, 'Expense bucket')

  const periodStart = data.periodStart ? new Date(data.periodStart) : new Date()
  const periodEnd = data.periodEnd ? new Date(data.periodEnd) : new Date()
  if (periodEnd < periodStart) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'periodEnd must be on or after periodStart')
  }

  const baseCost = dec(data.baseCost)
  const allocatedOverhead = dec(data.allocatedOverhead)
  const { fullyAbsorbedCost, overheadRate } = computeCostLedger(baseCost, allocatedOverhead)

  const entry = await allocateOverheadRepo({
    ...data,
    periodStart,
    periodEnd,
    expenseBucket: data.expenseBucket.trim(),
    allocationBasis: data.allocationBasis || 'PRODUCTION_BASE_COST',
    baseCost,
    allocatedOverhead,
    fullyAbsorbedCost,
    overheadRate,
    currency: data.currency || 'NPR',
    source: data.source || 'OPERATIONS_SUMMARY',
    createdBy: data.createdBy ?? userId ?? undefined,
  } as ManufacturingCostLedgerEntryInput)

  await eventBus.emit('finance.costLedger.allocated', {
    costLedgerEntry: entry,
    baseCost,
    allocatedOverhead,
    fullyAbsorbedCost,
  })
  return entry
}

export const createManufacturingCostLedgerEntry = async (data: ManufacturingCostLedgerEntryInput) => {
  requireNonEmpty(data.expenseBucket, 'Expense bucket')

  const baseCost = dec(data.baseCost)
  const allocatedOverhead = dec(data.allocatedOverhead)
  const { fullyAbsorbedCost, overheadRate } = computeCostLedger(baseCost, allocatedOverhead)

  const entry = await createCostLedgerEntryRepo({
    ...data,
    periodStart: data.periodStart ? new Date(data.periodStart) : new Date(),
    periodEnd: data.periodEnd ? new Date(data.periodEnd) : new Date(),
    expenseBucket: data.expenseBucket.trim(),
    allocationBasis: data.allocationBasis || 'PRODUCTION_BASE_COST',
    baseCost,
    allocatedOverhead,
    fullyAbsorbedCost,
    overheadRate,
    currency: data.currency || 'NPR',
    source: data.source || 'OPERATIONS_SUMMARY',
    createdBy: data.createdBy ?? undefined,
  } as ManufacturingCostLedgerEntryInput)

  await eventBus.emit('finance.costLedger.created', { costLedgerEntry: entry })
  return entry
}

export const getManufacturingCostLedgerEntry = async (id: string) => getCostLedgerEntryRepo(id)

export const listManufacturingCostLedgerEntries = async (opts: {
  skip?: number
  take?: number
  productionOrderId?: string
  expenseId?: string
  expenseBucket?: string
  from?: string | Date
  to?: string | Date
} = {}) => {
  return listCostLedgerEntriesRepo({
    skip: opts.skip ?? 0,
    take: opts.take ?? 20,
    productionOrderId: opts.productionOrderId,
    expenseId: opts.expenseId,
    expenseBucket: opts.expenseBucket,
    from: opts.from,
    to: opts.to,
  })
}

export const updateManufacturingCostLedgerEntry = async (
  id: string,
  data: ManufacturingCostLedgerEntryUpdateInput
) => {
  const existing = await getCostLedgerEntryRepo(id)
  if (!existing) {
    throw new AppError(
      404,
      ERROR_CODES.NOT_FOUND,
      'Manufacturing cost ledger entry not found'
    )
  }

  const baseCost = data.baseCost !== undefined ? dec(data.baseCost) : dec(existing.baseCost)
  const allocatedOverhead =
    data.allocatedOverhead !== undefined ? dec(data.allocatedOverhead) : dec(existing.allocatedOverhead)
  const { fullyAbsorbedCost, overheadRate } = computeCostLedger(baseCost, allocatedOverhead)

  const updateData: Record<string, unknown> = {}
  if (data.productionOrderId !== undefined) {
    updateData.productionOrderId = data.productionOrderId ?? null
  }
  if (data.expenseId !== undefined) {
    updateData.expenseId = data.expenseId ?? null
  }
  if (data.periodStart !== undefined) {
    updateData.periodStart = data.periodStart ? new Date(data.periodStart) : undefined
  }
  if (data.periodEnd !== undefined) {
    updateData.periodEnd = data.periodEnd ? new Date(data.periodEnd) : undefined
  }
  if (data.expenseBucket !== undefined) {
    updateData.expenseBucket = data.expenseBucket.trim()
  }
  if (data.allocationBasis !== undefined) {
    updateData.allocationBasis = data.allocationBasis
  }
  if (data.baseCost !== undefined) {
    updateData.baseCost = baseCost
  }
  if (data.allocatedOverhead !== undefined) {
    updateData.allocatedOverhead = allocatedOverhead
  }
  updateData.fullyAbsorbedCost = fullyAbsorbedCost
  updateData.overheadRate = overheadRate
  if (data.currency !== undefined) {
    updateData.currency = data.currency
  }
  if (data.source !== undefined) {
    updateData.source = data.source
  }

  const updated = await updateCostLedgerEntryRepo(id, updateData)
  await eventBus.emit('finance.costLedger.updated', { costLedgerEntry: updated })
  return updated
}

export const countManufacturingCostLedgerEntries = async (opts: {
  productionOrderId?: string
  expenseId?: string
  expenseBucket?: string
} = {}) => countCostLedgerEntriesRepo(opts)
