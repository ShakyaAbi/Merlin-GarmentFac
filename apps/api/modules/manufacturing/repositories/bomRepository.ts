import { AppError } from '../../../src/core/errors'

// '@prisma/client' is required (not statically imported) because the generated
// Prisma client is not installed in this environment. Unit tests mock the whole
// '@prisma/client' module, which intercepts this require.
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

export { prisma }

export type BomLineInput = {
  rawMaterialId: string
  consumption: number
  unit: string
  scrapRate?: number
  notes?: string | null
}

export type CreateBomInput = {
  finishedGoodId: string
  version?: string
  yieldPercent?: number
  scrapPercent?: number
  notes?: string | null
  lines: BomLineInput[]
}

export type UpdateBomInput = {
  version?: string
  yieldPercent?: number
  scrapPercent?: number
  notes?: string | null
}

function normalizeBomLines(lines: BomLineInput[]) {
  return lines.map((line) => ({
    rawMaterialId: line.rawMaterialId,
    consumption: Number(line.consumption),
    unit: line.unit,
    scrapRate: line.scrapRate ?? 0,
    notes: line.notes ?? null,
  }))
}

export const createBom = async (data: CreateBomInput) => {
  try {
    return await prisma.billOfMaterials.create({
      data: {
        finishedGoodId: data.finishedGoodId,
        version: data.version ?? '1.0',
        yieldPercent: Number(data.yieldPercent ?? 100),
        scrapPercent: Number(data.scrapPercent ?? 0),
        notes: data.notes ? data.notes.trim() || null : null,
        lines: { create: normalizeBomLines(data.lines) },
      },
      include: { lines: { include: { rawMaterial: true } } },
    })
  } catch (error: any) {
    if (error?.code === 'P2002') {
      throw new AppError(409, 'DUPLICATE_ENTRY', 'A BOM with this version already exists for this finished good', {
        field: 'version',
      })
    }
    throw error
  }
}

export const getBom = async (id: string) => {
  const bom = await prisma.billOfMaterials.findUnique({
    where: { id },
    include: {
      lines: {
        include: { rawMaterial: true },
        orderBy: { id: 'asc' },
      },
    },
  })
  if (!bom) throw new AppError(404, 'NOT_FOUND', 'BOM not found')
  return bom
}

export type BomListOptions = {
  skip?: number
  take?: number
  search?: string
  finishedGoodId?: string
  status?: 'DRAFT' | 'ACTIVE' | 'ARCHIVED'
}

export const listBoms = async (opts: BomListOptions = {}) => {
  const where: Record<string, unknown> = {}
  if (opts.search) {
    where.OR = [{ finishedGood: { name: { contains: opts.search, mode: 'insensitive' } } }]
  }
  if (opts.finishedGoodId) where.finishedGoodId = opts.finishedGoodId
  if (opts.status) where.status = opts.status
  return prisma.billOfMaterials.findMany({
    where,
    skip: opts.skip ?? 0,
    take: opts.take ?? 20,
    orderBy: { createdAt: 'desc' },
    include: { lines: { include: { rawMaterial: true } } },
  })
}

export const countBoms = async (opts: {
  search?: string
  finishedGoodId?: string
  status?: string
} = {}) => {
  const where: Record<string, unknown> = {}
  if (opts.search) {
    where.OR = [{ finishedGood: { name: { contains: opts.search, mode: 'insensitive' } } }]
  }
  if (opts.finishedGoodId) where.finishedGoodId = opts.finishedGoodId
  if (opts.status) where.status = opts.status
  return prisma.billOfMaterials.count({ where })
}

export const updateBom = async (id: string, data: UpdateBomInput) => {
  const updateData: Record<string, unknown> = {}
  if (data.version !== undefined) updateData.version = data.version
  if (data.yieldPercent !== undefined) updateData.yieldPercent = Number(data.yieldPercent)
  if (data.scrapPercent !== undefined) updateData.scrapPercent = Number(data.scrapPercent)
  if (data.notes !== undefined) updateData.notes = data.notes ? data.notes.trim() || null : null
  try {
    return await prisma.billOfMaterials.update({ where: { id }, data: updateData })
  } catch (error: any) {
    if (error?.code === 'P2025') throw new AppError(404, 'NOT_FOUND', 'BOM not found')
    if (error?.code === 'P2002') {
      throw new AppError(409, 'DUPLICATE_ENTRY', 'A BOM with this version already exists for this finished good', {
        field: 'version',
      })
    }
    throw error
  }
}
