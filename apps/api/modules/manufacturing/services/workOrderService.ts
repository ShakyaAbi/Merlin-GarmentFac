import { AppError, ERROR_CODES } from '../../../src/core/errors'
import { eventBus } from '../../../src/core/events'
import {
  createWorkOrderSchema,
  workOrderStatusTransitionSchema,
  type CreateWorkOrderInput,
  type WorkOrderStatusTransition,
} from '../../../../../packages/shared/src/index'

import {
  createWorkOrder as createWorkOrderRepo,
  getWorkOrder as getWorkOrderRepo,
  listWorkOrders as listWorkOrdersRepo,
  countWorkOrders as countWorkOrdersRepo,
  transitionWorkOrderStatus as transitionWorkOrderStatusRepo,
  type WorkOrderStatus,
} from '../repositories/workOrderRepository'

function parseInput<T = unknown>(schema: unknown, input: unknown): T {
  try {
    return (schema as { parse: (value: unknown) => unknown }).parse(input) as T
  } catch (error: unknown) {
    const issues = (error as { issues?: Array<unknown> })?.issues
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid input', { issues })
  }
}

const validTransitions: Record<WorkOrderStatus, WorkOrderStatus[]> = {
  DRAFT: ['MATERIAL_ISSUED', 'IN_PROGRESS', 'CANCELLED'],
  MATERIAL_ISSUED: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
}

export const createWorkOrderService = async (data: unknown) => {
  const input = parseInput<CreateWorkOrderInput>(createWorkOrderSchema, data)
  const workOrder = await createWorkOrderRepo(input)
  await eventBus.emit('workOrder.created', { workOrder })
  return workOrder
}

export const getWorkOrderService = async (id: string) => {
  return getWorkOrderRepo(id)
}

export type WorkOrderListResult = {
  data: unknown[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export const listWorkOrdersService = async (opts: {
  page?: number
  pageSize?: number
  finishedGoodId?: string
  status?: WorkOrderStatus
} = {}): Promise<WorkOrderListResult> => {
  const page = opts.page ?? 1
  const pageSize = opts.pageSize ?? 50
  const skip = (page - 1) * pageSize
  const [data, total] = await Promise.all([
    listWorkOrdersRepo({
      skip,
      take: pageSize,
      finishedGoodId: opts.finishedGoodId,
      status: opts.status,
    }),
    countWorkOrdersRepo({
      finishedGoodId: opts.finishedGoodId,
      status: opts.status,
    }),
  ])
  return { data, total, page, pageSize, totalPages: Math.ceil(total / pageSize) }
}

export const transitionWorkOrderService = async (id: string, status: WorkOrderStatus) => {
  const current = await getWorkOrderRepo(id)
  const allowed = validTransitions[current.status as WorkOrderStatus]
  if (!allowed.includes(status)) {
    throw new AppError(
      409,
      ERROR_CODES.INVALID_STATE_TRANSITION,
      `Cannot transition work order from ${current.status} to ${status}`,
      { from: current.status, to: status }
    )
  }
  const workOrder = await transitionWorkOrderStatusRepo(id, status)
  await eventBus.emit('workOrder.statusChanged', { id, from: current.status, to: status, workOrder })
  if (status === 'COMPLETED') {
    await eventBus.emit('workOrder.completed', { workOrder })
  }
  if (status === 'CANCELLED') {
    await eventBus.emit('workOrder.cancelled', { workOrder })
  }
  return workOrder
}
