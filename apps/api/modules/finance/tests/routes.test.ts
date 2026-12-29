import express from 'express'
import request from 'supertest'
import { AppError } from '../../../src/utils/errors'
import { AppError as CoreAppError } from '../../../src/core/errors'
import { errorHandler } from '../../../src/middleware/errorHandler'

/* ------------------------------------------------------------------ */
/*  Mocks (hoisted by ts-jest above the imports)                      */
/* ------------------------------------------------------------------ */

// --- financeService -------------------------------------------------
const createExpense = jest.fn()
const getExpense = jest.fn()
const listExpenses = jest.fn()
const countExpenses = jest.fn()
const updateExpense = jest.fn()
const voidExpense = jest.fn()

const createOrganizationBankAccount = jest.fn()
const getOrganizationBankAccount = jest.fn()
const listActiveOrganizationBankAccounts = jest.fn()
const listOrganizationBankAccounts = jest.fn()
const updateOrganizationBankAccount = jest.fn()
const deactivateOrganizationBankAccount = jest.fn()

const createManufacturingCostLedgerEntry = jest.fn()
const allocateManufacturingOverhead = jest.fn()
const getManufacturingCostLedgerEntry = jest.fn()
const listManufacturingCostLedgerEntries = jest.fn()
const countManufacturingCostLedgerEntries = jest.fn()
const updateManufacturingCostLedgerEntry = jest.fn()

jest.mock('../services/financeService', () => ({
  createExpense,
  getExpense,
  listExpenses,
  countExpenses,
  updateExpense,
  voidExpense,
  createOrganizationBankAccount,
  getOrganizationBankAccount,
  listActiveOrganizationBankAccounts,
  listOrganizationBankAccounts,
  updateOrganizationBankAccount,
  deactivateOrganizationBankAccount,
  createManufacturingCostLedgerEntry,
  allocateManufacturingOverhead,
  getManufacturingCostLedgerEntry,
  listManufacturingCostLedgerEntries,
  countManufacturingCostLedgerEntries,
  updateManufacturingCostLedgerEntry,
}))

// --- auth / rbac (bypassed in route tests) --------------------------
const authenticate = jest.fn((req: { user?: unknown }, _res: unknown, next: () => void) => {
  req.user = { id: 7, organizationId: 3 }
  next()
})
const requireRoles = jest.fn(
  (..._roles: unknown[]) => (_req: unknown, _res: unknown, next: () => void) => next()
)
const validate = jest.fn(() => (_req: unknown, _res: unknown, next: () => void) => next())
const asyncHandler = jest.fn(
  (fn: (req: unknown, res: unknown, next: (err?: unknown) => void) => unknown) =>
    (req: unknown, res: unknown, next: (err?: unknown) => void) =>
      Promise.resolve(fn(req, res, next)).catch(next)
)

jest.mock('../../../src/middleware/auth', () => ({ authenticate }))
jest.mock('../../../src/middleware/rbac', () => ({ requireRoles }))
jest.mock('../../../src/middleware/validate', () => ({ validate }))
jest.mock('../../../src/utils/asyncHandler', () => ({ asyncHandler }))
jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn(),
  Role: { ADMIN: 'ADMIN', MANAGER: 'MANAGER', DATA_ENTRY: 'DATA_ENTRY' },
}))

/* ------------------------------------------------------------------ */
/*  Real imports (for assertions)                                     */
/* ------------------------------------------------------------------ */

import {
  createExpense as realCreateExpense,
  getExpense as realGetExpense,
  listExpenses as realListExpenses,
  countExpenses as realCountExpenses,
  updateExpense as realUpdateExpense,
  voidExpense as realVoidExpense,
} from '../services/financeService'
import {
  createOrganizationBankAccount as realCreateOrganizationBankAccount,
  getOrganizationBankAccount as realGetOrganizationBankAccount,
  listActiveOrganizationBankAccounts as realListActiveOrganizationBankAccounts,
  listOrganizationBankAccounts as realListOrganizationBankAccounts,
  updateOrganizationBankAccount as realUpdateOrganizationBankAccount,
  deactivateOrganizationBankAccount as realDeactivateOrganizationBankAccount,
} from '../services/financeService'
import {
  createManufacturingCostLedgerEntry as realCreateManufacturingCostLedgerEntry,
  allocateManufacturingOverhead as realAllocateManufacturingOverhead,
  getManufacturingCostLedgerEntry as realGetManufacturingCostLedgerEntry,
  listManufacturingCostLedgerEntries as realListManufacturingCostLedgerEntries,
  countManufacturingCostLedgerEntries as realCountManufacturingCostLedgerEntries,
  updateManufacturingCostLedgerEntry as realUpdateManufacturingCostLedgerEntry,
} from '../services/financeService'
import { router } from '../routes'

/* ------------------------------------------------------------------ */
/*  App under test                                                    */
/* ------------------------------------------------------------------ */

const app = express()
app.use(express.json({ limit: '1mb' }))
app.use('/api/v1/finance', router)
app.use(errorHandler)

const EXPENSE_ID = 'exp000000000000000000000001'
const BANK_ACCOUNT_ID = 'ba000000000000000000000001'
const COST_LEDGER_ID = 'mcle000000000000000000000001'

const resetAll = () => {
  createExpense.mockReset()
  getExpense.mockReset()
  listExpenses.mockReset()
  countExpenses.mockReset()
  updateExpense.mockReset()
  voidExpense.mockReset()
  createOrganizationBankAccount.mockReset()
  getOrganizationBankAccount.mockReset()
  listActiveOrganizationBankAccounts.mockReset()
  listOrganizationBankAccounts.mockReset()
  updateOrganizationBankAccount.mockReset()
  deactivateOrganizationBankAccount.mockReset()
  createManufacturingCostLedgerEntry.mockReset()
  allocateManufacturingOverhead.mockReset()
  getManufacturingCostLedgerEntry.mockReset()
  listManufacturingCostLedgerEntries.mockReset()
  countManufacturingCostLedgerEntries.mockReset()
  updateManufacturingCostLedgerEntry.mockReset()
}

beforeEach(() => {
  resetAll()
  ;(authenticate as jest.Mock).mockImplementation((req: { user?: unknown }, _res: unknown, next: () => void) => {
    req.user = { id: 7, organizationId: 3 }
    next()
  })
  ;(requireRoles as jest.Mock).mockImplementation(
    (..._roles: unknown[]) => (_req: unknown, _res: unknown, next: () => void) => next()
  )
  ;(validate as jest.Mock).mockImplementation(() => (_req: unknown, _res: unknown, next: () => void) => next())
  ;(asyncHandler as jest.Mock).mockImplementation(
    (fn: (req: unknown, res: unknown, next: (err?: unknown) => void) => unknown) =>
      (req: unknown, res: unknown, next: (err?: unknown) => void) =>
        Promise.resolve(fn(req, res, next)).catch(next)
  )

  createExpense.mockResolvedValue({ id: EXPENSE_ID, category: 'Utilities', amount: 1200, status: 'APPROVED' })
  getExpense.mockResolvedValue({ id: EXPENSE_ID, category: 'Utilities', amount: 1200 })
  listExpenses.mockResolvedValue([])
  countExpenses.mockResolvedValue(5)
  updateExpense.mockResolvedValue({ id: EXPENSE_ID, category: 'Utilities', amount: 1300 })
  voidExpense.mockResolvedValue({ id: EXPENSE_ID, status: 'VOID', deletedAt: new Date() })

  createOrganizationBankAccount.mockResolvedValue({
    id: BANK_ACCOUNT_ID,
    organizationId: 3,
    bankName: 'Nabil Bank',
    accountName: 'Operating',
    active: true,
  })
  getOrganizationBankAccount.mockResolvedValue({ id: BANK_ACCOUNT_ID, organizationId: 3, active: true })
  listActiveOrganizationBankAccounts.mockResolvedValue([])
  listOrganizationBankAccounts.mockResolvedValue([])
  updateOrganizationBankAccount.mockResolvedValue({ id: BANK_ACCOUNT_ID, bankName: 'Renamed Bank' })
  deactivateOrganizationBankAccount.mockResolvedValue({ id: BANK_ACCOUNT_ID, active: false })

  createManufacturingCostLedgerEntry.mockResolvedValue({
    id: COST_LEDGER_ID,
    expenseBucket: 'Factory overhead',
    baseCost: 400,
    allocatedOverhead: 100,
    fullyAbsorbedCost: 500,
    overheadRate: 0.25,
  })
  allocateManufacturingOverhead.mockResolvedValue({
    id: COST_LEDGER_ID,
    expenseBucket: 'Factory overhead',
    baseCost: 1000,
    allocatedOverhead: 250,
    fullyAbsorbedCost: 1250,
    overheadRate: 0.25,
  })
  getManufacturingCostLedgerEntry.mockResolvedValue({ id: COST_LEDGER_ID, expenseBucket: 'Factory overhead' })
  listManufacturingCostLedgerEntries.mockResolvedValue([])
  countManufacturingCostLedgerEntries.mockResolvedValue(4)
  updateManufacturingCostLedgerEntry.mockResolvedValue({
    id: COST_LEDGER_ID,
    allocatedOverhead: 300,
    fullyAbsorbedCost: 1300,
    overheadRate: 0.3,
  })
})

describe('expenses', () => {
  test('POST /expenses creates an expense and returns 201', async () => {
    const res = await request(app)
      .post('/api/v1/finance/expenses')
      .send({ category: 'Utilities', description: 'Factory rent', amount: 1200, currency: 'NPR' })

    expect(res.status).toBe(201)
    expect(res.body).toEqual({ id: EXPENSE_ID, category: 'Utilities', amount: 1200, status: 'APPROVED' })
    expect(realCreateExpense).toHaveBeenCalledWith(
      { category: 'Utilities', description: 'Factory rent', amount: 1200, currency: 'NPR' },
      7
    )
  })

  test('POST /expenses propagates service validation errors as 400', async () => {
    ;(realCreateExpense as jest.Mock).mockRejectedValueOnce(
      new AppError(400, 'VALIDATION_ERROR', 'Expense category is required')
    )

    const res = await request(app)
      .post('/api/v1/finance/expenses')
      .send({ category: '', description: 'Factory rent', amount: 1200 })

    expect(res.status).toBe(400)
    expect(res.body).toEqual({ error: { code: 'VALIDATION_ERROR', message: 'Expense category is required' } })
    expect(realCreateExpense).toHaveBeenCalled()
  })

  test('POST /expenses translates a core AppError into the API error envelope', async () => {
    ;(realCreateExpense as jest.Mock).mockRejectedValueOnce(
      new CoreAppError(400, 'VALIDATION_ERROR', 'bad category')
    )

    const res = await request(app)
      .post('/api/v1/finance/expenses')
      .send({ category: '', description: 'x', amount: 1 })

    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
    expect(res.body.error.message).toBe('bad category')
  })

  test('GET /expenses lists expenses and passes query filters through', async () => {
    listExpenses.mockResolvedValueOnce([{ id: EXPENSE_ID, category: 'Utilities' }])

    const res = await request(app)
      .get('/api/v1/finance/expenses?skip=0&take=20&status=PAID&category=rent&search=factory')

    expect(res.status).toBe(200)
    expect(res.body).toEqual([{ id: EXPENSE_ID, category: 'Utilities' }])
    expect(realListExpenses).toHaveBeenCalledWith({
      skip: '0',
      take: '20',
      status: 'PAID',
      category: 'rent',
      search: 'factory',
    })
  })

  test('GET /expenses/count returns the total', async () => {
    const res = await request(app).get('/api/v1/finance/expenses/count?status=APPROVED')

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ total: 5 })
    expect(realCountExpenses).toHaveBeenCalledWith({ status: 'APPROVED' })
  })

  test('GET /expenses/:id returns the expense', async () => {
    const res = await request(app).get(`/api/v1/finance/expenses/${EXPENSE_ID}`)

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ id: EXPENSE_ID, category: 'Utilities', amount: 1200 })
    expect(realGetExpense).toHaveBeenCalledWith(EXPENSE_ID)
  })

  test('GET /expenses/:id returns 404 when the expense is missing', async () => {
    ;(realGetExpense as jest.Mock).mockRejectedValueOnce(
      new AppError(404, 'NOT_FOUND', 'Expense not found')
    )

    const res = await request(app).get(`/api/v1/finance/expenses/missing`)

    expect(res.status).toBe(404)
    expect(res.body).toEqual({ error: { code: 'NOT_FOUND', message: 'Expense not found' } })
  })

  test('PUT /expenses/:id updates the expense', async () => {
    const res = await request(app)
      .put(`/api/v1/finance/expenses/${EXPENSE_ID}`)
      .send({ category: '  Utilities  ', amount: 1300 })

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ id: EXPENSE_ID, category: 'Utilities', amount: 1300 })
    // validate is mocked in route tests, so the raw body passes through to
    // the service (trimming happens inside the service layer)
    expect(realUpdateExpense).toHaveBeenCalledWith(
      EXPENSE_ID,
      { category: '  Utilities  ', amount: 1300 },
      7
    )
  })

  test('POST /expenses/:id/void voids the expense', async () => {
    const res = await request(app)
      .post(`/api/v1/finance/expenses/${EXPENSE_ID}/void`)
      .send({ supplierId: 'sup000000000000000000000001' })

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ id: EXPENSE_ID, status: 'VOID', deletedAt: expect.anything() })
    expect(realVoidExpense).toHaveBeenCalledWith(EXPENSE_ID, 7, {
      supplierId: 'sup000000000000000000000001',
    })
  })

  test('POST /expenses/:id/void voids without a supplier when none is supplied', async () => {
    await request(app).post(`/api/v1/finance/expenses/${EXPENSE_ID}/void`).send({})

    expect(realVoidExpense).toHaveBeenCalledWith(EXPENSE_ID, 7, {})
  })
})

describe('organization bank accounts', () => {
  test('POST /bank-accounts creates an account scoped to the user organization (201)', async () => {
    const res = await request(app)
      .post('/api/v1/finance/bank-accounts')
      .send({ bankName: '  Nabil Bank  ', accountName: 'Operating', accountNumber: ' 1234567890 ' })

    expect(res.status).toBe(201)
    expect(res.body).toEqual({
      id: BANK_ACCOUNT_ID,
      organizationId: 3,
      bankName: 'Nabil Bank',
      accountName: 'Operating',
      active: true,
    })
    // validate is mocked in route tests, so the raw body passes through to
    // the service (trimming/defaults happen inside the service layer)
    expect(realCreateOrganizationBankAccount).toHaveBeenCalledWith(3, {
      bankName: '  Nabil Bank  ',
      accountName: 'Operating',
      accountNumber: ' 1234567890 ',
    })
  })

  test('GET /bank-accounts lists active accounts for the organization', async () => {
    const res = await request(app).get('/api/v1/finance/bank-accounts')

    expect(res.status).toBe(200)
    expect(res.body).toEqual([])
    expect(realListActiveOrganizationBankAccounts).toHaveBeenCalledWith(3)
    expect(realListOrganizationBankAccounts).not.toHaveBeenCalled()
  })

  test('GET /bank-accounts?includeInactive=1 lists all accounts for the organization', async () => {
    const res = await request(app).get('/api/v1/finance/bank-accounts?includeInactive=1')

    expect(res.status).toBe(200)
    expect(realListOrganizationBankAccounts).toHaveBeenCalledWith(3)
    expect(realListActiveOrganizationBankAccounts).not.toHaveBeenCalled()
  })

  test('GET /bank-accounts/:id returns the account', async () => {
    const res = await request(app).get(`/api/v1/finance/bank-accounts/${BANK_ACCOUNT_ID}`)

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ id: BANK_ACCOUNT_ID, organizationId: 3, active: true })
    expect(realGetOrganizationBankAccount).toHaveBeenCalledWith(BANK_ACCOUNT_ID, 3)
  })

  test('PUT /bank-accounts/:id updates the account scoped to the organization', async () => {
    const res = await request(app)
      .put(`/api/v1/finance/bank-accounts/${BANK_ACCOUNT_ID}`)
      .send({ bankName: 'Renamed Bank', branchCode: 'BR-2' })

    expect(res.status).toBe(200)
    expect(realUpdateOrganizationBankAccount).toHaveBeenCalledWith(
      BANK_ACCOUNT_ID,
      3,
      { bankName: 'Renamed Bank', branchCode: 'BR-2' }
    )
  })

  test('POST /bank-accounts/:id/deactivate deactivates and returns 200', async () => {
    const res = await request(app).post(`/api/v1/finance/bank-accounts/${BANK_ACCOUNT_ID}/deactivate`)

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ id: BANK_ACCOUNT_ID, active: false })
    expect(realDeactivateOrganizationBankAccount).toHaveBeenCalledWith(BANK_ACCOUNT_ID, 3)
  })
})

describe('manufacturing cost ledger entries', () => {
  test('POST /cost-ledger-entries creates an entry and returns 201', async () => {
    const res = await request(app)
      .post('/api/v1/finance/cost-ledger-entries')
      .send({
        expenseBucket: 'Factory overhead',
        baseCost: 400,
        allocatedOverhead: 100,
        periodStart: '2026-06-01T00:00:00.000Z',
        periodEnd: '2026-06-30T23:59:59.999Z',
      })

    expect(res.status).toBe(201)
    expect(res.body).toEqual({
      id: COST_LEDGER_ID,
      expenseBucket: 'Factory overhead',
      baseCost: 400,
      allocatedOverhead: 100,
      fullyAbsorbedCost: 500,
      overheadRate: 0.25,
    })
    expect(realCreateManufacturingCostLedgerEntry).toHaveBeenCalledWith({
      expenseBucket: 'Factory overhead',
      baseCost: 400,
      allocatedOverhead: 100,
      periodStart: '2026-06-01T00:00:00.000Z',
      periodEnd: '2026-06-30T23:59:59.999Z',
    })
  })

  test('POST /cost-ledger-entries/allocate allocates overhead with the effective user', async () => {
    const res = await request(app)
      .post('/api/v1/finance/cost-ledger-entries/allocate')
      .send({
        productionOrderId: 'po000000000000000000000001',
        expenseBucket: 'Factory overhead',
        baseCost: 1000,
        allocatedOverhead: 250,
      })

    expect(res.status).toBe(201)
    expect(realAllocateManufacturingOverhead).toHaveBeenCalledWith(
      {
        productionOrderId: 'po000000000000000000000001',
        expenseBucket: 'Factory overhead',
        baseCost: 1000,
        allocatedOverhead: 250,
      },
      7
    )
  })

  test('GET /cost-ledger-entries lists entries with filters and pagination', async () => {
    const res = await request(app)
      .get(
        '/api/v1/finance/cost-ledger-entries?skip=0&take=20&productionOrderId=po_1&expenseBucket=Factory%20overhead&from=2026-06-01&to=2026-06-30'
      )

    expect(res.status).toBe(200)
    expect(res.body).toEqual([])
    expect(realListManufacturingCostLedgerEntries).toHaveBeenCalledWith({
      skip: '0',
      take: '20',
      productionOrderId: 'po_1',
      expenseId: undefined,
      expenseBucket: 'Factory overhead',
      from: '2026-06-01',
      to: '2026-06-30',
    })
  })

  test('GET /cost-ledger-entries/count returns the total', async () => {
    const res = await request(app).get('/api/v1/finance/cost-ledger-entries/count?expenseBucket=Factory%20overhead')

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ total: 4 })
    expect(realCountManufacturingCostLedgerEntries).toHaveBeenCalledWith({
      expenseBucket: 'Factory overhead',
    })
  })

  test('GET /cost-ledger-entries/:id returns the entry', async () => {
    const res = await request(app).get(`/api/v1/finance/cost-ledger-entries/${COST_LEDGER_ID}`)

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ id: COST_LEDGER_ID, expenseBucket: 'Factory overhead' })
    expect(realGetManufacturingCostLedgerEntry).toHaveBeenCalledWith(COST_LEDGER_ID)
  })

  test('PUT /cost-ledger-entries/:id updates the entry', async () => {
    const res = await request(app)
      .put(`/api/v1/finance/cost-ledger-entries/${COST_LEDGER_ID}`)
      .send({ allocatedOverhead: 300 })

    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      id: COST_LEDGER_ID,
      allocatedOverhead: 300,
      fullyAbsorbedCost: 1300,
      overheadRate: 0.3,
    })
    expect(realUpdateManufacturingCostLedgerEntry).toHaveBeenCalledWith(COST_LEDGER_ID, { allocatedOverhead: 300 })
  })
})
