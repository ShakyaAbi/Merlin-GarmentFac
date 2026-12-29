import { AppError } from '../../../src/core/errors'

// '@prisma/client' is required (not statically imported) because the generated
// Prisma client is not installed in this environment. Unit tests mock the whole
// '@prisma/client' module, which intercepts this require.
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

export { prisma }

export type CreateWorkOrderInput = {
  finishedGoodId: string
  quantityPlanned: number
  notes?: string | null
}

export type UpdateWorkOrderInput = {
  quantityPlanned?: number
  notes?: string | null
}

export type WorkOrderStatus = 'DRAFT' | 'MATERIAL_ISSUED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'

const statusTimestampField: Record<WorkOrderStatus, string | null> = {
  DRAFT: null,
  MATERIAL_ISSUED: 'issuedAt',
  IN_PROGRESS: 'startedAt',
  COMPLETED: 'completedAt',
  CANCELLED: 'cancelledAt',
}

export const createWorkOrder = async (data: CreateWorkOrderInput) => {
  const finishedGood = await prisma.finishedGoodProduct.findUnique({
    where: { id: data.finishedGoodId },
    select: { id: true, name: true },
  })
  if (!finishedGood) throw new AppError(404, 'NOT_FOUND', 'Finished good not found')
  return await prisma.workOrder.create({
    data: {
      finishedGoodId: data.finishedGoodId,
      finishedGoodName: finishedGood.name,
      quantityPlanned: Number(data.quantityPlanned),
      quantityProduced: 0,
      status: 'DRAFT',
      notes: data.notes ? data.notes.trim() || null : null,
    },
  })
}

export const getWorkOrder = async (id: string) => {
  const workOrder = await prisma.workOrder.findUnique({
    where: { id },
    include: {
      issues: { include: { rawMaterial: true } },
      completions: { include: { finishedGood: true } },
      operations: { orderBy: { createdAt: 'asc' } },
    },
  })
  if (!workOrder) throw new AppError(404, 'NOT_FOUND', 'Work order not found')
  return workOrder
}

export type WorkOrderListOptions = {
  skip?: number
  take?: number
  finishedGoodId?: string
  status?: WorkOrderStatus
}

export const listWorkOrders = async (opts: WorkOrderListOptions = {}) => {
  const where: Record<string, unknown> = {}
  if (opts.finishedGoodId) where.finishedGoodId = opts.finishedGoodId
  if (opts.status) where.status = opts.status
  return prisma.workOrder.findMany({
    where,
    skip: opts.skip ?? 0,
    take: opts.take ?? 20,
    orderBy: { createdAt: 'desc' },
    include: {
      issues: true,
      completions: true,
      operations: { orderBy: { createdAt: 'asc' } },
    },
  })
}

export const countWorkOrders = async (opts: {
  finishedGoodId?: string
  status?: WorkOrderStatus
} = {}) => {
  const where: Record<string, unknown> = {}
  if (opts.finishedGoodId) where.finishedGoodId = opts.finishedGoodId
  if (opts.status) where.status = opts.status
  return prisma.workOrder.count({ where })
}

export const updateWorkOrder = async (id: string, data: UpdateWorkOrderInput) => {
  const updateData: Record<string, unknown> = {}
  if (data.quantityPlanned !== undefined) updateData.quantityPlanned = Number(data.quantityPlanned)
  if (data.notes !== undefined) updateData.notes = data.notes ? data.notes.trim() || null : null
  try {
    return await prisma.workOrder.update({ where: { id }, data: updateData })
  } catch (error: any) {
    if (error?.code === 'P2025') throw new AppError(404, 'NOT_FOUND', 'Work order not found')
    throw error
  }
}

export const transitionWorkOrderStatus = async (id: string, status: WorkOrderStatus) => {
  const data: Record<string, unknown> = { status }
  const field = statusTimestampField[status]
  if (field) data[field] = new Date()
  try {
    return await prisma.workOrder.update({ where: { id }, data })
  } catch (error: any) {
    if (error?.code === 'P2025') throw new AppError(404, 'NOT_FOUND', 'Work order not found')
    throw error
  }
}
