import { AppError } from '../../../src/core/errors'

const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

export { prisma }

export type SalesOrderItemInput = {
  productId: string
  productCode?: string | null
  productName?: string
  quantity: number
  unitPrice: number
  discountAmount?: number
  taxAmount?: number
}

export type SalesOrderCreateInput = {
  customerId: string
  orderDate?: Date | string | null
  requiredBy?: Date | string | null
  notes?: string | null
  items: SalesOrderItemInput[]
  createdBy?: number
}

export type SalesOrderUpdateInput = Partial<
  Omit<SalesOrderCreateInput, 'customerId' | 'items'> & {
    customerId?: string
    status?: 'DRAFT' | 'CONFIRMED' | 'FULFILLED' | 'CANCELLED'
  }
>

const dec = (value: number | null | undefined): number => Number(value ?? 0)
const parseDate = (value: Date | string | null | undefined): Date | null => {
  if (!value) return null
  const date = typeof value === 'string' ? new Date(value) : value
  return Number.isNaN(date.getTime()) ? null : date
}

const lineTotal = (item: SalesOrderItemInput) =>
  dec(item.quantity) * dec(item.unitPrice) - dec(item.discountAmount) + dec(item.taxAmount)

export const createSalesOrder = async (data: SalesOrderCreateInput, userId?: number) => {
  if (!data.items || data.items.length === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'At least one sales order item is required')
  }

  const orderDate = parseDate(data.orderDate) || new Date()
  const items = data.items.map((item) => ({
    ...item,
    productName: item.productName ?? '',
    discountAmount: dec(item.discountAmount),
    taxAmount: dec(item.taxAmount),
    lineTotal: lineTotal(item),
  }))

  const subtotal = items.reduce((sum, item) => sum + dec(item.quantity) * dec(item.unitPrice), 0)
  const discountAmount = items.reduce((sum, item) => sum + dec(item.discountAmount), 0)
  const taxAmount = items.reduce((sum, item) => sum + dec(item.taxAmount), 0)
  const grandTotal = subtotal - discountAmount + taxAmount

  return prisma.$transaction(async (tx: any) => {
    const order = await tx.salesOrder.create({
      data: {
        customerId: data.customerId,
        orderDate,
        requiredBy: parseDate(data.requiredBy),
        notes: data.notes ?? null,
        subtotal,
        discountAmount,
        taxAmount,
        grandTotal,
        createdBy: userId ?? data.createdBy ?? null,
        updatedBy: userId ?? data.createdBy ?? null,
      },
    })

    await tx.salesOrderItem.createMany({
      data: items.map((item) => ({
        salesOrderId: order.id,
        productId: item.productId,
        productCode: item.productCode ?? null,
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: dec(item.unitPrice),
        discountAmount: dec(item.discountAmount),
        taxAmount: dec(item.taxAmount),
        lineTotal: dec(item.lineTotal),
      })),
    })

    return order
  })
}

export const getSalesOrder = async (id: string) => {
  const order = await prisma.salesOrder.findUnique({
    where: { id },
    include: { items: true, customer: true },
  })
  if (!order) throw new AppError(404, 'NOT_FOUND', 'Sales order not found')
  return order
}

export const listSalesOrders = async (opts: {
  skip?: number
  take?: number
  customerId?: string
  status?: 'DRAFT' | 'CONFIRMED' | 'FULFILLED' | 'CANCELLED'
} = {}) => {
  const where: Record<string, unknown> = {}
  if (opts.customerId) where.customerId = opts.customerId
  if (opts.status) where.status = opts.status
  return prisma.salesOrder.findMany({
    where,
    skip: opts.skip,
    take: opts.take,
    orderBy: { orderDate: 'desc' },
    include: { items: true, customer: true },
  })
}

export const countSalesOrders = async (opts: {
  customerId?: string
  status?: 'DRAFT' | 'CONFIRMED' | 'FULFILLED' | 'CANCELLED'
} = {}) => {
  const where: Record<string, unknown> = {}
  if (opts.customerId) where.customerId = opts.customerId
  if (opts.status) where.status = opts.status
  return prisma.salesOrder.count({ where })
}

export const updateSalesOrder = async (id: string, data: SalesOrderUpdateInput) => {
  const updateData: Record<string, unknown> = {}
  if (data.customerId !== undefined) updateData.customerId = data.customerId
  if (data.orderDate !== undefined) updateData.orderDate = parseDate(data.orderDate)
  if (data.requiredBy !== undefined) updateData.requiredBy = parseDate(data.requiredBy)
  if (data.notes !== undefined) updateData.notes = data.notes ?? null
  if (data.status !== undefined) updateData.status = data.status

  try {
    return await prisma.salesOrder.update({ where: { id }, data: updateData })
  } catch (error: any) {
    if (error?.code === 'P2025') throw new AppError(404, 'NOT_FOUND', 'Sales order not found')
    throw error
  }
}

export const cancelSalesOrder = async (id: string, reason: string, userId?: number) => {
  return prisma.$transaction(async (tx: any) => {
    const order = await tx.salesOrder.findUnique({ where: { id } })
    if (!order) throw new AppError(404, 'NOT_FOUND', 'Sales order not found')
    if (order.status === 'CANCELLED') {
      throw new AppError(409, 'INVALID_STATUS', 'Sales order is already cancelled')
    }

    await tx.salesOrder.update({
      where: { id },
      data: {
        status: 'CANCELLED',
        cancelledBy: userId ?? null,
        cancelledAt: new Date(),
        cancellationReason: reason,
      },
    })

    return tx.salesOrder.findUnique({
      where: { id },
      include: { items: true, customer: true },
    })
  })
}
