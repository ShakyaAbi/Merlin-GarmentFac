import { AppError } from '../../../src/core/errors'

// '@prisma/client' is required (not statically imported) because the generated
// Prisma client is not installed in this environment. Unit tests mock the whole
// '@prisma/client' module, which intercepts this require.
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

export { prisma }

export type CreateProductionIssueInput = {
  workOrderId: string
  rawMaterialId: string
  quantity: number
  unit: string
  bomConsumption?: number | null
  notes?: string | null
  issuedBy?: number | null
}

export const createProductionIssue = async (data: CreateProductionIssueInput) => {
  return await prisma.productionIssue.create({
    data: {
      workOrderId: data.workOrderId,
      rawMaterialId: data.rawMaterialId,
      quantity: Number(data.quantity),
      unit: data.unit,
      bomConsumption: data.bomConsumption ?? null,
      notes: data.notes ? data.notes.trim() || null : null,
      issuedBy: data.issuedBy ?? null,
    },
  })
}

export const getProductionIssue = async (id: string) => {
  const issue = await prisma.productionIssue.findUnique({
    where: { id },
    include: { rawMaterial: true },
  })
  if (!issue) throw new AppError(404, 'NOT_FOUND', 'Production issue not found')
  return issue
}

export const listProductionIssues = async (
  workOrderId: string,
  opts: { skip?: number; take?: number } = {}
) => {
  return prisma.productionIssue.findMany({
    where: { workOrderId },
    skip: opts.skip ?? 0,
    take: opts.take ?? 20,
    orderBy: { issuedAt: 'desc' },
    include: { rawMaterial: true },
  })
}

export const countProductionIssues = async (workOrderId: string) => {
  return prisma.productionIssue.count({ where: { workOrderId } })
}

export const getTotalIssuedQuantity = async (workOrderId: string, rawMaterialId?: string) => {
  const aggregate = await prisma.productionIssue.aggregate({
    _sum: { quantity: true },
    where: { workOrderId, ...(rawMaterialId ? { rawMaterialId } : {}) },
  })
  return Number((aggregate._sum as { quantity?: number | null }).quantity || 0)
}
