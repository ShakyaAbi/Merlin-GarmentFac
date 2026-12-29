import { AppError } from '../../../src/core/errors'

/* ------------------------------------------------------------------ */
/*  Prisma model mocks                                                */
/* ------------------------------------------------------------------ */

const expenseCreate = jest.fn()
const expenseFindUnique = jest.fn()
const expenseFindMany = jest.fn()
const expenseUpdate = jest.fn()
const expenseCount = jest.fn()

const organizationBankAccountCreate = jest.fn()
const organizationBankAccountFindFirst = jest.fn()
const organizationBankAccountFindMany = jest.fn()
const organizationBankAccountUpdate = jest.fn()
const organizationBankAccountCount = jest.fn()

const manufacturingCostLedgerEntryCreate = jest.fn()
const manufacturingCostLedgerEntryFindUnique = jest.fn()
const manufacturingCostLedgerEntryFindMany = jest.fn()
const manufacturingCostLedgerEntryUpdate = jest.fn()
const manufacturingCostLedgerEntryCount = jest.fn()

const tx = {
  expense: {
    create: expenseCreate,
    findUnique: expenseFindUnique,
    findMany: expenseFindMany,
    update: expenseUpdate,
    count: expenseCount,
  },
  organizationBankAccount: {
    create: organizationBankAccountCreate,
    findFirst: organizationBankAccountFindFirst,
    findMany: organizationBankAccountFindMany,
    update: organizationBankAccountUpdate,
    count: organizationBankAccountCount,
  },
  manufacturingCostLedgerEntry: {
    create: manufacturingCostLedgerEntryCreate,
    findUnique: manufacturingCostLedgerEntryFindUnique,
    findMany: manufacturingCostLedgerEntryFindMany,
    update: manufacturingCostLedgerEntryUpdate,
    count: manufacturingCostLedgerEntryCount,
  },
}

jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => {
    const instance: any = {
      $transaction: jest
        .fn()
        .mockImplementation(async (callback: (tx: any) => unknown) => callback(tx)),
    }
    Object.assign(instance, tx)
    return instance
  }),
}))

/* ------------------------------------------------------------------ */
/*  Repository imports                                                */
/* ------------------------------------------------------------------ */

import {
  createExpense,
  getExpense,
  listExpenses,
  updateExpense,
  voidExpense,
  countExpenses,
  type ExpenseCreateInput,
} from '../repositories/expenseRepository'
import {
  createOrganizationBankAccount,
  getOrganizationBankAccount,
  listActiveOrganizationBankAccounts,
  listOrganizationBankAccounts,
  updateOrganizationBankAccount,
  deactivateOrganizationBankAccount,
} from '../repositories/organizationBankAccountRepository'
import {
  createManufacturingCostLedgerEntry,
  getManufacturingCostLedgerEntry,
  listManufacturingCostLedgerEntries,
  updateManufacturingCostLedgerEntry,
  countManufacturingCostLedgerEntries,
  allocateManufacturingOverhead,
} from '../repositories/manufacturingCostLedgerRepository'

const resetMocks = () => {
  expenseCreate.mockReset()
  expenseFindUnique.mockReset()
  expenseFindMany.mockReset()
  expenseUpdate.mockReset()
  expenseCount.mockReset()
  organizationBankAccountCreate.mockReset()
  organizationBankAccountFindFirst.mockReset()
  organizationBankAccountFindMany.mockReset()
  organizationBankAccountUpdate.mockReset()
  organizationBankAccountCount.mockReset()
  manufacturingCostLedgerEntryCreate.mockReset()
  manufacturingCostLedgerEntryFindUnique.mockReset()
  manufacturingCostLedgerEntryFindMany.mockReset()
  manufacturingCostLedgerEntryUpdate.mockReset()
  manufacturingCostLedgerEntryCount.mockReset()
}

beforeEach(() => {
  resetMocks()
})

const now = new Date('2026-06-12T00:00:00.000Z')

describe('expenseRepository', () => {
  test('createExpense validates category and description are required', async () => {
    await expect(
      createExpense({ category: '', description: '' } as ExpenseCreateInput)
    ).rejects.toMatchObject({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
    })
    expect(expenseCreate).not.toHaveBeenCalled()
  })

  test('createExpense creates an expense with defaults and trimmed fields', async () => {
    const created = {
      id: 'exp_1',
      expenseNumber: 'EXP-001',
      category: 'Utilities',
      description: 'Factory rent',
      amount: 1200,
      currency: 'NPR',
      status: 'APPROVED',
    }
    expenseCreate.mockResolvedValueOnce(created)

    const result = await createExpense(
      {
        category: '  Utilities  ',
        description: '  Factory rent  ',
        amount: 1200,
        createdBy: 7,
      },
      7
    )

    expect(expenseCreate).toHaveBeenCalledWith({
      data: {
        expenseDate: expect.any(Date),
        category: 'Utilities',
        vendor: null,
        description: 'Factory rent',
        amount: 1200,
        currency: 'NPR',
        status: 'APPROVED',
        paymentDate: null,
        notes: null,
        createdBy: 7,
        updatedBy: 7,
      },
    })
    expect(result).toBe(created)
  })

  test('createExpense uses supplied expenseDate, currency, status and paymentDate', async () => {
    const created = { id: 'exp_1', category: 'Rent', amount: 500 }
    expenseCreate.mockResolvedValueOnce(created)
    const expenseDate = new Date('2026-05-01T00:00:00.000Z')
    const paymentDate = new Date('2026-05-02T00:00:00.000Z')

    await createExpense(
      {
        category: 'Rent',
        description: 'May rent',
        amount: 500,
        currency: 'USD',
        status: 'PAID',
        expenseDate,
        paymentDate,
        notes: 'paid via bank',
      },
      3
    )

    const [call] = expenseCreate.mock.calls[0]
    expect(call.data.expenseDate).toEqual(expenseDate)
    expect(call.data.currency).toBe('USD')
    expect(call.data.status).toBe('PAID')
    expect(call.data.paymentDate).toEqual(paymentDate)
    expect(call.data.notes).toBe('paid via bank')
    expect(call.data.createdBy).toBe(3)
    expect(call.data.updatedBy).toBe(3)
  })

  test('getExpense returns the expense', async () => {
    const expense = { id: 'exp_1', category: 'Rent', description: 'May rent' }
    expenseFindUnique.mockResolvedValueOnce(expense)

    const result = await getExpense('exp_1')

    expect(expenseFindUnique).toHaveBeenCalledWith({ where: { id: 'exp_1' } })
    expect(result).toBe(expense)
  })

  test('getExpense throws NOT_FOUND when missing', async () => {
    expenseFindUnique.mockResolvedValueOnce(null)
    await expect(getExpense('missing')).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'Expense not found',
    })
  })

  test('listExpenses filters by status, category and search, ordered by expenseDate desc', async () => {
    expenseFindMany.mockResolvedValueOnce([])
    await listExpenses({
      skip: 0,
      take: 20,
      status: 'PAID',
      category: 'rent',
      search: 'factory',
    })
    expect(expenseFindMany).toHaveBeenCalledWith({
      where: {
        status: 'PAID',
        category: { contains: 'rent', mode: 'insensitive' },
        OR: [
          { expenseNumber: { contains: 'factory', mode: 'insensitive' } },
          { category: { contains: 'factory', mode: 'insensitive' } },
          { vendor: { contains: 'factory', mode: 'insensitive' } },
          { description: { contains: 'factory', mode: 'insensitive' } },
        ],
      },
      skip: 0,
      take: 20,
      orderBy: { expenseDate: 'desc' },
    })
  })

  test('updateExpense applies changes and trims category/description', async () => {
    const existing = { id: 'exp_1', category: 'Rent', description: 'Old' }
    const updated = { id: 'exp_1', category: 'Rent', description: 'New' }
    expenseFindUnique.mockResolvedValueOnce(existing)
    expenseUpdate.mockResolvedValueOnce(updated)

    const result = await updateExpense('exp_1', {
      category: '  Rent  ',
      description: '  New  ',
      amount: 700,
    })

    expect(expenseUpdate).toHaveBeenCalledWith({
      where: { id: 'exp_1' },
      data: {
        category: 'Rent',
        description: 'New',
        amount: 700,
        currency: undefined,
        status: undefined,
        paymentDate: undefined,
        notes: undefined,
        updatedBy: undefined,
      },
    })
    expect(result).toBe(updated)
  })

  test('updateExpense throws NOT_FOUND when missing', async () => {
    expenseFindUnique.mockResolvedValueOnce(null)
    await expect(updateExpense('missing', { category: 'X' })).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
    })
  })

  test('updateExpense throws NOT_FOUND on Prisma P2025', async () => {
    expenseFindUnique.mockResolvedValueOnce({ id: 'exp_1' })
    expenseUpdate.mockRejectedValueOnce(
      Object.assign(new Error('Not found'), { code: 'P2025' })
    )
    await expect(updateExpense('exp_1', { category: 'X' })).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
    })
  })

  test('voidExpense soft-deletes by setting deletedAt and status VOID', async () => {
    const existing = { id: 'exp_1', category: 'Rent' }
    const voided = { id: 'exp_1', status: 'VOID', deletedAt: now }
    expenseFindUnique.mockResolvedValueOnce(existing)
    expenseUpdate.mockResolvedValueOnce(voided)

    const result = await voidExpense('exp_1', 9)

    const [options] = expenseUpdate.mock.calls[0]
    expect(options.where).toEqual({ id: 'exp_1' })
    expect(options.data.status).toBe('VOID')
    expect(options.data.deletedAt).toEqual(expect.any(Date))
    expect(options.data.updatedBy).toBe(9)
    expect(result).toBe(voided)
  })

  test('voidExpense throws NOT_FOUND when missing', async () => {
    expenseFindUnique.mockResolvedValueOnce(null)
    await expect(voidExpense('missing')).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
    })
  })

  test('countExpenses applies status/category/search filters', async () => {
    expenseCount.mockResolvedValueOnce(3)
    const total = await countExpenses({ status: 'APPROVED', category: 'rent', search: 'factory' })
    expect(expenseCount).toHaveBeenCalledWith({
      where: {
        status: 'APPROVED',
        category: { contains: 'rent', mode: 'insensitive' },
        OR: [
          { expenseNumber: { contains: 'factory', mode: 'insensitive' } },
          { category: { contains: 'factory', mode: 'insensitive' } },
          { vendor: { contains: 'factory', mode: 'insensitive' } },
          { description: { contains: 'factory', mode: 'insensitive' } },
        ],
      },
    })
    expect(total).toBe(3)
  })
})

describe('organizationBankAccountRepository', () => {
  test('createOrganizationBankAccount creates an account with defaults', async () => {
    const created = {
      id: 'ba_1',
      organizationId: 1,
      bankName: 'Nabil Bank',
      accountName: 'Operating',
      accountNumber: '1234567890',
      active: true,
    }
    organizationBankAccountCreate.mockResolvedValueOnce(created)

    const result = await createOrganizationBankAccount(1, {
      bankName: 'Nabil Bank',
      accountName: 'Operating',
      accountNumber: '1234567890',
    })

    expect(organizationBankAccountCreate).toHaveBeenCalledWith({
      data: {
        organizationId: 1,
        bankName: 'Nabil Bank',
        accountName: 'Operating',
        accountNumber: '1234567890',
        branchName: undefined,
        branchCode: undefined,
        accountType: 'CURRENT',
        currency: 'NPR',
        active: true,
      },
    })
    expect(result).toBe(created)
  })

  test('createOrganizationBankAccount accepts branchCode, accountType, currency and active overrides', async () => {
    const created = { id: 'ba_1', organizationId: 1 }
    organizationBankAccountCreate.mockResolvedValueOnce(created)

    await createOrganizationBankAccount(1, {
      bankName: 'Bank',
      accountName: 'Acc',
      accountNumber: '1',
      branchName: 'Main',
      branchCode: 'BR-1',
      accountType: 'SAVINGS',
      currency: 'USD',
      active: false,
    })

    const [call] = organizationBankAccountCreate.mock.calls[0]
    expect(call.data).toMatchObject({
      branchName: 'Main',
      branchCode: 'BR-1',
      accountType: 'SAVINGS',
      currency: 'USD',
      active: false,
    })
  })

  test('getOrganizationBankAccount returns an active account for the organization', async () => {
    const account = { id: 'ba_1', organizationId: 1, active: true }
    organizationBankAccountFindFirst.mockResolvedValueOnce(account)

    const result = await getOrganizationBankAccount('ba_1', 1)

    expect(organizationBankAccountFindFirst).toHaveBeenCalledWith({
      where: { id: 'ba_1', organizationId: 1, active: true },
    })
    expect(result).toBe(account)
  })

  test('getOrganizationBankAccount returns null when inactive or wrong org', async () => {
    organizationBankAccountFindFirst.mockResolvedValueOnce(null)
    const result = await getOrganizationBankAccount('ba_1', 1)
    expect(result).toBeNull()
  })

  test('listActiveOrganizationBankAccounts lists active accounts ordered', async () => {
    organizationBankAccountFindMany.mockResolvedValueOnce([])
    await listActiveOrganizationBankAccounts(1)
    expect(organizationBankAccountFindMany).toHaveBeenCalledWith({
      where: { organizationId: 1, active: true },
      orderBy: [{ bankName: 'asc' }, { branchName: 'asc' }, { accountName: 'asc' }],
    })
  })

  test('listOrganizationBankAccounts lists all accounts for an organization', async () => {
    organizationBankAccountFindMany.mockResolvedValueOnce([])
    await listOrganizationBankAccounts(1)
    expect(organizationBankAccountFindMany).toHaveBeenCalledWith({
      where: { organizationId: 1 },
      orderBy: [{ bankName: 'asc' }, { branchName: 'asc' }, { accountName: 'asc' }],
    })
  })

  test('updateOrganizationBankAccount applies changes scoped to org', async () => {
    const existing = { id: 'ba_1', organizationId: 1, active: true }
    const updated = { id: 'ba_1', bankName: 'Renamed Bank' }
    organizationBankAccountFindFirst.mockResolvedValueOnce(existing)
    organizationBankAccountUpdate.mockResolvedValueOnce(updated)

    const result = await updateOrganizationBankAccount('ba_1', 1, {
      bankName: 'Renamed Bank',
      branchCode: 'BR-2',
    })

    expect(organizationBankAccountUpdate).toHaveBeenCalledWith({
      where: { id: 'ba_1', organizationId: 1 },
      data: { bankName: 'Renamed Bank', branchCode: 'BR-2' },
    })
    expect(result).toBe(updated)
  })

  test('updateOrganizationBankAccount throws NOT_FOUND when not active or missing', async () => {
    organizationBankAccountFindFirst.mockResolvedValueOnce(null)
    await expect(
      updateOrganizationBankAccount('ba_1', 1, { bankName: 'X' })
    ).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' })
  })

  test('deactivateOrganizationBankAccount sets active false', async () => {
    const existing = { id: 'ba_1', organizationId: 1, active: true }
    const deactivated = { id: 'ba_1', active: false }
    organizationBankAccountFindFirst.mockResolvedValueOnce(existing)
    organizationBankAccountUpdate.mockResolvedValueOnce(deactivated)

    const result = await deactivateOrganizationBankAccount('ba_1', 1)

    expect(organizationBankAccountUpdate).toHaveBeenCalledWith({
      where: { id: 'ba_1', organizationId: 1 },
      data: { active: false },
    })
    expect(result).toBe(deactivated)
  })
})

describe('manufacturingCostLedgerRepository', () => {
  test('allocateManufacturingOverhead enforces fullyAbsorbedCost = baseCost + allocatedOverhead', async () => {
    const created = {
      id: 'mcle_1',
      productionOrderId: 'po_1',
      expenseId: 'exp_1',
      expenseBucket: 'Factory overhead',
      baseCost: 1000,
      allocatedOverhead: 250,
      fullyAbsorbedCost: 1250,
      overheadRate: 0.25,
    }
    manufacturingCostLedgerEntryCreate.mockResolvedValueOnce(created)

    const result = await allocateManufacturingOverhead({
      productionOrderId: 'po_1',
      periodStart: new Date('2026-06-01T00:00:00.000Z'),
      periodEnd: new Date('2026-06-30T23:59:59.999Z'),
      expenseId: 'exp_1',
      expenseBucket: 'Factory overhead',
      baseCost: 1000,
      allocatedOverhead: 250,
      createdBy: 7,
    })

    expect(manufacturingCostLedgerEntryCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        productionOrderId: 'po_1',
        expenseId: 'exp_1',
        expenseBucket: 'Factory overhead',
        baseCost: 1000,
        allocatedOverhead: 250,
        fullyAbsorbedCost: 1250,
        overheadRate: 0.25,
        currency: 'NPR',
        source: 'OPERATIONS_SUMMARY',
        createdBy: 7,
      }),
    })
    expect(result).toBe(created)
  })

  test('allocateManufacturingOverhead sets overheadRate to 0 when baseCost is 0', async () => {
    const created = { id: 'mcle_1', baseCost: 0, allocatedOverhead: 100, fullyAbsorbedCost: 100, overheadRate: 0 }
    manufacturingCostLedgerEntryCreate.mockResolvedValueOnce(created)

    await allocateManufacturingOverhead({
      productionOrderId: 'po_1',
      periodStart: now,
      periodEnd: now,
      expenseBucket: 'Factory overhead',
      baseCost: 0,
      allocatedOverhead: 100,
    })

    const [call] = manufacturingCostLedgerEntryCreate.mock.calls[0]
    expect(call.data.fullyAbsorbedCost).toBe(100)
    expect(call.data.overheadRate).toBe(0)
  })

  test('createManufacturingCostLedgerEntry creates a ledger entry', async () => {
    const created = { id: 'mcle_1', expenseBucket: 'Production labor', baseCost: 400 }
    manufacturingCostLedgerEntryCreate.mockResolvedValueOnce(created)

    const result = await createManufacturingCostLedgerEntry({
      productionOrderId: 'po_1',
      periodStart: now,
      periodEnd: now,
      expenseBucket: 'Production labor',
      baseCost: 400,
      allocatedOverhead: 100,
      createdBy: 7,
    })

    expect(manufacturingCostLedgerEntryCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        productionOrderId: 'po_1',
        expenseBucket: 'Production labor',
        baseCost: 400,
        allocatedOverhead: 100,
        fullyAbsorbedCost: 500,
        overheadRate: 0.25,
        createdBy: 7,
      }),
    })
    expect(result).toBe(created)
  })

  test('createManufacturingCostLedgerEntry links an expense when expenseId is provided', async () => {
    const created = { id: 'mcle_1', expenseId: 'exp_1' }
    manufacturingCostLedgerEntryCreate.mockResolvedValueOnce(created)

    await createManufacturingCostLedgerEntry({
      expenseId: 'exp_1',
      periodStart: now,
      periodEnd: now,
      expenseBucket: 'Factory overhead',
      baseCost: 0,
      allocatedOverhead: 300,
    })

    const [call] = manufacturingCostLedgerEntryCreate.mock.calls[0]
    expect(call.data.expenseId).toBe('exp_1')
  })

  test('getManufacturingCostLedgerEntry returns the entry', async () => {
    const entry = { id: 'mcle_1', expenseBucket: 'Factory overhead' }
    manufacturingCostLedgerEntryFindUnique.mockResolvedValueOnce(entry)

    const result = await getManufacturingCostLedgerEntry('mcle_1')

    expect(manufacturingCostLedgerEntryFindUnique).toHaveBeenCalledWith({
      where: { id: 'mcle_1' },
    })
    expect(result).toBe(entry)
  })

  test('getManufacturingCostLedgerEntry throws NOT_FOUND when missing', async () => {
    manufacturingCostLedgerEntryFindUnique.mockResolvedValueOnce(null)
    await expect(getManufacturingCostLedgerEntry('missing')).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
    })
  })

  test('listManufacturingCostLedgerEntries filters by period, production order, expense and bucket', async () => {
    manufacturingCostLedgerEntryFindMany.mockResolvedValueOnce([])
    await listManufacturingCostLedgerEntries({
      skip: 0,
      take: 20,
      productionOrderId: 'po_1',
      expenseId: 'exp_1',
      expenseBucket: 'Factory overhead',
      from: '2026-06-01',
      to: '2026-06-30',
    })
    expect(manufacturingCostLedgerEntryFindMany).toHaveBeenCalledWith({
      where: {
        productionOrderId: 'po_1',
        expenseId: 'exp_1',
        expenseBucket: 'Factory overhead',
        periodStart: { gte: expect.any(Date) },
        periodEnd: { lte: expect.any(Date) },
      },
      skip: 0,
      take: 20,
      orderBy: { periodStart: 'desc' },
    })
  })

  test('listManufacturingCostLedgerEntries paginates and defaults ordering', async () => {
    manufacturingCostLedgerEntryFindMany.mockResolvedValueOnce([])
    await listManufacturingCostLedgerEntries({})
    expect(manufacturingCostLedgerEntryFindMany).toHaveBeenCalledWith({
      where: {},
      skip: 0,
      take: 20,
      orderBy: { periodStart: 'desc' },
    })
  })

  test('updateManufacturingCostLedgerEntry recomputes fullyAbsorbedCost and overheadRate', async () => {
    const existing = {
      id: 'mcle_1',
      baseCost: 1000,
      allocatedOverhead: 200,
      fullyAbsorbedCost: 1200,
    }
    const updated = { id: 'mcle_1', allocatedOverhead: 300, fullyAbsorbedCost: 1300, overheadRate: 0.3 }
    manufacturingCostLedgerEntryFindUnique.mockResolvedValueOnce(existing)
    manufacturingCostLedgerEntryUpdate.mockResolvedValueOnce(updated)

    const result = await updateManufacturingCostLedgerEntry('mcle_1', {
      allocatedOverhead: 300,
    })

    expect(manufacturingCostLedgerEntryUpdate).toHaveBeenCalledWith({
      where: { id: 'mcle_1' },
      data: expect.objectContaining({
        allocatedOverhead: 300,
        fullyAbsorbedCost: 1300,
        overheadRate: 0.3,
      }),
    })
    expect(result).toBe(updated)
  })

  test('updateManufacturingCostLedgerEntry throws NOT_FOUND when missing', async () => {
    manufacturingCostLedgerEntryFindUnique.mockResolvedValueOnce(null)
    await expect(
      updateManufacturingCostLedgerEntry('missing', { allocatedOverhead: 10 })
    ).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' })
  })

  test('countManufacturingCostLedgerEntries applies filters', async () => {
    manufacturingCostLedgerEntryCount.mockResolvedValueOnce(4)
    const total = await countManufacturingCostLedgerEntries({
      productionOrderId: 'po_1',
      expenseBucket: 'Factory overhead',
    })
    expect(manufacturingCostLedgerEntryCount).toHaveBeenCalledWith({
      where: { productionOrderId: 'po_1', expenseBucket: 'Factory overhead' },
    })
    expect(total).toBe(4)
  })
})
