import { AppError, ERROR_CODES } from '../../../src/core/errors'
import { eventBus } from '../../../src/core/events'

import {
  createRawMaterial as createRawMaterialRepo,
  getRawMaterial,
  listRawMaterials,
  updateRawMaterial,
  softDeleteRawMaterial,
  countRawMaterials,
  type RawMaterialUpdateInput,
} from '../repositories/rawMaterialRepository'
import {
  createSupplier as createSupplierRepo,
  getSupplier as getSupplierRepo,
  listSuppliers as listSuppliersRepo,
  updateSupplier as updateSupplierRepo,
  softDeleteSupplier,
  countSuppliers,
  type SupplierUpdateInput,
} from '../repositories/supplierRepository'
import { createPurchase as createPurchaseRepo, type PurchaseCreateInput } from '../repositories/purchaseRepository'
import {
  applyStockChange,
  computeStockBalance,
} from '../repositories/stockLedgerRepository'

import {
  createRawMaterialSchema,
  updateRawMaterialSchema,
  adjustStockSchema,
  createSupplierSchema,
  createPurchaseSchema,
  paginationParamsSchema,
  type CreateRawMaterialInput,
  type CreateSupplierInput,
  type CreatePurchaseInput,
  type AdjustStockInput,
} from '/opt/data/home/Merlin-GarmentFac/packages/shared/src/index'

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

/* ========================================================================
   Raw material CRUD
   ======================================================================== */

export const createMaterial = async (input: CreateRawMaterialInput) => {
  const data = parseInput<CreateRawMaterialInput>(createRawMaterialSchema, input)
  const material = await createRawMaterialRepo(data)
  await eventBus.emit('inventory.material.created', { material })
  return material
}

export const getMaterial = async (id: string) => getRawMaterial(id)

export const listMaterials = async (opts: {
  page?: number
  pageSize?: number
  search?: string
  categoryId?: string
  active?: boolean
  deleted?: boolean
} = {}) => {
  const params = parseInput<{ page: number; pageSize: number }>(paginationParamsSchema, opts)
  const { page, pageSize } = params
  const { search, categoryId, active, deleted } = opts
  const skip = (page - 1) * pageSize
  const [data, total] = await Promise.all([
    listRawMaterials({ skip, take: pageSize, search, categoryId, active, deleted }),
    countRawMaterials({ search, categoryId, deleted }),
  ])
  return {
    data,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  }
}

export const updateMaterial = async (id: string, input: unknown) => {
  const data = parseInput<RawMaterialUpdateInput>(updateRawMaterialSchema, input)
  const material = await updateRawMaterial(id, data)
  await eventBus.emit('inventory.material.updated', { material })
  return material
}

export const deleteMaterial = async (id: string) => {
  const material = await softDeleteRawMaterial(id)
  await eventBus.emit('inventory.material.deleted', { id })
  return material
}

/* ========================================================================
   Stock adjustments
   ======================================================================== */

export const adjustStock = async (rawMaterialId: string, input: unknown, createdBy?: number) => {
  const data = parseInput<AdjustStockInput>(adjustStockSchema, input)
  const result = await prisma.$transaction(async (tx: any) => {
    const material = await tx.rawMaterial.findUnique({ where: { id: rawMaterialId } })
    if (!material) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Raw material not found')
    }
    const entry = await applyStockChange(tx, {
      rawMaterialId,
      change: data.change,
      unit: data.unit,
      transactionType: data.transactionType,
      unitCost: data.unitCost ?? null,
      referenceId: data.referenceId ?? null,
      reason: data.reason,
      createdBy: createdBy ?? null,
    })
    return { material, entry, balanceAfter: entry.balanceAfter }
  })
  await eventBus.emit('inventory.stock.adjusted', {
    rawMaterialId,
    change: data.change,
    unit: data.unit,
    transactionType: data.transactionType,
    balanceAfter: result.balanceAfter,
  })
  return result
}

/* ========================================================================
   Supplier CRUD
   ======================================================================== */

export const createSupplier = async (input: CreateSupplierInput, createdBy?: number) => {
  const data = parseInput<CreateSupplierInput>(createSupplierSchema, input)
  const supplier = await createSupplierRepo({ ...data, createdBy: createdBy ?? undefined })
  await eventBus.emit('inventory.supplier.created', { supplier })
  return supplier
}

export const getSupplier = async (id: string) => getSupplierRepo(id)

export const listSuppliers = async (opts: {
  page?: number
  pageSize?: number
  search?: string
  status?: 'ACTIVE' | 'INACTIVE'
} = {}) => {
  const params = parseInput<{ page: number; pageSize: number }>(paginationParamsSchema, opts)
  const { page, pageSize } = params
  const { search, status } = opts
  const skip = (page - 1) * pageSize
  const [data, total] = await Promise.all([
    listSuppliersRepo({ skip, take: pageSize, search, status: status as 'ACTIVE' | 'INACTIVE' | undefined }),
    countSuppliers({ search, status: status as 'ACTIVE' | 'INACTIVE' | undefined }),
  ])
  return {
    data,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  }
}

export const updateSupplier = async (id: string, input: unknown) => {
  const data = parseInput<SupplierUpdateInput>(createSupplierSchema.partial(), input)
  const supplier = await updateSupplierRepo(id, data)
  await eventBus.emit('inventory.supplier.updated', { supplier })
  return supplier
}

export const deleteSupplier = async (id: string) => {
  const supplier = await softDeleteSupplier(id)
  await eventBus.emit('inventory.supplier.deleted', { id })
  return supplier
}

/* ========================================================================
   Purchases
   ======================================================================== */

export const createPurchase = async (input: CreatePurchaseInput, userId?: number) => {
  const data = parseInput<CreatePurchaseInput>(createPurchaseSchema, input)
  const result = await createPurchaseRepo(data, userId)
  await eventBus.emit('inventory.purchase.created', {
    purchase: result.purchase,
    items: result.items,
    total: result.total,
  })
  return result
}

/* ========================================================================
   Low-stock alerts
   ======================================================================== */

export const generateLowStockAlerts = async () => {
  const materials = await prisma.rawMaterial.findMany({
    where: { active: true, deletedAt: null, reorderLevel: { not: null } },
    orderBy: { name: 'asc' },
  })

  const created: Array<{
    alert: unknown
    rawMaterialId: string
    currentStock: number
    reorderLevel: number
  }> = []

  for (const material of materials) {
    const reorderLevel = Number(material.reorderLevel)
    const currentStock = await computeStockBalance(material.id)
    if (currentStock > reorderLevel) continue

    const existing = await prisma.lowStockAlert.findFirst({
      where: { rawMaterialId: material.id, acknowledged: false },
    })
    if (existing) continue

    const alert = await prisma.lowStockAlert.create({ data: { rawMaterialId: material.id } })
    created.push({ alert, rawMaterialId: material.id, currentStock, reorderLevel })
    await eventBus.emit('inventory.low.stock.alert', {
      alert,
      rawMaterialId: material.id,
      material,
      currentStock,
      reorderLevel,
    })
  }

  return created
}
