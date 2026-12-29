import { AppError, ERROR_CODES } from '../../../src/core/errors'
import { eventBus } from '../../../src/core/events'
import {
  issueMaterialSchema,
  completeProductionSchema,
  type IssueMaterialInput,
  type CompleteProductionInput,
} from '../../../../../packages/shared/src/index'

import {
  getWorkOrder as getWorkOrderRepo,
  transitionWorkOrderStatus as transitionWorkOrderStatusRepo,
  type WorkOrderStatus,
} from '../repositories/workOrderRepository'
import {
  createProductionIssue as createProductionIssueRepo,
} from '../repositories/productionIssueRepository'
import {
  createProductionCompletion as createProductionCompletionRepo,
  getTotalCompletedQuantity as getTotalCompletedQuantityRepo,
} from '../repositories/productionCompletionRepository'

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

const issuableStatuses: WorkOrderStatus[] = ['DRAFT', 'MATERIAL_ISSUED', 'IN_PROGRESS']
const completableStatuses: WorkOrderStatus[] = ['MATERIAL_ISSUED', 'IN_PROGRESS']

async function computeStockBalance(rawMaterialId: string): Promise<number> {
  const aggregate = await prisma.stockLedger.aggregate({
    _sum: { change: true },
    where: { rawMaterialId },
  })
  return Number((aggregate as { _sum: { change?: number | null } })._sum.change || 0)
}

export const issueMaterialService = async (data: unknown, issuedBy?: number) => {
  const input = parseInput<IssueMaterialInput>(issueMaterialSchema, data)
  const workOrder = await getWorkOrderRepo(input.workOrderId)
  if (!issuableStatuses.includes(workOrder.status as WorkOrderStatus)) {
    throw new AppError(
      409,
      ERROR_CODES.INVALID_STATE_TRANSITION,
      `Cannot issue materials to work order in ${workOrder.status} status`,
      { workOrderId: input.workOrderId, status: workOrder.status }
    )
  }
  const currentStock = await computeStockBalance(input.rawMaterialId)
  if (currentStock < input.quantity) {
    throw new AppError(
      409,
      ERROR_CODES.INSUFFICIENT_STOCK,
      'Insufficient stock for material issue',
      { rawMaterialId: input.rawMaterialId, required: input.quantity, onHand: currentStock }
    )
  }
  const issue = await createProductionIssueRepo({
    ...input,
    issuedBy: issuedBy ?? null,
    bomConsumption: null,
  })
  const nextBalance = currentStock - input.quantity
  await prisma.stockLedger.create({
    data: {
      rawMaterialId: input.rawMaterialId,
      change: -input.quantity,
      unit: input.unit,
      transactionType: 'PRODUCTION_ISSUE',
      balanceAfter: nextBalance,
      reason: `Materials issued to work order ${input.workOrderId}`,
      referenceType: 'WORK_ORDER',
      referenceId: input.workOrderId,
      createdBy: issuedBy ?? null,
    },
  })
  if (workOrder.status === 'DRAFT') {
    await transitionWorkOrderStatusRepo(input.workOrderId, 'MATERIAL_ISSUED')
  }
  await eventBus.emit('material.issued', {
    workOrderId: input.workOrderId,
    rawMaterialId: input.rawMaterialId,
    quantity: input.quantity,
    issuedBy,
  })
  return issue
}

export const completeProductionService = async (data: unknown, completedBy?: number) => {
  const input = parseInput<CompleteProductionInput>(completeProductionSchema, data)
  const workOrder = await getWorkOrderRepo(input.workOrderId)
  if (!completableStatuses.includes(workOrder.status as WorkOrderStatus)) {
    throw new AppError(
      409,
      ERROR_CODES.INVALID_STATE_TRANSITION,
      `Cannot complete production for work order in ${workOrder.status} status`,
      { workOrderId: input.workOrderId, status: workOrder.status }
    )
  }
  const completion = await createProductionCompletionRepo({
    ...input,
    completedBy: completedBy ?? null,
  })
  const totalCompleted = await getTotalCompletedQuantityRepo(input.workOrderId)
  let nextStatus: WorkOrderStatus | null = null
  if (workOrder.status === 'MATERIAL_ISSUED') nextStatus = 'IN_PROGRESS'
  if (totalCompleted >= Number(workOrder.quantityPlanned)) nextStatus = 'COMPLETED'
  if (nextStatus) {
    await transitionWorkOrderStatusRepo(input.workOrderId, nextStatus)
  }
  await eventBus.emit('production.completed', {
    workOrderId: input.workOrderId,
    finishedGoodId: input.finishedGoodId,
    quantity: input.quantity,
    completedBy,
    totalCompleted,
  })
  return completion
}
