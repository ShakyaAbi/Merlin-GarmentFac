import { AppError, ERROR_CODES } from '../../../src/core/errors'
import { eventBus } from '../../../src/core/events'
import {
  createSalesOrder as createSalesOrderRepo,
  getSalesOrder as getSalesOrderRepo,
  listSalesOrders as listSalesOrdersRepo,
  countSalesOrders as countSalesOrdersRepo,
  updateSalesOrder as updateSalesOrderRepo,
  cancelSalesOrder as cancelSalesOrderRepo,
} from '../repositories/salesOrderRepository'
import { createSalesOrderSchema, paginationParamsSchema, type CreateSalesOrderInput } from '/opt/data/home/Merlin-GarmentFac/packages/shared/src/index'

function parseInput<T = unknown>(schema: unknown, input: unknown): T {
  try {
    return (schema as { parse: (value: unknown) => unknown }).parse(input) as T
  } catch (error: unknown) {
    const issues = (error as { issues?: Array<unknown> })?.issues
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid input', { issues })
  }
}

/* ========================================================================
   Sales order lifecycle: DRAFT -> CONFIRMED -> FULFILLED, with cancellation
   possible from any non-cancelled state.
   ======================================================================== */

export const createSalesOrder = async (input: unknown, createdBy?: number) => {
  const data = parseInput<CreateSalesOrderInput>(createSalesOrderSchema, input)
  const order = await createSalesOrderRepo(data, createdBy)
  await eventBus.emit('sales.order.created', { order })
  return order
}

export const getSalesOrder = async (id: string) => getSalesOrderRepo(id)

export const listSalesOrders = async (
  opts: Record<string, unknown> = {}
) => {
  const params = parseInput<{ page: number; pageSize: number }>(
    paginationParamsSchema,
    opts
  )
  const { page, pageSize } = params
  const { customerId, status } = opts as {
    customerId?: string
    status?: 'DRAFT' | 'CONFIRMED' | 'FULFILLED' | 'CANCELLED'
  }
  const skip = (page - 1) * pageSize
  const where: Record<string, unknown> = {}
  if (customerId) where.customerId = customerId
  if (status) where.status = status
  const [data, total] = await Promise.all([
    listSalesOrdersRepo(
      { skip, take: pageSize, where, include: { items: true, customer: true } } as any
    ),
    countSalesOrdersRepo({ where } as any),
  ])
  return {
    data,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  }
}

export const confirmSalesOrder = async (id: string, createdBy?: number) => {
  const order = await getSalesOrderRepo(id)
  if (order.status !== 'DRAFT') {
    throw new AppError(
      409,
      ERROR_CODES.INVALID_STATE_TRANSITION,
      `Cannot confirm a sales order in ${order.status} status`
    )
  }
  const updated = await updateSalesOrderRepo(id, { status: 'CONFIRMED' })
  await eventBus.emit('sales.order.confirmed', { order: updated, previousStatus: 'DRAFT' })
  return updated
}

export const fulfillSalesOrder = async (id: string, createdBy?: number) => {
  const order = await getSalesOrderRepo(id)
  if (order.status !== 'CONFIRMED') {
    throw new AppError(
      409,
      ERROR_CODES.INVALID_STATE_TRANSITION,
      `Cannot fulfill a sales order in ${order.status} status`
    )
  }
  const updated = await updateSalesOrderRepo(id, { status: 'FULFILLED' })
  await eventBus.emit('sales.order.fulfilled', { order: updated, previousStatus: 'CONFIRMED' })
  return updated
}

export const cancelSalesOrder = async (id: string, reason: string, createdBy?: number) => {
  const order = await getSalesOrderRepo(id)
  if (order.status === 'CANCELLED') {
    throw new AppError(
      409,
      ERROR_CODES.INVALID_STATE_TRANSITION,
      'Sales order is already cancelled'
    )
  }
  const updated = await cancelSalesOrderRepo(id, reason, createdBy)
  await eventBus.emit('sales.order.cancelled', { order: updated, reason })
  return updated
}
