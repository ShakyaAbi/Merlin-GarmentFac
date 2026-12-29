import { AppError } from '../../../src/core/errors'

// '@prisma/client' is required (not statically imported) because the generated
// Prisma client is not installed in this environment. Unit tests mock the whole
// '@prisma/client' module, which intercepts this require.
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

export { prisma }

export type CreateProductionCompletionInput = {
  workOrderId: string
  finishedGoodId: string
  quantity: number
  unit: string
  notes?: string | null
  completedBy?: number | null
}

export const createProductionCompletion = async (data: CreateProductionCompletionInput) => {
  return await prisma.productionCompletion.create({
    data: {
      workOrderId: data.workOrderId,
      finishedGoodId: data.finishedGoodId,
      quantity: Number(data.quantity),
      unit: data.unit,
      notes: data.notes ? data.notes.trim() || null : null,
      completedBy: data.completedBy ?? null,
    },
  })
}

export const getProductionCompletion = async (id: string) => {
  const completion = await prisma.productionCompletion.findUnique({
    where: { id },
    include: { finishedGood: true },
  })
  if (!completion) throw new AppError(404, 'NOT_FOUND', 'Production completion not found')
  return completion
}

export const listProductionCompletions = async (
  workOrderId: string,
  opts: { skip?: number; take?: number } = {}
) => {
  return prisma.productionCompletion.findMany({
    where: { workOrderId },
    skip: opts.skip ?? 0,
    take: opts.take ?? 20,
    orderBy: { completedAt: 'desc' },
    include: { finishedGood: true },
  })
}

export const countProductionCompletions = async (workOrderId: string) => {
  return prisma.productionCompletion.count({ where: { workOrderId } })
}

export const getTotalCompletedQuantity = async (workOrderId: string) => {
  const aggregate = await prisma.productionCompletion.aggregate({
    _sum: { quantity: true },
    where: { workOrderId },
  })
  return Number((aggregate._sum as { quantity?: number | null }).quantity || 0)
}
