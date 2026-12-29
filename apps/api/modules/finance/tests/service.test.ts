import { AppError, ERROR_CODES } from '../../../src/core/errors'
import { eventBus } from '../../../src/core/events'

/* ------------------------------------------------------------------ */
/*  Repository mocks                                                  */
/* ------------------------------------------------------------------ */

// expenseRepository
const createExpenseRepo = jest.fn()
const getExpenseRepo = jest.fn()
const listExpensesRepo = jest.fn()
const countExpensesRepo = jest.fn()
const updateExpenseRepo = jest.fn()
const voidExpenseRepo = jest.fn()

// organizationBankAccountRepository
const createBankAccountRepo = jest.fn()
const getBankAccountRepo = jest.fn()
const listActiveBankAccountsRepo = jest.fn()
const listBankAccountsRepo = jest.fn()
const updateBankAccountRepo = jest.fn()
const deactivateBankAccountRepo = jest.fn()

// manufacturingCostLedgerRepository
const allocateOverheadRepo = jest.fn()
const createCostLedgerEntryRepo = jest.fn()
const getCostLedgerEntryRepo = jest.fn()
const listCostLedgerEntriesRepo = jest.fn()
const updateCostLedgerEntryRepo = jest.fn()
const countCostLedgerEntriesRepo = jest.fn()

/* ------------------------------------------------------------------ */
/*  Prisma surface used directly by the service                       */
/*  (double-entry ledger entries posted inside prisma.$transaction)   */
/* ------------------------------------------------------------------ */

const supplierLedgerEntryCreate = jest.fn()
const customerLedgerEntryCreate = jest.fn()
const prismaMock = {
  supplierLedgerEntry: { create: supplierLedgerEntryCreate },
  customerLedgerEntry: { create: customerLedgerEntryCreate },
  $transaction: jest.fn(async (callback: (tx: any) => unknown) => callback(prismaMock)),
} as any

jest.mock('../repositories/expenseRepository', () => ({
  createExpense: createExpenseRepo,
  getExpense: getExpenseRepo,
  listExpenses: listExpensesRepo,
  countExpenses: countExpensesRepo,
  updateExpense: updateExpenseRepo,
  voidExpense: voidExpenseRepo,
}))
jest.mock('../repositories/organizationBankAccountRepository', () => ({
  createOrganizationBankAccount: createBankAccountRepo,
  getOrganizationBankAccount: getBankAccountRepo,
  listActiveOrganizationBankAccounts: listActiveBankAccountsRepo,
  listOrganizationBankAccounts: listBankAccountsRepo,
  updateOrganizationBankAccount: updateBankAccountRepo,
  deactivateOrganizationBankAccount: deactivateBankAccountRepo,
}))
jest.mock('../repositories/manufacturingCostLedgerRepository', () => ({
  allocateManufacturingOverhead: allocateOverheadRepo,
  createManufacturingCostLedgerEntry: createCostLedgerEntryRepo,
  getManufacturingCostLedgerEntry: getCostLedgerEntryRepo,
  listManufacturingCostLedgerEntries: listCostLedgerEntriesRepo,
  updateManufacturingCostLedgerEntry: updateCostLedgerEntryRepo,
  countManufacturingCostLedgerEntries: countCostLedgerEntriesRepo,
}))
jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => prismaMock),
}))

const emitSpy = jest.spyOn(eventBus, 'emit')

import {
  createExpense,
  getExpense,
  listExpenses,
  countExpenses,
  updateExpense,
  voidExpense,
  type CreateExpenseInput,
} from '../services/financeService'
import {
  createOrganizationBankAccount,
  getOrganizationBankAccount,
  listActiveOrganizationBankAccounts,
  listOrganizationBankAccounts,
  updateOrganizationBankAccount,
  deactivateOrganizationBankAccount,
} from '../services/financeService'
import {
  allocateManufacturingOverhead,
  createManufacturingCostLedgerEntry,
  getManufacturingCostLedgerEntry,
  listManufacturingCostLedgerEntries,
  updateManufacturingCostLedgerEntry,
  countManufacturingCostLedgerEntries,
} from '../services/financeService'

const now = new Date('2026-06-12T00:00:00.000Z')

const resetRepoDefaults = () => {
  createExpenseRepo.mockResolvedValue({
    id: 'exp_1',
    expenseNumber: 'EXP-001',
    category: 'Utilities',
    amount: 1200,
    status: 'APPROVED',
  })
  getExpenseRepo.mockResolvedValue({ id: 'exp_1', category: 'Utilities', amount: 1200, status: 'APPROVED' })
  listExpensesRepo.mockResolvedValue([])
  countExpensesRepo.mockResolvedValue(0)
  updateExpenseRepo.mockResolvedValue({ id: 'exp_1', category: 'Utilities', amount: 1300 })
  voidExpenseRepo.mockResolvedValue({ id: 'exp_1', status: 'VOID', deletedAt: now })

  createBankAccountRepo.mockResolvedValue({
    id: 'ba_1',
    organizationId: 1,
    bankName: 'Nabil Bank',
    accountName: 'Operating',
    active: true,
  })
  getBankAccountRepo.mockResolvedValue({
    id: 'ba_1',
    organizationId: 1,
    active: true,
  })
  listActiveBankAccountsRepo.mockResolvedValue([])
  listBankAccountsRepo.mockResolvedValue([])
  updateBankAccountRepo.mockResolvedValue({ id: 'ba_1', bankName: 'Renamed Bank' })
  deactivateBankAccountRepo.mockResolvedValue({ id: 'ba_1', active: false })

  allocateOverheadRepo.mockResolvedValue({
    id: 'mcle_1',
    expenseBucket: 'Factory overhead',
    baseCost: 1000,
    allocatedOverhead: 250,
    fullyAbsorbedCost: 1250,
    overheadRate: 0.25,
  })
  createCostLedgerEntryRepo.mockResolvedValue({
    id: 'mcle_1',
    expenseBucket: 'Factory overhead',
    baseCost: 400,
    allocatedOverhead: 100,
    fullyAbsorbedCost: 500,
    overheadRate: 0.25,
  })
  getCostLedgerEntryRepo.mockResolvedValue({
    id: 'mcle_1',
    expenseBucket: 'Factory overhead',
  })
  listCostLedgerEntriesRepo.mockResolvedValue([])
  updateCostLedgerEntryRepo.mockResolvedValue({
    id: 'mcle_1',
    allocatedOverhead: 300,
    fullyAbsorbedCost: 1300,
    overheadRate: 0.3,
  })
  countCostLedgerEntriesRepo.mockResolvedValue(0)
}

beforeEach(() => {
  jest.clearAllMocks()
  emitSpy.mockClear()
  prismaMock.$transaction.mockImplementation(async (callback: (tx: any) => unknown) => callback(prismaMock))
  resetRepoDefaults()
  supplierLedgerEntryCreate.mockResolvedValue({ id: 'sle_1' })
  customerLedgerEntryCreate.mockResolvedValue({ id: 'cle_1' })
})

afterAll(() => {
  emitSpy.mockRestore()
  eventBus.removeAllListeners()
})

const baseExpenseInput: CreateExpenseInput = {
  category: 'Utilities',
  description: 'Factory rent',
  amount: 1200,
  currency: 'NPR',
  status: 'APPROVED',
  createdBy: 7,
}

describe('financeService.createExpense', () => {
  test('rejects a blank category with VALIDATION_ERROR before touching the repository', async () => {
    await expect(createExpense({ ...baseExpenseInput, category: '   ' })).rejects.toMatchObject({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: 'Expense category is required',
    })
    expect(createExpenseRepo).not.toHaveBeenCalled()
    expect(emitSpy).not.toHaveBeenCalled()
  })

  test('rejects a blank description with VALIDATION_ERROR', async () => {
    await expect(createExpense({ ...baseExpenseInput, description: '   ' })).rejects.toMatchObject({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
    })
    expect(createExpenseRepo).not.toHaveBeenCalled()
    expect(emitSpy).not.toHaveBeenCalled()
  })

  test('rejects a negative amount with VALIDATION_ERROR', async () => {
    await expect(createExpense({ ...baseExpenseInput, amount: -50 })).rejects.toMatchObject({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: 'Expense amount must be zero or positive',
    })
    expect(createExpenseRepo).not.toHaveBeenCalled()
    expect(emitSpy).not.toHaveBeenCalled()
  })

  test('creates an expense with trimmed fields, defaults and userId, and emits finance.expense.created', async () => {
    const created = { id: 'exp_1', category: 'Utilities', description: 'Factory rent', amount: 1200 }
    createExpenseRepo.mockResolvedValueOnce(created)

    const result = await createExpense(
      { category: '  Utilities  ', description: '  Factory rent  ', amount: 1200, createdBy: 7 },
      7
    )

    expect(createExpenseRepo).toHaveBeenCalledWith(
      expect.objectContaining({
        category: 'Utilities',
        description: 'Factory rent',
        amount: 1200,
      }),
      7
    )
    expect(result).toBe(created)
    expect(emitSpy).toHaveBeenCalledWith('finance.expense.created', { expense: created })
  })

  test('creates an expense without supplierId: no ledger entries are posted', async () => {
    const created = { id: 'exp_1', amount: 1200 }
    createExpenseRepo.mockResolvedValueOnce(created)

    await createExpense({ ...baseExpenseInput, supplierId: null })

    expect(createExpenseRepo).toHaveBeenCalledTimes(1)
    expect(supplierLedgerEntryCreate).not.toHaveBeenCalled()
    expect(customerLedgerEntryCreate).not.toHaveBeenCalled()
    expect(prismaMock.$transaction).not.toHaveBeenCalled()
    expect(emitSpy).toHaveBeenCalledWith('finance.expense.created', { expense: created })
    expect(emitSpy).not.toHaveBeenCalledWith('finance.expense.ledger.posted', expect.anything())
  })

  test('posts a double-entry credit ledger when the vendor is linked to a supplier', async () => {
    const created = { id: 'exp_1', amount: 1200 }
    createExpenseRepo.mockResolvedValueOnce(created)

    const result = await createExpense({ ...baseExpenseInput, supplierId: 'sup_1' }, 7)

    expect(result).toBe(created)
    expect(supplierLedgerEntryCreate).toHaveBeenCalledTimes(1)
    const ledgerCalls = supplierLedgerEntryCreate.mock.calls
    expect(ledgerCalls.length).toBe(1)
    const ledgerData = ledgerCalls[0]?.[0]?.data
    expect(ledgerData).toMatchObject({
      supplierId: 'sup_1',
      entryType: 'PURCHASE_INVOICE',
      referenceType: 'expense',
      referenceId: 'exp_1',
      documentNumber: null,
      description: 'Expense: Factory rent',
      debit: 0,
      credit: 1200,
      createdBy: 7,
    })
    expect(ledgerData.entryDate).toBeInstanceOf(Date)
    expect(customerLedgerEntryCreate).not.toHaveBeenCalled()
    expect(emitSpy).toHaveBeenCalledWith('finance.expense.ledger.posted', {
      expenseId: 'exp_1',
      supplierId: 'sup_1',
      amount: 1200,
    })
    expect(emitSpy).toHaveBeenCalledWith('finance.expense.created', { expense: created })
  })

  test('posts credit then debit ledger entries inside a transaction when the expense is paid', async () => {
    const created = { id: 'exp_1', amount: 1200, status: 'PAID' }
    createExpenseRepo.mockResolvedValueOnce(created)
    const paymentDate = new Date('2026-06-13T00:00:00.000Z')

    await createExpense({ ...baseExpenseInput, status: 'PAID', supplierId: 'sup_1', paymentDate })

    const [txCall] = prismaMock.$transaction.mock.calls
    expect(txCall).toHaveLength(1)
    const tx = txCall[0](prismaMock)
    await expect(tx).resolves.toBeUndefined()
    expect(supplierLedgerEntryCreate).toHaveBeenNthCalledWith(1, {
      data: expect.objectContaining({ entryType: 'PURCHASE_INVOICE', debit: 0, credit: 1200 }),
    })
    expect(supplierLedgerEntryCreate).toHaveBeenNthCalledWith(2, {
      data: expect.objectContaining({
        entryType: 'PAYMENT_MADE',
        debit: 1200,
        credit: 0,
        entryDate: paymentDate,
      }),
    })
    expect(customerLedgerEntryCreate).not.toHaveBeenCalled()
    expect(emitSpy).toHaveBeenCalledWith('finance.expense.ledger.posted', {
      expenseId: 'exp_1',
      supplierId: 'sup_1',
      amount: 1200,
    })
  })

  test('propagates repository errors and does not post ledger entries or emit', async () => {
    createExpenseRepo.mockRejectedValueOnce(
      Object.assign(new Error('dup'), { code: 'P2002', meta: { target: ['expenseNumber'] } })
    )
    await expect(createExpense({ ...baseExpenseInput })).rejects.toMatchObject({ code: 'P2002' })
    expect(supplierLedgerEntryCreate).not.toHaveBeenCalled()
    expect(emitSpy).not.toHaveBeenCalled()
  })
})

describe('financeService.getExpense', () => {
  test('returns the expense and passes the id to the repository', async () => {
    const expense = { id: 'exp_1', category: 'Utilities', amount: 1200 }
    getExpenseRepo.mockResolvedValueOnce(expense)

    const result = await getExpense('exp_1')

    expect(getExpenseRepo).toHaveBeenCalledWith('exp_1')
    expect(result).toBe(expense)
    expect(emitSpy).not.toHaveBeenCalled()
  })

  test('propagates NOT_FOUND from the repository', async () => {
    getExpenseRepo.mockRejectedValueOnce(new AppError(404, ERROR_CODES.NOT_FOUND, 'Expense not found'))
    await expect(getExpense('missing')).rejects.toMatchObject({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
    })
  })
})

describe('financeService.listExpenses', () => {
  test('passes pagination, status, category and search filters to the repository', async () => {
    listExpensesRepo.mockResolvedValueOnce([])
    await listExpenses({
      skip: 0,
      take: 20,
      status: 'PAID',
      category: 'rent',
      search: 'factory',
    })
    expect(listExpensesRepo).toHaveBeenCalledWith({
      skip: 0,
      take: 20,
      status: 'PAID',
      category: 'rent',
      search: 'factory',
    })
    expect(emitSpy).not.toHaveBeenCalled()
  })

  test('defaults to empty options', async () => {
    await listExpenses()
    expect(listExpensesRepo).toHaveBeenCalledWith({})
  })
})

describe('financeService.countExpenses', () => {
  test('applies filters and returns the total', async () => {
    countExpensesRepo.mockResolvedValueOnce(3)
    const total = await countExpenses({ status: 'APPROVED', category: 'rent', search: 'factory' })
    expect(countExpensesRepo).toHaveBeenCalledWith({
      status: 'APPROVED',
      category: 'rent',
      search: 'factory',
    })
    expect(total).toBe(3)
  })
})

describe('financeService.updateExpense', () => {
  test('applies changes and emits finance.expense.updated', async () => {
    const updated = { id: 'exp_1', category: 'Utilities', amount: 1300 }
    updateExpenseRepo.mockResolvedValueOnce(updated)

    const result = await updateExpense('exp_1', { category: '  Utilities  ', amount: 1300 }, 7)

    expect(updateExpenseRepo).toHaveBeenCalledWith('exp_1', expect.objectContaining({ category: 'Utilities', amount: 1300 }), 7)
    expect(result).toBe(updated)
    expect(emitSpy).toHaveBeenCalledWith('finance.expense.updated', { expense: updated })
  })

  test('propagates NOT_FOUND when the expense is missing', async () => {
    updateExpenseRepo.mockRejectedValueOnce(new AppError(404, ERROR_CODES.NOT_FOUND, 'Expense not found'))
    await expect(updateExpense('missing', { category: 'X' })).rejects.toMatchObject({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
    })
    expect(emitSpy).not.toHaveBeenCalled()
  })
})

describe('financeService.voidExpense', () => {
  test('voids the expense and emits finance.expense.voided without ledger entries', async () => {
    const voided = { id: 'exp_1', status: 'VOID', deletedAt: now }
    voidExpenseRepo.mockResolvedValueOnce(voided)

    const result = await voidExpense('exp_1', 9)

    expect(voidExpenseRepo).toHaveBeenCalledWith('exp_1', 9)
    expect(result).toBe(voided)
    expect(supplierLedgerEntryCreate).not.toHaveBeenCalled()
    expect(emitSpy).toHaveBeenCalledWith('finance.expense.voided', { expense: voided })
  })

  test('posts reversing ledger entries when a supplierId is supplied', async () => {
    const existing = { id: 'exp_1', amount: 1200, status: 'PAID', category: 'Utilities' }
    getExpenseRepo.mockResolvedValueOnce(existing)
    const voided = { id: 'exp_1', status: 'VOID', deletedAt: now }
    voidExpenseRepo.mockResolvedValueOnce(voided)

    const result = await voidExpense('exp_1', 9, { supplierId: 'sup_1' })

    expect(result).toBe(voided)
    expect(supplierLedgerEntryCreate).toHaveBeenNthCalledWith(1, {
      data: expect.objectContaining({ entryType: 'PAYMENT_MADE', debit: 1200, credit: 0 }),
    })
    expect(supplierLedgerEntryCreate).toHaveBeenNthCalledWith(2, {
      data: expect.objectContaining({ entryType: 'PURCHASE_INVOICE', debit: 0, credit: 1200 }),
    })
    expect(emitSpy).toHaveBeenCalledWith('finance.expense.ledger.reversed', {
      expenseId: 'exp_1',
      supplierId: 'sup_1',
      amount: 1200,
    })
    expect(emitSpy).toHaveBeenCalledWith('finance.expense.voided', { expense: voided })
  })

  test('voids without reversing entries when status was not PAID', async () => {
    const existing = { id: 'exp_1', amount: 1200, status: 'APPROVED' }
    getExpenseRepo.mockResolvedValueOnce(existing)
    voidExpenseRepo.mockResolvedValueOnce({ id: 'exp_1', status: 'VOID' })

    await voidExpense('exp_1', 9, { supplierId: 'sup_1' })
    expect(supplierLedgerEntryCreate).toHaveBeenCalledTimes(1)
  })

  test('propagates NOT_FOUND when the expense is missing', async () => {
    getExpenseRepo.mockRejectedValueOnce(new AppError(404, ERROR_CODES.NOT_FOUND, 'Expense not found'))
    await expect(voidExpense('missing')).rejects.toMatchObject({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
    })
  })
})

/* ------------------------------------------------------------------ */
/*  Bank accounts                                                     */
/* ------------------------------------------------------------------ */

describe('financeService.createOrganizationBankAccount', () => {
  test('validates bank name, account name and account number are required', async () => {
    await expect(
      createOrganizationBankAccount(1, { bankName: '', accountName: '', accountNumber: '' })
    ).rejects.toMatchObject({ statusCode: 400, code: ERROR_CODES.VALIDATION_ERROR })
    expect(createBankAccountRepo).not.toHaveBeenCalled()
    expect(emitSpy).not.toHaveBeenCalled()
  })

  test('creates the account, trims fields and emits finance.bankAccount.created', async () => {
    const created = { id: 'ba_1', organizationId: 1, bankName: 'Nabil Bank', accountName: 'Operating' }
    createBankAccountRepo.mockResolvedValueOnce(created)

    const result = await createOrganizationBankAccount(1, {
      bankName: '  Nabil Bank  ',
      accountName: '  Operating  ',
      accountNumber: ' 1234567890 ',
    })

    expect(createBankAccountRepo).toHaveBeenCalledWith(1, {
      bankName: 'Nabil Bank',
      accountName: 'Operating',
      accountNumber: '1234567890',
      branchName: undefined,
      branchCode: undefined,
      accountType: 'CURRENT',
      currency: 'NPR',
      active: true,
    })
    expect(result).toBe(created)
    expect(emitSpy).toHaveBeenCalledWith('finance.bankAccount.created', { account: created, organizationId: 1 })
  })
})

describe('financeService.getOrganizationBankAccount', () => {
  test('returns the active account for the organization', async () => {
    const account = { id: 'ba_1', organizationId: 1, active: true }
    getBankAccountRepo.mockResolvedValueOnce(account)
    const result = await getOrganizationBankAccount('ba_1', 1)
    expect(getBankAccountRepo).toHaveBeenCalledWith('ba_1', 1)
    expect(result).toBe(account)
  })

  test('returns null when the account is inactive or belongs to another organization', async () => {
    getBankAccountRepo.mockResolvedValueOnce(null)
    const result = await getOrganizationBankAccount('ba_1', 1)
    expect(result).toBeNull()
  })
})

describe('financeService.listActiveOrganizationBankAccounts', () => {
  test('lists active accounts scoped to the organization', async () => {
    listActiveBankAccountsRepo.mockResolvedValueOnce([])
    await listActiveOrganizationBankAccounts(1)
    expect(listActiveBankAccountsRepo).toHaveBeenCalledWith(1)
    expect(emitSpy).not.toHaveBeenCalled()
  })
})

describe('financeService.listOrganizationBankAccounts', () => {
  test('lists all accounts for the organization', async () => {
    listBankAccountsRepo.mockResolvedValueOnce([])
    await listOrganizationBankAccounts(1)
    expect(listBankAccountsRepo).toHaveBeenCalledWith(1)
  })
})

describe('financeService.updateOrganizationBankAccount', () => {
  test('applies changes scoped to the organization and emits finance.bankAccount.updated', async () => {
    const updated = { id: 'ba_1', bankName: 'Renamed Bank' }
    updateBankAccountRepo.mockResolvedValueOnce(updated)

    const result = await updateOrganizationBankAccount('ba_1', 1, {
      bankName: 'Renamed Bank',
      branchCode: 'BR-2',
    })

    expect(updateBankAccountRepo).toHaveBeenCalledWith('ba_1', 1, { bankName: 'Renamed Bank', branchCode: 'BR-2' })
    expect(result).toBe(updated)
    expect(emitSpy).toHaveBeenCalledWith('finance.bankAccount.updated', {
      accountId: 'ba_1',
      organizationId: 1,
      changes: { bankName: 'Renamed Bank', branchCode: 'BR-2' },
    })
  })

  test('propagates NOT_FOUND when the account is not active or missing', async () => {
    updateBankAccountRepo.mockRejectedValueOnce(new AppError(404, ERROR_CODES.NOT_FOUND, 'Bank account not found'))
    await expect(
      updateOrganizationBankAccount('ba_1', 1, { bankName: 'X' })
    ).rejects.toMatchObject({ statusCode: 404, code: ERROR_CODES.NOT_FOUND })
    expect(emitSpy).not.toHaveBeenCalled()
  })
})

describe('financeService.deactivateOrganizationBankAccount', () => {
  test('deactivates the account and emits finance.bankAccount.deactivated', async () => {
    const deactivated = { id: 'ba_1', active: false }
    deactivateBankAccountRepo.mockResolvedValueOnce(deactivated)

    const result = await deactivateOrganizationBankAccount('ba_1', 1)

    expect(deactivateBankAccountRepo).toHaveBeenCalledWith('ba_1', 1)
    expect(result).toBe(deactivated)
    expect(emitSpy).toHaveBeenCalledWith('finance.bankAccount.deactivated', {
      accountId: 'ba_1',
      organizationId: 1,
    })
  })
})

/* ------------------------------------------------------------------ */
/*  Manufacturing cost ledger (overhead absorption)                   */
/* ------------------------------------------------------------------ */

describe('financeService.allocateManufacturingOverhead', () => {
  test('allocates overhead and enforces fullyAbsorbedCost = baseCost + allocatedOverhead', async () => {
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
    allocateOverheadRepo.mockResolvedValueOnce(created)

    const result = await allocateManufacturingOverhead(
      {
        productionOrderId: 'po_1',
        periodStart: new Date('2026-06-01T00:00:00.000Z'),
        periodEnd: new Date('2026-06-30T23:59:59.999Z'),
        expenseId: 'exp_1',
        expenseBucket: 'Factory overhead',
        baseCost: 1000,
        allocatedOverhead: 250,
        createdBy: 7,
      },
      7
    )

    expect(allocateOverheadRepo).toHaveBeenCalledWith({
      productionOrderId: 'po_1',
      expenseId: 'exp_1',
      periodStart: expect.any(Date),
      periodEnd: expect.any(Date),
      expenseBucket: 'Factory overhead',
      allocationBasis: 'PRODUCTION_BASE_COST',
      baseCost: 1000,
      allocatedOverhead: 250,
      fullyAbsorbedCost: 1250,
      overheadRate: 0.25,
      currency: 'NPR',
      source: 'OPERATIONS_SUMMARY',
      createdBy: 7,
    })
    expect(result).toBe(created)
    expect(emitSpy).toHaveBeenCalledWith('finance.costLedger.allocated', {
      costLedgerEntry: created,
      baseCost: 1000,
      allocatedOverhead: 250,
      fullyAbsorbedCost: 1250,
    })
  })

  test('sets overheadRate to 0 when baseCost is 0', async () => {
    const created = { id: 'mcle_1', baseCost: 0, allocatedOverhead: 100, fullyAbsorbedCost: 100, overheadRate: 0 }
    allocateOverheadRepo.mockResolvedValueOnce(created)

    await allocateManufacturingOverhead({
      productionOrderId: 'po_1',
      periodStart: now,
      periodEnd: now,
      expenseBucket: 'Factory overhead',
      baseCost: 0,
      allocatedOverhead: 100,
    })

    const [call] = allocateOverheadRepo.mock.calls[0]
    expect(call.fullyAbsorbedCost).toBe(100)
    expect(call.overheadRate).toBe(0)
  })

  test('rejects a blank expense bucket with VALIDATION_ERROR', async () => {
    await expect(
      allocateManufacturingOverhead({
        productionOrderId: 'po_1',
        periodStart: now,
        periodEnd: now,
        expenseBucket: '   ',
        baseCost: 1000,
        allocatedOverhead: 250,
      })
    ).rejects.toMatchObject({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: 'Expense bucket is required',
    })
    expect(allocateOverheadRepo).not.toHaveBeenCalled()
    expect(emitSpy).not.toHaveBeenCalled()
  })

  test('rejects periodEnd before periodStart with VALIDATION_ERROR', async () => {
    await expect(
      allocateManufacturingOverhead({
        productionOrderId: 'po_1',
        periodStart: new Date('2026-06-30T00:00:00.000Z'),
        periodEnd: new Date('2026-06-01T00:00:00.000Z'),
        expenseBucket: 'Factory overhead',
        baseCost: 1000,
        allocatedOverhead: 250,
      })
    ).rejects.toMatchObject({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: 'periodEnd must be on or after periodStart',
    })
    expect(allocateOverheadRepo).not.toHaveBeenCalled()
  })

  test('passes the effective userId as createdBy when the input does not provide one', async () => {
    allocateOverheadRepo.mockResolvedValueOnce({ id: 'mcle_1', baseCost: 1000, allocatedOverhead: 250 })
    await allocateManufacturingOverhead(
      {
        periodStart: now,
        periodEnd: now,
        expenseBucket: 'Factory overhead',
        baseCost: 1000,
        allocatedOverhead: 250,
      },
      11
    )
    const [call] = allocateOverheadRepo.mock.calls[0]
    expect(call.createdBy).toBe(11)
  })

  test('propagates repository errors without emitting', async () => {
    allocateOverheadRepo.mockRejectedValueOnce(new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'bad'))
    await expect(
      allocateManufacturingOverhead({
        periodStart: now,
        periodEnd: now,
        expenseBucket: 'Factory overhead',
        baseCost: 1000,
        allocatedOverhead: 250,
      })
    ).rejects.toMatchObject({ statusCode: 400, code: ERROR_CODES.VALIDATION_ERROR })
    expect(emitSpy).not.toHaveBeenCalled()
  })
})

describe('financeService.createManufacturingCostLedgerEntry', () => {
  test('creates a ledger entry with fullyAbsorbedCost computed and emits finance.costLedger.created', async () => {
    const created = { id: 'mcle_1', expenseBucket: 'Production labor', baseCost: 400, allocatedOverhead: 100 }
    createCostLedgerEntryRepo.mockResolvedValueOnce(created)

    const result = await createManufacturingCostLedgerEntry({
      productionOrderId: 'po_1',
      periodStart: now,
      periodEnd: now,
      expenseBucket: 'Production labor',
      baseCost: 400,
      allocatedOverhead: 100,
      createdBy: 7,
    })

    expect(createCostLedgerEntryRepo).toHaveBeenCalledWith({
      productionOrderId: 'po_1',
      periodStart: now,
      periodEnd: now,
      expenseBucket: 'Production labor',
      allocationBasis: 'PRODUCTION_BASE_COST',
      baseCost: 400,
      allocatedOverhead: 100,
      fullyAbsorbedCost: 500,
      overheadRate: 0.25,
      currency: 'NPR',
      source: 'OPERATIONS_SUMMARY',
      createdBy: 7,
    })
    expect(result).toBe(created)
    expect(emitSpy).toHaveBeenCalledWith('finance.costLedger.created', { costLedgerEntry: created })
  })

  test('rejects a blank expense bucket with VALIDATION_ERROR', async () => {
    await expect(
      createManufacturingCostLedgerEntry({
        periodStart: now,
        periodEnd: now,
        expenseBucket: '',
        baseCost: 100,
      })
    ).rejects.toMatchObject({ statusCode: 400, code: ERROR_CODES.VALIDATION_ERROR })
    expect(createCostLedgerEntryRepo).not.toHaveBeenCalled()
  })
})

describe('financeService.getManufacturingCostLedgerEntry', () => {
  test('returns the entry', async () => {
    const entry = { id: 'mcle_1', expenseBucket: 'Factory overhead' }
    getCostLedgerEntryRepo.mockResolvedValueOnce(entry)
    const result = await getManufacturingCostLedgerEntry('mcle_1')
    expect(getCostLedgerEntryRepo).toHaveBeenCalledWith('mcle_1')
    expect(result).toBe(entry)
  })

  test('propagates NOT_FOUND when missing', async () => {
    getCostLedgerEntryRepo.mockRejectedValueOnce(new AppError(404, ERROR_CODES.NOT_FOUND, 'Manufacturing cost ledger entry not found'))
    await expect(getManufacturingCostLedgerEntry('missing')).rejects.toMatchObject({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
    })
  })
})

describe('financeService.listManufacturingCostLedgerEntries', () => {
  test('filters by period, production order, expense and bucket with pagination', async () => {
    listCostLedgerEntriesRepo.mockResolvedValueOnce([])
    await listManufacturingCostLedgerEntries({
      skip: 0,
      take: 20,
      productionOrderId: 'po_1',
      expenseId: 'exp_1',
      expenseBucket: 'Factory overhead',
      from: '2026-06-01',
      to: '2026-06-30',
    })
    expect(listCostLedgerEntriesRepo).toHaveBeenCalledWith({
      skip: 0,
      take: 20,
      productionOrderId: 'po_1',
      expenseId: 'exp_1',
      expenseBucket: 'Factory overhead',
      from: '2026-06-01',
      to: '2026-06-30',
    })
  })

  test('defaults skip to 0, take to 20 and an empty where', async () => {
    await listManufacturingCostLedgerEntries({})
    expect(listCostLedgerEntriesRepo).toHaveBeenCalledWith({
      skip: 0,
      take: 20,
      productionOrderId: undefined,
      expenseId: undefined,
      expenseBucket: undefined,
      from: undefined,
      to: undefined,
    })
  })
})

describe('financeService.updateManufacturingCostLedgerEntry', () => {
  test('recomputes fullyAbsorbedCost and overheadRate and emits finance.costLedger.updated', async () => {
    const existing = { id: 'mcle_1', baseCost: 1000, allocatedOverhead: 200, fullyAbsorbedCost: 1200 }
    const updated = { id: 'mcle_1', allocatedOverhead: 300, fullyAbsorbedCost: 1300, overheadRate: 0.3 }
    getCostLedgerEntryRepo.mockResolvedValueOnce(existing)
    updateCostLedgerEntryRepo.mockResolvedValueOnce(updated)

    const result = await updateManufacturingCostLedgerEntry('mcle_1', { allocatedOverhead: 300 })

    expect(updateCostLedgerEntryRepo).toHaveBeenCalledWith('mcle_1', {
      allocatedOverhead: 300,
      fullyAbsorbedCost: 1300,
      overheadRate: 0.3,
    })
    expect(result).toBe(updated)
    expect(emitSpy).toHaveBeenCalledWith('finance.costLedger.updated', { costLedgerEntry: updated })
  })

  test('propagates NOT_FOUND when missing', async () => {
    getCostLedgerEntryRepo.mockResolvedValueOnce(null)
    await expect(updateManufacturingCostLedgerEntry('missing', { allocatedOverhead: 10 })).rejects.toMatchObject({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
    })
  })
})

describe('financeService.countManufacturingCostLedgerEntries', () => {
  test('applies filters and returns the total', async () => {
    countCostLedgerEntriesRepo.mockResolvedValueOnce(4)
    const total = await countManufacturingCostLedgerEntries({
      productionOrderId: 'po_1',
      expenseBucket: 'Factory overhead',
    })
    expect(countCostLedgerEntriesRepo).toHaveBeenCalledWith({
      productionOrderId: 'po_1',
      expenseBucket: 'Factory overhead',
    })
    expect(total).toBe(4)
  })
})
