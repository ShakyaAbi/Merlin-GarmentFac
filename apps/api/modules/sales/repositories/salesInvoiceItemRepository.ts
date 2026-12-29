import { AppError } from '../../../src/core/errors'

const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

export { prisma }

export type SalesInvoiceItemCreateInput = {
  productId: string
  productCode?: string | null
  productName?: string
  quantity: number
  unitPrice: number
  discountAmount?: number
  taxableAmount?: number
  taxAmount?: number
  lineTotal?: number
  costPrice?: number
  profitAmount?: number
  warehouseId?: string | null
}

export const createSalesInvoiceItems = async (invoiceId: string, items: SalesInvoiceItemCreateInput[]) => {
  if (!items || items.length === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'At least one sales invoice item is required')
  }
  return prisma.salesInvoiceItem.createMany({
    data: items.map((item) => ({
      invoiceId,
      productId: item.productId,
      productCode: item.productCode ?? null,
      productName: item.productName ?? '',
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      discountAmount: item.discountAmount ?? 0,
      taxableAmount: item.taxableAmount ?? 0,
      taxAmount: item.taxAmount ?? 0,
      lineTotal: item.lineTotal ?? 0,
      costPrice: item.costPrice ?? 0,
      profitAmount: item.profitAmount ?? 0,
      warehouseId: item.warehouseId ?? null,
    })),
  })
}

export const listSalesInvoiceItems = async (invoiceId: string) => {
  const invoice = await prisma.salesInvoice.findUnique({
    where: { id: invoiceId },
    select: { id: true },
  })
  if (!invoice) throw new AppError(404, 'NOT_FOUND', 'Sales invoice not found')
  return prisma.salesInvoiceItem.findMany({
    where: { invoiceId },
    orderBy: { createdAt: 'asc' },
  })
}
