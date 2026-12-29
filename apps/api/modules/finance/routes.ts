import { Router } from 'express'
import type { Express } from 'express'
import { z } from 'zod'
import * as svc from './services/financeService'
import { asyncHandler } from '../../src/utils/asyncHandler'
import { authenticate } from '../../src/middleware/auth'
import { requireRoles } from '../../src/middleware/rbac'
import { validate } from '../../src/middleware/validate'
import { AppError as HttpAppError } from '../../src/utils/errors'
import { isAppError } from '../../src/core/errors'

// Role values mirror @prisma/client's Role enum without requiring the
// generated Prisma client (which may not export Role in every environment).
const Role = { ADMIN: 'ADMIN', MANAGER: 'MANAGER', DATA_ENTRY: 'DATA_ENTRY' } as const

const router = Router()

// ------------------------------------------------------------------
// Helpers
// ------------------------------------------------------------------

const idSchema = z.string().cuid({ message: 'Invalid id' })
const idParams = (...params: string[]) =>
  validate({ params: z.object(Object.fromEntries(params.map((p) => [p, idSchema]))) })

const userId = (req: Express.Request): number | undefined =>
  (req as { user?: { id?: number } }).user?.id
const organizationId = (req: Express.Request): number | undefined =>
  (req as { user?: { organizationId?: number } }).user?.organizationId

// The app's error handler (src/middleware/errorHandler) only recognises
// instances of its own AppError (src/utils/errors). Service/repository errors
// are src/core/errors.AppError instances, so translate them so the configured
// status code and error code survive into the response.
const run = async <T>(fn: () => Promise<T>): Promise<T> => {
  try {
    return await fn()
  } catch (err: unknown) {
    if (isAppError(err)) {
      throw new HttpAppError(err.statusCode, err.code, err.message, err.details)
    }
    throw err
  }
}

const financeRoles = (...roles: string[]) =>
  requireRoles(...(roles as unknown as Parameters<typeof requireRoles>[0]))

// ------------------------------------------------------------------
// Validation schemas
// ------------------------------------------------------------------

const createExpenseSchema = z.object({
  category: z.string().trim().min(1, 'Expense category is required'),
  vendor: z.string().trim().min(1).optional().nullable(),
  description: z.string().trim().min(1, 'Expense description is required'),
  amount: z.coerce.number().nonnegative().optional(),
  currency: z.string().min(3).max(3).default('NPR'),
  status: z.enum(['APPROVED', 'PAID', 'VOID']).optional(),
  expenseDate: z.string().datetime().optional(),
  paymentDate: z.string().datetime().optional(),
  notes: z.string().trim().optional().nullable(),
  supplierId: z.string().cuid().optional(),
})

const updateExpenseSchema = z.object({
  category: z.string().trim().min(1).optional(),
  vendor: z.string().trim().min(1).optional().nullable(),
  description: z.string().trim().min(1).optional(),
  amount: z.coerce.number().nonnegative().optional(),
  currency: z.string().min(3).max(3).optional(),
  status: z.enum(['APPROVED', 'PAID', 'VOID']).optional(),
  expenseDate: z.string().datetime().optional(),
  paymentDate: z.string().datetime().optional(),
  notes: z.string().trim().optional().nullable(),
})

const expenseListQuery = z.object({
  skip: z.coerce.number().int().nonnegative().default(0),
  take: z.coerce.number().int().positive().max(200).default(20),
  status: z.enum(['APPROVED', 'PAID', 'VOID']).optional(),
  category: z.string().trim().optional(),
  search: z.string().trim().optional(),
})

const createBankAccountSchema = z.object({
  bankName: z.string().trim().min(1, 'Bank name is required'),
  accountName: z.string().trim().min(1, 'Account name is required'),
  accountNumber: z.string().trim().min(1, 'Account number is required'),
  branchName: z.string().trim().optional().nullable(),
  branchCode: z.string().trim().optional().nullable(),
  accountType: z.string().optional(),
  currency: z.string().min(3).max(3).optional(),
  active: z.coerce.boolean().optional(),
})

const updateBankAccountSchema = createBankAccountSchema.partial()

const bankAccountListQuery = z.object({
  includeInactive: z.coerce.boolean().optional(),
})

const createCostLedgerSchema = z.object({
  productionOrderId: z.string().cuid().optional().nullable(),
  expenseId: z.string().cuid().optional().nullable(),
  periodStart: z.string().datetime().optional(),
  periodEnd: z.string().datetime().optional(),
  expenseBucket: z.string().trim().min(1, 'Expense bucket is required'),
  allocationBasis: z.string().optional(),
  baseCost: z.coerce.number().nonnegative().optional(),
  allocatedOverhead: z.coerce.number().nonnegative().optional(),
  currency: z.string().min(3).max(3).optional(),
  source: z.string().optional(),
})

const updateCostLedgerSchema = createCostLedgerSchema.partial()

const costLedgerListQuery = z.object({
  skip: z.coerce.number().int().nonnegative().default(0),
  take: z.coerce.number().int().positive().max(200).default(20),
  productionOrderId: z.string().cuid().optional(),
  expenseId: z.string().cuid().optional(),
  expenseBucket: z.string().trim().optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
})

const costLedgerFilterQuery = z.object({
  productionOrderId: z.string().cuid().optional(),
  expenseId: z.string().cuid().optional(),
  expenseBucket: z.string().trim().optional(),
})

const voidBodySchema = z.object({
  supplierId: z.string().cuid().optional(),
})

// ------------------------------------------------------------------
// Expenses
// ------------------------------------------------------------------

router.post(
  '/expenses',
  authenticate,
  financeRoles(Role.ADMIN, Role.MANAGER, Role.DATA_ENTRY),
  validate({ body: createExpenseSchema }),
  asyncHandler(async (req, res) => {
    const created = await run(() => svc.createExpense(req.body, userId(req)))
    res.status(201).json(created)
  })
)

router.get(
  '/expenses',
  authenticate,
  validate({ query: expenseListQuery }),
  asyncHandler(async (req, res) => {
    const result = await run(() => svc.listExpenses(req.query as never))
    res.json(result)
  })
)

router.get(
  '/expenses/count',
  authenticate,
  validate({ query: expenseListQuery }),
  asyncHandler(async (req, res) => {
    const total = await run(() => svc.countExpenses(req.query as never))
    res.json({ total })
  })
)

router.get(
  '/expenses/:id',
  authenticate,
  idParams('id'),
  asyncHandler(async (req, res) => {
    const expense = await run(() => svc.getExpense(req.params.id))
    res.json(expense)
  })
)

router.put(
  '/expenses/:id',
  authenticate,
  financeRoles(Role.ADMIN, Role.MANAGER),
  idParams('id'),
  validate({ body: updateExpenseSchema }),
  asyncHandler(async (req, res) => {
    const updated = await run(() => svc.updateExpense(req.params.id, req.body, userId(req)))
    res.json(updated)
  })
)

router.post(
  '/expenses/:id/void',
  authenticate,
  financeRoles(Role.ADMIN, Role.MANAGER),
  idParams('id'),
  validate({ body: voidBodySchema }),
  asyncHandler(async (req, res) => {
    const voided = await run(() => svc.voidExpense(req.params.id, userId(req), req.body))
    res.json(voided)
  })
)

// ------------------------------------------------------------------
// Organization bank accounts
// ------------------------------------------------------------------

router.post(
  '/bank-accounts',
  authenticate,
  financeRoles(Role.ADMIN, Role.MANAGER, Role.DATA_ENTRY),
  validate({ body: createBankAccountSchema }),
  asyncHandler(async (req, res) => {
    const account = await run(() => svc.createOrganizationBankAccount(organizationId(req)!, req.body))
    res.status(201).json(account)
  })
)

router.get(
  '/bank-accounts',
  authenticate,
  validate({ query: bankAccountListQuery }),
  asyncHandler(async (req, res) => {
    const { includeInactive } = req.query as { includeInactive?: boolean }
    const result = includeInactive
      ? await run(() => svc.listOrganizationBankAccounts(organizationId(req)!))
      : await run(() => svc.listActiveOrganizationBankAccounts(organizationId(req)!))
    res.json(result)
  })
)

router.get(
  '/bank-accounts/:id',
  authenticate,
  idParams('id'),
  asyncHandler(async (req, res) => {
    const account = await run(() => svc.getOrganizationBankAccount(req.params.id, organizationId(req)!))
    res.json(account)
  })
)

router.put(
  '/bank-accounts/:id',
  authenticate,
  financeRoles(Role.ADMIN, Role.MANAGER),
  idParams('id'),
  validate({ body: updateBankAccountSchema }),
  asyncHandler(async (req, res) => {
    const updated = await run(() =>
      svc.updateOrganizationBankAccount(req.params.id, organizationId(req)!, req.body)
    )
    res.json(updated)
  })
)

router.post(
  '/bank-accounts/:id/deactivate',
  authenticate,
  financeRoles(Role.ADMIN, Role.MANAGER),
  idParams('id'),
  asyncHandler(async (req, res) => {
    const deactivated = await run(() => svc.deactivateOrganizationBankAccount(req.params.id, organizationId(req)!))
    res.json(deactivated)
  })
)

// ------------------------------------------------------------------
// Manufacturing cost ledger entries
// ------------------------------------------------------------------

router.post(
  '/cost-ledger-entries',
  authenticate,
  financeRoles(Role.ADMIN, Role.MANAGER, Role.DATA_ENTRY),
  validate({ body: createCostLedgerSchema }),
  asyncHandler(async (req, res) => {
    const entry = await run(() => svc.createManufacturingCostLedgerEntry(req.body))
    res.status(201).json(entry)
  })
)

router.post(
  '/cost-ledger-entries/allocate',
  authenticate,
  financeRoles(Role.ADMIN, Role.MANAGER),
  validate({ body: createCostLedgerSchema }),
  asyncHandler(async (req, res) => {
    const entry = await run(() => svc.allocateManufacturingOverhead(req.body, userId(req)))
    res.status(201).json(entry)
  })
)

router.get(
  '/cost-ledger-entries',
  authenticate,
  validate({ query: costLedgerListQuery }),
  asyncHandler(async (req, res) => {
    const result = await run(() => svc.listManufacturingCostLedgerEntries(req.query as never))
    res.json(result)
  })
)

router.get(
  '/cost-ledger-entries/count',
  authenticate,
  validate({ query: costLedgerFilterQuery }),
  asyncHandler(async (req, res) => {
    const total = await run(() => svc.countManufacturingCostLedgerEntries(req.query as never))
    res.json({ total })
  })
)

router.get(
  '/cost-ledger-entries/:id',
  authenticate,
  idParams('id'),
  asyncHandler(async (req, res) => {
    const entry = await run(() => svc.getManufacturingCostLedgerEntry(req.params.id))
    res.json(entry)
  })
)

router.put(
  '/cost-ledger-entries/:id',
  authenticate,
  financeRoles(Role.ADMIN, Role.MANAGER),
  idParams('id'),
  validate({ body: updateCostLedgerSchema }),
  asyncHandler(async (req, res) => {
    const updated = await run(() => svc.updateManufacturingCostLedgerEntry(req.params.id, req.body))
    res.json(updated)
  })
)

export function registerRoutes(app: Express): void {
  app.use('/api/v1/finance', router)
}

export { router }
export default router
