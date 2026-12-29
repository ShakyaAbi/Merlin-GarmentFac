import { AppError } from '../../../src/core/errors'

// '@prisma/client' is required (not statically imported) because the generated
// Prisma client is not installed in this environment. Unit tests mock the whole
// '@prisma/client' module, which intercepts this require.
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

export { prisma }

export type CreateWorkOrderOperationInput = {
  workOrderId: string
  operationType: string
  plannedHours: number
  actualHours?: number | null
  operatorName?: string | null
  status?: string
  startedAt?: Date | null
  completedAt?: Date | null
  notes?: string | null
}

export type UpdateWorkOrderOperationInput = Partial<
  Omit<CreateWorkOrderOperationInput, 'workOrderId'>
>

export const createWorkOrderOperation = async (data: CreateWorkOrderOperationInput) => {
  return await prisma.workOrderOperation.create({
    data: {
      workOrderId: data.workOrderId,
      operationType: data.operationType,
      plannedHours: Number(data.plannedHours),
      actualHours: data.actualHours ?? null,
      operatorName: data.operatorName ?? null,
      status: data.status ?? 'PENDING',
      startedAt: data.startedAt ?? null,
      completedAt: data.completedAt ?? null,
      notes: data.notes ?? null,
    },
  })
}

export const getWorkOrderOperation = async (id: string) => {
  const operation = await prisma.workOrderOperation.findUnique({ where: { id } })
  if (!operation) throw new AppError(404, 'NOT_FOUND', 'Work order operation not found')
  return operation
}

export const listWorkOrderOperations = async (
  workOrderId: string,
  opts: { skip?: number; take?: number } = {}
) => {
  return prisma.workOrderOperation.findMany({
    where: { workOrderId },
    skip: opts.skip ?? 0,
    take: opts.take ?? 20,
    orderBy: { createdAt: 'asc' },
  })
}

export const updateWorkOrderOperation = async (id: string, data: UpdateWorkOrderOperationInput) => {
  const updateData: Record<string, unknown> = {}
  if (data.operationType !== undefined) updateData.operationType = data.operationType
  if (data.plannedHours !== undefined) updateData.plannedHours = Number(data.plannedHours)
  if (data.actualHours !== undefined) updateData.actualHours = data.actualHours ?? null
  if (data.operatorName !== undefined) updateData.operatorName = data.operatorName ?? null
  if (data.status !== undefined) updateData.status = data.status
  if (data.startedAt !== undefined) updateData.startedAt = data.startedAt ?? null
  if (data.completedAt !== undefined) updateData.completedAt = data.completedAt ?? null
  else if (data.status === 'COMPLETED') updateData.completedAt = new Date()
  if (data.notes !== undefined) updateData.notes = data.notes ?? null
  try {
    return await prisma.workOrderOperation.update({ where: { id }, data: updateData })
  } catch (error: any) {
    if (error?.code === 'P2025') throw new AppError(404, 'NOT_FOUND', 'Work order operation not found')
    throw error
  }
}
