import { AppError } from '../../../src/core/errors'

// '@prisma/client' is required (not statically imported) because the generated
// Prisma client is not installed in this environment. Unit tests mock the whole
// '@prisma/client' module, which intercepts this require.
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

export { prisma }

export type RawMaterialCreateInput = {
  name: string
  sku: string
  description?: string | null
  defaultUnit: string
  categoryId?: string | null
  reorderLevel?: number | null
  costPrice?: number | null
  averageUnitCost?: number | null
  unitConversions?: Record<string, unknown> | null
  notes?: string | null
  active?: boolean
}

export type RawMaterialUpdateInput = Partial<RawMaterialCreateInput>

function normalizeRawMaterialData(data: RawMaterialCreateInput) {
  return {
    name: data.name.trim(),
    sku: data.sku,
    description: data.description ? data.description.trim() || undefined : undefined,
    defaultUnit: data.defaultUnit,
    categoryId: data.categoryId ?? null,
    reorderLevel: data.reorderLevel ?? null,
    costPrice: data.costPrice ?? null,
    averageUnitCost: data.averageUnitCost ?? null,
    unitConversions: data.unitConversions ?? null,
    notes: data.notes ? data.notes.trim() || undefined : undefined,
    active: data.active ?? true,
  }
}

export const createRawMaterial = async (data: RawMaterialCreateInput) => {
  try {
    return await prisma.rawMaterial.create({ data: normalizeRawMaterialData(data) })
  } catch (error: any) {
    if (error?.code === 'P2002') {
      throw new AppError(409, 'DUPLICATE_ENTRY', 'A raw material with this SKU already exists', { field: 'sku' })
    }
    throw error
  }
}

export const getRawMaterial = async (id: string) => {
  const material = await prisma.rawMaterial.findUnique({ where: { id }, include: { category: true } })
  if (!material) throw new AppError(404, 'NOT_FOUND', 'Raw material not found')
  return material
}

export const listRawMaterials = async (opts: {
  skip?: number
  take?: number
  search?: string
  categoryId?: string
  active?: boolean
  deleted?: boolean
} = {}) => {
  const where: Record<string, unknown> = { deletedAt: opts.deleted ? { not: null } : null }
  if (opts.search) {
    where.OR = [
      { name: { contains: opts.search, mode: 'insensitive' } },
      { sku: { contains: opts.search, mode: 'insensitive' } },
    ]
  }
  if (opts.categoryId) where.categoryId = opts.categoryId
  if (opts.active !== undefined) where.active = opts.active
  return prisma.rawMaterial.findMany({
    where,
    skip: opts.skip ?? 0,
    take: opts.take ?? 20,
    orderBy: { name: 'asc' },
    include: { category: true },
  })
}

export const updateRawMaterial = async (id: string, data: RawMaterialUpdateInput) => {
  const updateData: Record<string, unknown> = {}
  if (data.name !== undefined) updateData.name = data.name.trim()
  if (data.sku !== undefined) updateData.sku = data.sku
  if (data.description !== undefined)
    updateData.description = data.description ? data.description.trim() || undefined : undefined
  if (data.defaultUnit !== undefined) updateData.defaultUnit = data.defaultUnit
  if (data.categoryId !== undefined) updateData.categoryId = data.categoryId ?? null
  if (data.reorderLevel !== undefined) updateData.reorderLevel = data.reorderLevel ?? null
  if (data.costPrice !== undefined) updateData.costPrice = data.costPrice ?? null
  if (data.averageUnitCost !== undefined) updateData.averageUnitCost = data.averageUnitCost ?? null
  if (data.unitConversions !== undefined) updateData.unitConversions = data.unitConversions ?? null
  if (data.notes !== undefined)
    updateData.notes = data.notes ? data.notes.trim() || undefined : undefined
  if (data.active !== undefined) updateData.active = data.active

  try {
    return await prisma.rawMaterial.update({ where: { id }, data: updateData })
  } catch (error: any) {
    if (error?.code === 'P2025') throw new AppError(404, 'NOT_FOUND', 'Raw material not found')
    if (error?.code === 'P2002') {
      throw new AppError(409, 'DUPLICATE_ENTRY', 'A raw material with this SKU already exists', { field: 'sku' })
    }
    throw error
  }
}

export const softDeleteRawMaterial = async (id: string) => {
  try {
    return await prisma.rawMaterial.update({ where: { id }, data: { deletedAt: new Date(), active: false } })
  } catch (error: any) {
    if (error?.code === 'P2025') throw new AppError(404, 'NOT_FOUND', 'Raw material not found')
    throw error
  }
}

export const countRawMaterials = async (opts: {
  search?: string
  categoryId?: string
  deleted?: boolean
} = {}) => {
  const where: Record<string, unknown> = { deletedAt: opts.deleted ? { not: null } : null }
  if (opts.search) {
    where.OR = [
      { name: { contains: opts.search, mode: 'insensitive' } },
      { sku: { contains: opts.search, mode: 'insensitive' } },
    ]
  }
  if (opts.categoryId) where.categoryId = opts.categoryId
  return prisma.rawMaterial.count({ where })
}

export const getCurrentStock = async (rawMaterialId: string) => {
  const aggregate = await prisma.stockLedger.aggregate({
    _sum: { change: true },
    where: { rawMaterialId },
  })
  return Number((aggregate._sum as { change?: number | null }).change || 0)
}
