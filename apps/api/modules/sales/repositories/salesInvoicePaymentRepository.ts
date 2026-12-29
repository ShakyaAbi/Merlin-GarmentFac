import { AppError } from '../../../src/core/errors'

const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

export { prisma }

export type SalesInvoicePaymentInput = {
  amount: number
  paymentMethod: string
  paymentDate?: Date | string | null
  note?: string | null
  bankAccountId?: string | null
}

const dec = (value: number | null | undefined): number => Number(value ?? 0)
const parseDate = (value: Date | string | null | undefined): Date | null => {
  if (!value) return null
  const date = typeof value === 'string' ? new Date(value) : value
  return Number.isNaN(date.getTime()) ? null : date
}

const mapPaymentStatus = (paidAmount: number, grandTotal: number) => {
  if (paidAmount >= grandTotal) return 'PAID'
  if (paidAmount > 0) return 'PARTIAL'
  return 'UNPAID'
}

async function refreshInvoicePaymentTotals(
  tx: any,
  invoiceId: string,
  grandTotal: number,
  customerId: string
) {
  const aggregate = await tx.salesInvoicePayment.aggregate({
    where: { invoiceId },
    _sum: { amount: true },
  })
  const paidAmount = dec(aggregate._sum.amount || 0)
  const total = dec(grandTotal)
  const dueAmount = total - paidAmount

  await tx.salesInvoice.update({
    where: { id: invoiceId },
    data: {
      paidAmount,
      dueAmount,
      paymentStatus: mapPaymentStatus(paidAmount, total),
    },
  })

  return { paidAmount, dueAmount, grandTotal: total }
}

async function appendPaymentLedgerEntry(tx: any, invoice: any, input: {
  amount: number
  entryDate: Date
  referenceId: string
  documentNumber: string | null
  description: string
  createdBy: number | null
  reverse?: boolean
}) {
  const debit = input.reverse ? input.amount : 0
  const credit = input.reverse ? 0 : input.amount
  return tx.customerLedgerEntry.create({
    data: {
      customerId: invoice.customerId,
      entryType: 'PAYMENT_RECEIVED',
      entryDate: input.entryDate,
      referenceType: 'sales_invoice_payment',
      referenceId: input.referenceId,
      documentNumber: input.documentNumber,
      description: input.description,
      debit,
      credit,
      createdBy: input.createdBy,
    },
  })
}

export const recordSalesInvoicePayment = async (
  invoiceId: string,
  payment: SalesInvoicePaymentInput,
  userId?: number
) => {
  return prisma.$transaction(async (tx: any) => {
    const invoice = await tx.salesInvoice.findUnique({
      where: { id: invoiceId },
      include: { payments: true },
    })
    if (!invoice) throw new AppError(404, 'NOT_FOUND', 'Sales invoice not found')
    if (invoice.invoiceStatus === 'CANCELLED') {
      throw new AppError(409, 'INVALID_STATUS', 'Cannot record a payment for a cancelled invoice')
    }
    if (invoice.invoiceStatus !== 'ISSUED') {
      throw new AppError(409, 'INVALID_STATUS', 'Payments can only be recorded after an invoice is issued')
    }

    const amount = dec(payment.amount)
    const grandTotal = dec(invoice.grandTotal || 0)
    const paidAmount = dec(invoice.paidAmount || 0)
    const dueAmount = grandTotal - paidAmount
    if (amount > dueAmount) {
      throw new AppError(400, 'PAYMENT_EXCEEDS_DUE', 'Payment amount exceeds the remaining due amount')
    }

    const fiscalYear = invoice.fiscalYear || String(invoice.invoiceDate.getFullYear())
    const seq = await tx.documentSequence.upsert({
      where: { key: `payment:${fiscalYear}` },
      create: { key: `payment:${fiscalYear}`, nextNumber: 1 },
      update: { nextNumber: { increment: 1 } },
    })
    const paymentNumber = `PAY-${fiscalYear}-${String(seq.nextNumber).padStart(5, '0')}`

    const created = await tx.salesInvoicePayment.create({
      data: {
        paymentNumber,
        invoiceId,
        paymentDate: parseDate(payment.paymentDate) || new Date(),
        amount,
        paymentMethod: payment.paymentMethod,
        note: payment.note ?? null,
        receivedBy: userId ?? null,
        bankAccountId: payment.bankAccountId ?? null,
      },
    })

    await appendPaymentLedgerEntry(tx, invoice, {
      amount,
      entryDate: created.paymentDate,
      referenceId: created.id,
      documentNumber: paymentNumber,
      description: `Payment received for ${invoice.invoiceNumber || invoice.id}`,
      createdBy: userId ?? null,
    })

    const totals = await refreshInvoicePaymentTotals(tx, invoiceId, invoice.grandTotal, invoice.customerId)
    return {
      ...invoice,
      paidAmount: totals.paidAmount,
      dueAmount: totals.dueAmount,
      paymentStatus: mapPaymentStatus(totals.paidAmount, totals.grandTotal),
    }
  })
}

export const updateSalesInvoicePayment = async (
  invoiceId: string,
  paymentId: string,
  payment: SalesInvoicePaymentInput,
  userId?: number
) => {
  return prisma.$transaction(async (tx: any) => {
    const invoice = await tx.salesInvoice.findUnique({ where: { id: invoiceId } })
    if (!invoice) throw new AppError(404, 'NOT_FOUND', 'Sales invoice not found')
    if (invoice.invoiceStatus === 'CANCELLED') {
      throw new AppError(409, 'INVALID_STATUS', 'Cannot update a payment for a cancelled invoice')
    }

    const existing = await tx.salesInvoicePayment.findFirst({ where: { id: paymentId, invoiceId } })
    if (!existing) throw new AppError(404, 'NOT_FOUND', 'Sales invoice payment not found')

    const amount = dec(payment.amount)
    await tx.salesInvoicePayment.update({
      where: { id: paymentId },
      data: {
        amount,
        paymentMethod: payment.paymentMethod,
        paymentDate: parseDate(payment.paymentDate) || existing.paymentDate,
        note: payment.note ?? null,
        receivedBy: userId ?? existing.receivedBy ?? null,
        bankAccountId: payment.bankAccountId === undefined ? existing.bankAccountId : payment.bankAccountId ?? null,
      },
    })

    await appendPaymentLedgerEntry(tx, invoice, {
      amount,
      entryDate: parseDate(payment.paymentDate) || existing.paymentDate,
      referenceId: existing.id,
      documentNumber: existing.paymentNumber,
      description: `Payment received for ${invoice.invoiceNumber || invoice.id}`,
      createdBy: userId ?? existing.receivedBy ?? null,
    })

    const totals = await refreshInvoicePaymentTotals(tx, invoiceId, invoice.grandTotal, invoice.customerId)
    return {
      ...invoice,
      paidAmount: totals.paidAmount,
      dueAmount: totals.dueAmount,
      paymentStatus: mapPaymentStatus(totals.paidAmount, totals.grandTotal),
    }
  })
}

export const deleteSalesInvoicePayment = async (invoiceId: string, paymentId: string) => {
  return prisma.$transaction(async (tx: any) => {
    const invoice = await tx.salesInvoice.findUnique({ where: { id: invoiceId } })
    if (!invoice) throw new AppError(404, 'NOT_FOUND', 'Sales invoice not found')
    if (invoice.invoiceStatus === 'CANCELLED') {
      throw new AppError(409, 'INVALID_STATUS', 'Cannot delete a payment from a cancelled invoice')
    }

    const existing = await tx.salesInvoicePayment.findFirst({ where: { id: paymentId, invoiceId } })
    if (!existing) throw new AppError(404, 'NOT_FOUND', 'Sales invoice payment not found')

    const amount = dec(existing.amount)

    await tx.salesInvoicePayment.delete({ where: { id: paymentId } })
    await refreshInvoicePaymentTotals(tx, invoiceId, invoice.grandTotal, invoice.customerId)

    // Reverse the payment ledger entry: debit the receivable back.
    await appendPaymentLedgerEntry(tx, invoice, {
      amount,
      entryDate: existing.paymentDate,
      referenceId: existing.id,
      documentNumber: existing.paymentNumber,
      description: `Payment reversed for ${invoice.invoiceNumber || invoice.id}`,
      createdBy: null,
      reverse: true,
    })

    return {
      ...invoice,
      paidAmount: 0,
      dueAmount: dec(invoice.grandTotal || 0),
      paymentStatus: 'UNPAID',
    }
  })
}

export const listSalesInvoicePayments = async (invoiceId: string) => {
  const invoice = await prisma.salesInvoice.findUnique({
    where: { id: invoiceId },
    select: { id: true },
  })
  if (!invoice) throw new AppError(404, 'NOT_FOUND', 'Sales invoice not found')
  return prisma.salesInvoicePayment.findMany({
    where: { invoiceId },
    orderBy: { paymentDate: 'desc' },
  })
}
