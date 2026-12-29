import { AppError } from '../../../src/core/errors'

const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

export { prisma }

export type SalesInvoiceItemInput = {
  productId: string
  productCode?: string | null
  productName?: string
  quantity: number
  unitPrice: number
  discountAmount?: number
  taxableAmount?: number
  taxAmount?: number
  costPrice?: number
  profitAmount?: number
  warehouseId?: string | null
}

export type SalesInvoiceCreateInput = {
  customerId: string
  salesOrderId?: string | null
  invoiceDate?: Date | string | null
  dueDate?: Date | string | null
  fiscalYear?: string | null
  invoiceNumber?: string | null
  discountAmount?: number
  taxableAmount?: number
  nonTaxableAmount?: number
  taxAmount?: number
  paidAmount?: number
  notes?: string | null
  createdBy?: number
}

const dec = (value: number | null | undefined): number => Number(value ?? 0)
const parseDate = (value: Date | string | null | undefined): Date | null => {
  if (!value) return null
  const date = typeof value === 'string' ? new Date(value) : value
  return Number.isNaN(date.getTime()) ? null : date
}

const lineTotal = (item: SalesInvoiceItemInput) =>
  dec(item.quantity) * dec(item.unitPrice) - dec(item.discountAmount) + dec(item.taxAmount)

export const createSalesInvoice = async (
  data: SalesInvoiceCreateInput,
  items: SalesInvoiceItemInput[],
  userId?: number
) => {
  if (!items || items.length === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'At least one sales invoice item is required')
  }

  const invoiceDate = parseDate(data.invoiceDate) || new Date()
  const fiscalYear = data.fiscalYear?.trim() || String(invoiceDate.getFullYear())

  const normalizedItems = items.map((item) => ({
    ...item,
    productName: item.productName ?? '',
    discountAmount: dec(item.discountAmount),
    taxableAmount: dec(item.taxableAmount),
    taxAmount: dec(item.taxAmount),
    lineTotal: lineTotal(item),
    costPrice: dec(item.costPrice),
    profitAmount: dec(item.profitAmount),
  }))

  const subtotal = normalizedItems.reduce(
    (sum, item) => sum + dec(item.quantity) * dec(item.unitPrice),
    0
  )
  const discountAmount = dec(data.discountAmount)
  const taxAmount = dec(data.taxAmount)
  const grandTotal = subtotal - discountAmount + taxAmount

  return prisma.$transaction(async (tx: any) => {
    // Allocate an invoice number when none is supplied (fiscal-year segmented sequence).
    let invoiceNumber = data.invoiceNumber?.trim() || null
    if (!invoiceNumber) {
      const seq = await tx.documentSequence.upsert({
        where: { key: `sales_invoice:${fiscalYear}` },
        create: { key: `sales_invoice:${fiscalYear}`, nextNumber: 1 },
        update: { nextNumber: { increment: 1 } },
      })
      invoiceNumber = `INV-${fiscalYear}-${String(seq.nextNumber).padStart(5, '0')}`
    }

    const invoice = await tx.salesInvoice.create({
      data: {
        invoiceNumber,
        fiscalYear,
        customerId: data.customerId,
        salesOrderId: data.salesOrderId ?? null,
        invoiceDate,
        dueDate: parseDate(data.dueDate),
        subtotal,
        discountAmount,
        taxableAmount: dec(data.taxableAmount),
        nonTaxableAmount: dec(data.nonTaxableAmount),
        taxAmount,
        grandTotal,
        paidAmount: dec(data.paidAmount ?? 0),
        dueAmount: grandTotal - dec(data.paidAmount ?? 0),
        paymentStatus: 'UNPAID',
        invoiceStatus: 'DRAFT',
        notes: data.notes ?? null,
        createdBy: userId ?? data.createdBy ?? null,
        updatedBy: userId ?? data.createdBy ?? null,
      },
    })

    await tx.salesInvoiceItem.createMany({
      data: normalizedItems.map((item) => ({
        invoiceId: invoice.id,
        productId: item.productId,
        productCode: item.productCode ?? null,
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: dec(item.unitPrice),
        discountAmount: dec(item.discountAmount),
        taxableAmount: dec(item.taxableAmount),
        taxAmount: dec(item.taxAmount),
        lineTotal: dec(item.lineTotal),
        costPrice: dec(item.costPrice),
        profitAmount: dec(item.profitAmount),
        warehouseId: item.warehouseId ?? null,
      })),
    })

    // Double-entry ledger: a sales invoice debits the customer receivable.
    await tx.customerLedgerEntry.create({
      data: {
        customerId: data.customerId,
        entryType: 'SALES_INVOICE',
        entryDate: invoiceDate,
        referenceType: 'sales_invoice',
        referenceId: invoice.id,
        documentNumber: invoiceNumber,
        description: `Sales invoice ${invoiceNumber}`,
        debit: grandTotal,
        credit: 0,
        createdBy: userId ?? data.createdBy ?? null,
      },
    })

    return invoice
  })
}

export const getSalesInvoice = async (id: string) => {
  const invoice = await prisma.salesInvoice.findUnique({
    where: { id },
    include: { items: true, customer: true, payments: true },
  })
  if (!invoice) throw new AppError(404, 'NOT_FOUND', 'Sales invoice not found')
  return invoice
}

export const listSalesInvoices = async (opts: {
  skip?: number
  take?: number
  customerId?: string
  page?: number
  pageSize?: number
} = {}) => {
  const page = opts.page || 1
  const pageSize = opts.pageSize || 20
  const skip = opts.skip ?? (page - 1) * pageSize
  const where: Record<string, unknown> = {}
  if (opts.customerId) where.customerId = opts.customerId
  return prisma.salesInvoice.findMany({
    where,
    skip,
    take: pageSize,
    orderBy: { createdAt: 'desc' },
    include: { items: true, customer: true, payments: true },
  })
}

export const updateSalesInvoice = async (id: string, data: Record<string, unknown>) => {
  try {
    return await prisma.salesInvoice.update({ where: { id }, data })
  } catch (error: any) {
    if (error?.code === 'P2025') throw new AppError(404, 'NOT_FOUND', 'Sales invoice not found')
    throw error
  }
}

export const cancelSalesInvoice = async (id: string, reason: string, userId?: number) => {
  return prisma.$transaction(async (tx: any) => {
    const invoice = await tx.salesInvoice.findUnique({ where: { id } })
    if (!invoice) throw new AppError(404, 'NOT_FOUND', 'Sales invoice not found')
    if (invoice.invoiceStatus === 'CANCELLED') {
      throw new AppError(409, 'INVALID_STATUS', 'Sales invoice is already cancelled')
    }

    await tx.salesInvoice.update({
      where: { id },
      data: {
        invoiceStatus: 'CANCELLED',
        cancelledBy: userId ?? null,
        cancelledAt: new Date(),
        cancellationReason: reason,
      },
    })

    return tx.salesInvoice.findUnique({
      where: { id },
      include: { items: true, customer: true, payments: true },
    })
  })
}

export const countSalesInvoices = async (opts: { customerId?: string } = {}) => {
  const where: Record<string, unknown> = {}
  if (opts.customerId) where.customerId = opts.customerId
  return prisma.salesInvoice.count({ where })
}
