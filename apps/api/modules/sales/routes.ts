import { Router } from 'express'
import { z } from 'zod'
import { authenticate } from '../../src/middleware/auth'
import { requireRoles } from '../../src/middleware/rbac'
import { validate } from '../../src/middleware/validate'
import { asyncHandler } from '../../src/utils/asyncHandler'
import { AppError as HttpAppError } from '../../src/utils/errors'
import { isAppError } from '../../src/core/errors'
import {
  idSchema,
  paginationParamsSchema,
  createCustomerSchema,
  createSalesOrderSchema,
  createSalesInvoiceSchema,
  applyPaymentSchema,
} from '/opt/data/home/Merlin-GarmentFac/packages/shared/src/index'

import * as customerService from './services/customerService'
import * as salesOrderService from './services/salesOrderService'
import * as salesInvoiceService from './services/salesInvoiceService'
import { updateSalesOrder as updateSalesOrderRepo } from './repositories/salesOrderRepository'
import {
  listSalesInvoicePayments,
  updateSalesInvoicePayment,
  deleteSalesInvoicePayment,
} from './repositories/salesInvoicePaymentRepository'

const router = Router()

// ------------------------------------------------------------------
// Validation helpers
// ------------------------------------------------------------------

const idParams = (...params: string[]) =>
  validate({ params: z.object(Object.fromEntries(params.map((p) => [p, idSchema]))) })

const customerListQuery = paginationParamsSchema.extend({
  search: z.string().trim().optional(),
})

const orderListQuery = paginationParamsSchema.extend({
  customerId: idSchema.optional(),
  status: z.enum(['DRAFT', 'CONFIRMED', 'FULFILLED', 'CANCELLED']).optional(),
})

const invoiceListQuery = paginationParamsSchema.extend({
  customerId: idSchema.optional(),
})

const updateOrderBody = z.object({
  customerId: idSchema.optional(),
  orderDate: z.string().datetime().optional(),
  requiredBy: z.string().datetime().optional(),
  notes: z.string().trim().optional(),
  status: z.enum(['DRAFT', 'CONFIRMED', 'FULFILLED', 'CANCELLED']).optional(),
})

const cancelBody = z.object({ reason: z.string().trim().min(1) })

const invoiceFromOrderBody = z.object({
  invoiceDate: z.string().datetime().optional(),
  dueDate: z.string().datetime().optional(),
  notes: z.string().trim().optional(),
})

const creditNoteBody = z.object({
  amount: z.coerce.number().positive(),
  reason: z.string().trim().min(1),
})

const updatePaymentBody = z.object({
  amount: z.coerce.number().positive().optional(),
  paymentMethod: z.string().trim().min(1).optional(),
  paymentDate: z.string().datetime().optional(),
  note: z.string().trim().optional(),
  bankAccountId: idSchema.optional(),
})

// The generated @prisma/client predates the `Role` enum, so role guards take
// plain strings (rbac compares them against req.user.role as strings at runtime).
const requireSalesRoles = (...roles: string[]) =>
  requireRoles(...(roles as unknown as Parameters<typeof requireRoles>[0]))

const userId = (req: Parameters<Parameters<typeof asyncHandler>[0]>[0]): number | undefined =>
  (req as { user?: { id?: number } }).user?.id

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

// ------------------------------------------------------------------
// Customers
// ------------------------------------------------------------------

router.get(
  '/customers',
  authenticate,
  validate({ query: customerListQuery }),
  asyncHandler(async (req, res) => {
    const { page, pageSize, search } = req.query as {
      page?: number
      pageSize?: number
      search?: string
    }
    const result = await run(() => customerService.listCustomers({ page, pageSize, search }))
    res.json(result)
  })
)

router.post(
  '/customers',
  authenticate,
  requireSalesRoles('ADMIN', 'MANAGER'),
  validate({ body: createCustomerSchema }),
  asyncHandler(async (req, res) => {
    const created = await run(() => customerService.createCustomer(req.body, userId(req)))
    res.status(201).json(created)
  })
)

router.get('/customers/:id', authenticate, idParams('id'), asyncHandler(async (req, res) => {
  const customer = await run(() => customerService.getCustomer(req.params.id))
  res.json(customer)
}))

router.put(
  '/customers/:id',
  authenticate,
  requireSalesRoles('ADMIN', 'MANAGER'),
  idParams('id'),
  validate({ body: createCustomerSchema.partial() }),
  asyncHandler(async (req, res) => {
    const updated = await run(() => customerService.updateCustomer(req.params.id, req.body, userId(req)))
    res.json(updated)
  })
)

router.delete(
  '/customers/:id',
  authenticate,
  requireSalesRoles('ADMIN'),
  idParams('id'),
  asyncHandler(async (_req, res) => {
    await run(() => customerService.deleteCustomer(_req.params.id))
    res.status(204).send()
  })
)

// ------------------------------------------------------------------
// Sales orders
// ------------------------------------------------------------------

router.get(
  '/sales-orders',
  authenticate,
  validate({ query: orderListQuery }),
  asyncHandler(async (req, res) => {
    const { page, pageSize, customerId, status } = req.query as {
      page?: number
      pageSize?: number
      customerId?: string
      status?: string
    }
    const result = await run(() => salesOrderService.listSalesOrders({ page, pageSize, customerId, status }))
    res.json(result)
  })
)

router.post(
  '/sales-orders',
  authenticate,
  requireSalesRoles('ADMIN', 'MANAGER', 'DATA_ENTRY'),
  validate({ body: createSalesOrderSchema }),
  asyncHandler(async (req, res) => {
    const created = await run(() => salesOrderService.createSalesOrder(req.body, userId(req)))
    res.status(201).json(created)
  })
)

router.get('/sales-orders/:id', authenticate, idParams('id'), asyncHandler(async (req, res) => {
  const order = await run(() => salesOrderService.getSalesOrder(req.params.id))
  res.json(order)
}))

router.patch(
  '/sales-orders/:id',
  authenticate,
  requireSalesRoles('ADMIN', 'MANAGER'),
  idParams('id'),
  validate({ body: updateOrderBody }),
  asyncHandler(async (req, res) => {
    const updated = await run(() => updateSalesOrderRepo(req.params.id, req.body))
    res.json(updated)
  })
)

router.post(
  '/sales-orders/:id/confirm',
  authenticate,
  requireSalesRoles('ADMIN', 'MANAGER'),
  idParams('id'),
  asyncHandler(async (req, res) => {
    const updated = await run(() => salesOrderService.confirmSalesOrder(req.params.id, userId(req)))
    res.json(updated)
  })
)

router.post(
  '/sales-orders/:id/fulfill',
  authenticate,
  requireSalesRoles('ADMIN', 'MANAGER'),
  idParams('id'),
  asyncHandler(async (req, res) => {
    const updated = await run(() => salesOrderService.fulfillSalesOrder(req.params.id, userId(req)))
    res.json(updated)
  })
)

router.post(
  '/sales-orders/:id/cancel',
  authenticate,
  requireSalesRoles('ADMIN', 'MANAGER'),
  idParams('id'),
  validate({ body: cancelBody }),
  asyncHandler(async (req, res) => {
    const updated = await run(() => salesOrderService.cancelSalesOrder(req.params.id, req.body.reason, userId(req)))
    res.json(updated)
  })
)

router.post(
  '/sales-orders/:id/invoice',
  authenticate,
  requireSalesRoles('ADMIN', 'MANAGER'),
  idParams('id'),
  validate({ body: invoiceFromOrderBody }),
  asyncHandler(async (req, res) => {
    const invoice = await run(() => salesInvoiceService.createSalesInvoiceFromOrder(req.params.id, req.body, userId(req)))
    res.status(201).json(invoice)
  })
)

// ------------------------------------------------------------------
// Sales invoices
// ------------------------------------------------------------------

router.get(
  '/sales-invoices',
  authenticate,
  validate({ query: invoiceListQuery }),
  asyncHandler(async (req, res) => {
    const { page, pageSize, customerId } = req.query as {
      page?: number
      pageSize?: number
      customerId?: string
    }
    const result = await run(() => salesInvoiceService.listSalesInvoices({ page, pageSize, customerId }))
    res.json(result)
  })
)

router.post(
  '/sales-invoices',
  authenticate,
  requireSalesRoles('ADMIN', 'MANAGER'),
  validate({ body: createSalesInvoiceSchema }),
  asyncHandler(async (req, res) => {
    const invoice = await run(() => salesInvoiceService.createSalesInvoice(req.body, userId(req)))
    res.status(201).json(invoice)
  })
)

router.get('/sales-invoices/:id', authenticate, idParams('id'), asyncHandler(async (req, res) => {
  const invoice = await run(() => salesInvoiceService.getSalesInvoice(req.params.id))
  res.json(invoice)
}))

router.post(
  '/sales-invoices/:id/issue',
  authenticate,
  requireSalesRoles('ADMIN', 'MANAGER'),
  idParams('id'),
  asyncHandler(async (req, res) => {
    const updated = await run(() => salesInvoiceService.issueSalesInvoice(req.params.id, userId(req)))
    res.json(updated)
  })
)

router.post(
  '/sales-invoices/:id/cancel',
  authenticate,
  requireSalesRoles('ADMIN', 'MANAGER'),
  idParams('id'),
  validate({ body: cancelBody }),
  asyncHandler(async (req, res) => {
    const updated = await run(() => salesInvoiceService.cancelSalesInvoice(req.params.id, req.body.reason, userId(req)))
    res.json(updated)
  })
)

router.post(
  '/sales-invoices/:id/payments',
  authenticate,
  requireSalesRoles('ADMIN', 'MANAGER'),
  idParams('id'),
  validate({ body: applyPaymentSchema }),
  asyncHandler(async (req, res) => {
    const result = await run(() => salesInvoiceService.applySalesInvoicePayment(req.params.id, req.body, userId(req)))
    res.status(201).json(result)
  })
)

router.post(
  '/sales-invoices/:id/credit-notes',
  authenticate,
  requireSalesRoles('ADMIN', 'MANAGER'),
  idParams('id'),
  validate({ body: creditNoteBody }),
  asyncHandler(async (req, res) => {
    const result = await run(() =>
      salesInvoiceService.createCreditNote(
        { invoiceId: req.params.id, amount: req.body.amount, reason: req.body.reason },
        userId(req)
      )
    )
    res.status(201).json(result)
  })
)

// ------------------------------------------------------------------
// Sales invoice payments (sub-resource of an invoice)
// ------------------------------------------------------------------

router.get(
  '/sales-invoices/:invoiceId/payments',
  authenticate,
  idParams('invoiceId'),
  asyncHandler(async (req, res) => {
    const payments = await run(() => listSalesInvoicePayments(req.params.invoiceId))
    res.json(payments)
  })
)

router.patch(
  '/sales-invoices/:invoiceId/payments/:paymentId',
  authenticate,
  idParams('invoiceId', 'paymentId'),
  validate({ body: updatePaymentBody }),
  asyncHandler(async (req, res) => {
    const result = await run(() =>
      updateSalesInvoicePayment(req.params.invoiceId, req.params.paymentId, req.body, userId(req))
    )
    res.json(result)
  })
)

router.delete(
  '/sales-invoices/:invoiceId/payments/:paymentId',
  authenticate,
  requireSalesRoles('ADMIN'),
  idParams('invoiceId', 'paymentId'),
  asyncHandler(async (_req, res) => {
    await run(() => deleteSalesInvoicePayment(_req.params.invoiceId, _req.params.paymentId))
    res.status(204).send()
  })
)

export { router }
