import { AppError, ERROR_CODES } from '../../../src/core/errors'
import { eventBus } from '../../../src/core/events'
import {
  createSalesInvoice as createSalesInvoiceRepo,
  getSalesInvoice as getSalesInvoiceRepo,
  listSalesInvoices as listSalesInvoicesRepo,
  countSalesInvoices as countSalesInvoicesRepo,
  updateSalesInvoice as updateSalesInvoiceRepo,
  cancelSalesInvoice as cancelSalesInvoiceRepo,
} from '../repositories/salesInvoiceRepository'
import { recordSalesInvoicePayment as recordSalesInvoicePaymentRepo } from '../repositories/salesInvoicePaymentRepository'
import { getSalesOrder as getSalesOrderRepo } from '../repositories/salesOrderRepository'
import {
  createSalesInvoiceSchema,
  applyPaymentSchema,
  paginationParamsSchema,
  type CreateSalesInvoiceInput,
  type ApplyPaymentInput,
} from '/opt/data/home/Merlin-GarmentFac/packages/shared/src/index'

// The generated Prisma client is not available in this environment, so the
// service instantiates its own client, exactly as the repository layer does.
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

function parseInput<T = unknown>(schema: unknown, input: unknown): T {
  try {
    return (schema as { parse: (value: unknown) => unknown }).parse(input) as T
  } catch (error: unknown) {
    const issues = (error as { issues?: Array<unknown> })?.issues
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid input', { issues })
  }
}

const dec = (value: number | null | undefined): number => Number(value ?? 0)

/* ========================================================================
   Sales invoices
   Fiscal-year numbering (INV-<fiscalYear>-<seq>) and the SALES_INVOICE
   ledger entry are allocated inside the repository transaction.
   ======================================================================== */

export const createSalesInvoice = async (input: unknown, createdBy?: number) => {
  const data = parseInput<CreateSalesInvoiceInput>(createSalesInvoiceSchema, input)
  const invoiceDate = data.invoiceDate ? new Date(data.invoiceDate) : new Date()
  const fiscalYear = String(invoiceDate.getFullYear())
  const invoice = await createSalesInvoiceRepo(
    { ...data, fiscalYear },
    data.items,
    createdBy
  )
  await eventBus.emit('sales.invoice.created', { invoice })
  return invoice
}

export const createSalesInvoiceFromOrder = async (
  orderId: string,
  input: { invoiceDate?: string | null; dueDate?: string | null; notes?: string | null } = {},
  createdBy?: number
) => {
  const order = await getSalesOrderRepo(orderId)
  if (order.status === 'DRAFT') {
    throw new AppError(
      409,
      ERROR_CODES.INVALID_STATE_TRANSITION,
      'Cannot create an invoice from a draft sales order'
    )
  }
  if (order.status === 'CANCELLED') {
    throw new AppError(
      409,
      ERROR_CODES.INVALID_STATE_TRANSITION,
      'Cannot create an invoice from a cancelled sales order'
    )
  }
  const items = (order.items ?? []).map((item: unknown) => {
    const line = item as {
      productId: string
      productCode?: string | null
      productName: string
      quantity: number
      unitPrice: number
      discountAmount?: number
      taxAmount?: number
    }
    return {
      productId: line.productId,
      productCode: line.productCode ?? null,
      productName: line.productName,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      discountAmount: line.discountAmount ?? 0,
      taxAmount: line.taxAmount ?? 0,
    }
  })
  const invoiceDate = input.invoiceDate ? new Date(input.invoiceDate) : new Date()
  return createSalesInvoice(
    {
      customerId: order.customerId,
      salesOrderId: order.id,
      invoiceDate: invoiceDate.toISOString(),
      dueDate: input.dueDate ?? undefined,
      notes: input.notes ?? undefined,
      items,
    },
    createdBy
  )
}

export const getSalesInvoice = async (id: string) => getSalesInvoiceRepo(id)

export const listSalesInvoices = async (
  opts: Record<string, unknown> = {}
) => {
  const params = parseInput<{ page: number; pageSize: number }>(
    paginationParamsSchema,
    opts
  )
  const { page, pageSize } = params
  const { customerId } = opts as { customerId?: string }
  const skip = (page - 1) * pageSize
  const where: Record<string, unknown> = {}
  if (customerId) where.customerId = customerId
  const [data, total] = await Promise.all([
    listSalesInvoicesRepo(
      { skip, take: pageSize, where, include: { items: true, customer: true, payments: true } } as any
    ),
    countSalesInvoicesRepo({ where } as any),
  ])
  return {
    data,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  }
}

export const issueSalesInvoice = async (id: string, createdBy?: number) => {
  const invoice = await getSalesInvoiceRepo(id)
  if (invoice.invoiceStatus !== 'DRAFT') {
    throw new AppError(
      409,
      ERROR_CODES.INVALID_STATE_TRANSITION,
      `Cannot issue a sales invoice in ${invoice.invoiceStatus} status`
    )
  }
  const updated = await updateSalesInvoiceRepo(id, {
    invoiceStatus: 'ISSUED',
    issuedAt: new Date(),
    issuedBy: createdBy ?? null,
  })
  await eventBus.emit('sales.invoice.issued', { invoice: updated })
  return updated
}

export const cancelSalesInvoice = async (id: string, reason: string, createdBy?: number) => {
  const invoice = await getSalesInvoiceRepo(id)
  if (invoice.invoiceStatus === 'CANCELLED') {
    throw new AppError(
      409,
      ERROR_CODES.INVALID_STATE_TRANSITION,
      'Sales invoice is already cancelled'
    )
  }
  const updated = await cancelSalesInvoiceRepo(id, reason, createdBy)
  await eventBus.emit('sales.invoice.cancelled', { invoice: updated, reason })
  return updated
}

/* ========================================================================
   Payment application
   Due-validation (amount <= remaining due) and issued-status gating live in
   the repository; the service validates input, applies the payment and emits.
   ======================================================================== */

export const applySalesInvoicePayment = async (invoiceId: string, input: unknown, createdBy?: number) => {
  const data = parseInput<ApplyPaymentInput>(
    applyPaymentSchema,
    { invoiceId, ...(input as Record<string, unknown>) }
  )
  const result = await recordSalesInvoicePaymentRepo(
    invoiceId,
    {
      amount: data.amount,
      paymentMethod: data.paymentMethod,
      paymentDate: data.paymentDate ?? null,
      note: data.note ?? null,
      bankAccountId: data.bankAccountId ?? null,
    },
    createdBy
  )
  await eventBus.emit('sales.payment.applied', {
    invoiceId,
    amount: data.amount,
    paymentMethod: data.paymentMethod,
    paidAmount: result.paidAmount,
    dueAmount: result.dueAmount,
    paymentStatus: result.paymentStatus,
  })
  return result
}

/* ========================================================================
   Credit notes
   The schema has no CREDIT_NOTE ledger entry type, so a credit note reduces
   the customer receivable on the credit side (PAYMENT_RECEIVED entry with
   referenceType 'credit_note', no cash) and reduces the invoice due amount.
   Invoice + ledger entry are committed atomically.
   ======================================================================== */

export const createCreditNote = async (
  input: { invoiceId: string; amount: number; reason: string },
  createdBy?: number
) => {
  const invoice = await getSalesInvoiceRepo(input.invoiceId)
  if (invoice.invoiceStatus === 'CANCELLED') {
    throw new AppError(
      409,
      ERROR_CODES.INVALID_STATE_TRANSITION,
      'Cannot create a credit note for a cancelled invoice'
    )
  }
  const amount = Number(input.amount)
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Credit note amount must be positive')
  }
  const dueAmount = dec(invoice.dueAmount)
  if (amount > dueAmount) {
    throw new AppError(
      409,
      ERROR_CODES.CONFLICT,
      'Credit note amount exceeds the outstanding due amount'
    )
  }
  const newDue = dueAmount - amount
  const updated = await prisma.$transaction(async (tx: any) => {
    const updatedInvoice = await tx.salesInvoice.update({
      where: { id: input.invoiceId },
      data: { dueAmount: newDue, paymentStatus: newDue <= 0 ? 'PAID' : invoice.paymentStatus },
    })
    await tx.customerLedgerEntry.create({
      data: {
        customerId: invoice.customerId,
        entryType: 'PAYMENT_RECEIVED',
        entryDate: new Date(),
        referenceType: 'credit_note',
        referenceId: null,
        documentNumber: null,
        description: `Credit note: ${input.reason}`,
        debit: 0,
        credit: amount,
        createdBy: createdBy ?? null,
      },
    })
    return updatedInvoice
  })
  const creditNote = {
    invoiceId: input.invoiceId,
    amount,
    reason: input.reason,
    createdBy,
    createdAt: new Date(),
  }
  await eventBus.emit('sales.creditNote.created', { creditNote, invoice: updated })
  return { creditNote, invoice: updated }
}

/* ========================================================================
   Overdue invoice detection
   ======================================================================== */

export const detectOverdueInvoices = async (now: Date = new Date()) => {
  const invoices = await prisma.salesInvoice.findMany({
    where: {
      dueDate: { lt: now },
      invoiceStatus: { not: 'CANCELLED' },
      paymentStatus: { not: 'PAID' },
    },
    include: { customer: true },
    orderBy: { dueDate: 'asc' },
  })
  for (const invoice of invoices) {
    const dueDate = invoice.dueDate ? new Date(invoice.dueDate) : now
    const daysOverdue = Math.max(0, Math.ceil((now.getTime() - dueDate.getTime()) / 86400000))
    await eventBus.emit('sales.invoice.overdue', {
      invoice,
      dueDate: invoice.dueDate,
      daysOverdue,
    })
  }
  return invoices
}
