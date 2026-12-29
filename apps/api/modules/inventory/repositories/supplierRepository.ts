import { AppError } from '../../../src/core/errors'

const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

export { prisma }

export type SupplierCreateInput = {
  name: string
  supplierNumber?: string | null
  contactName?: string | null
  phone?: string | null
  email?: string | null
  address?: string | null
  panVatNumber?: string | null
  status?: 'ACTIVE' | 'INACTIVE'
  notes?: string | null
  externalRef?: string | null
  openingBalance?: number
  createdBy?: number
}

export type SupplierUpdateInput = Partial<SupplierCreateInput>

export const createSupplier = async (data: SupplierCreateInput) => {
  try {
    return await prisma.supplier.create({
      data: {
        name: data.name.trim(),
        supplierNumber: data.supplierNumber ?? null,
        contactName: data.contactName ? data.contactName.trim() || undefined : undefined,
        phone: data.phone ?? null,
        email: data.email ?? null,
        address: data.address ?? null,
        panVatNumber: data.panVatNumber ?? null,
        status: data.status ?? 'ACTIVE',
        notes: data.notes ? data.notes.trim() || undefined : undefined,
        externalRef: data.externalRef ?? null,
        openingBalance: data.openingBalance ?? 0,
        createdBy: data.createdBy ?? null,
      },
    })
  } catch (error: any) {
    if (error?.code === 'P2002') {
      throw new AppError(
        409,
        'DUPLICATE_ENTRY',
        'A supplier with this supplier number already exists',
        { field: 'supplierNumber' }
      )
    }
    throw error
  }
}

export const getSupplier = async (id: string) => {
  const supplier = await prisma.supplier.findUnique({
    where: { id },
    include: {
      purchases: { orderBy: { invoiceDate: 'desc' } },
      supplierPayments: { orderBy: { paymentDate: 'desc' } },
    },
  })
  if (!supplier) throw new AppError(404, 'NOT_FOUND', 'Supplier not found')
  return supplier
}

export const listSuppliers = async (opts: {
  skip?: number
  take?: number
  search?: string
  status?: 'ACTIVE' | 'INACTIVE'
} = {}) => {
  const where: Record<string, unknown> = {}
  if (opts.search) where.name = { contains: opts.search, mode: 'insensitive' }
  if (opts.status) where.status = opts.status
  return prisma.supplier.findMany({
    where,
    skip: opts.skip,
    take: opts.take,
    orderBy: { name: 'asc' },
  })
}

export const updateSupplier = async (id: string, data: SupplierUpdateInput) => {
  const updateData: Record<string, unknown> = {}
  if (data.name !== undefined) updateData.name = data.name.trim()
  if (data.supplierNumber !== undefined) updateData.supplierNumber = data.supplierNumber ?? null
  if (data.contactName !== undefined)
    updateData.contactName = data.contactName ? data.contactName.trim() || undefined : undefined
  if (data.phone !== undefined) updateData.phone = data.phone
  if (data.email !== undefined) updateData.email = data.email
  if (data.address !== undefined) updateData.address = data.address
  if (data.panVatNumber !== undefined) updateData.panVatNumber = data.panVatNumber
  if (data.status !== undefined) updateData.status = data.status
  if (data.notes !== undefined)
    updateData.notes = data.notes ? data.notes.trim() || undefined : undefined
  if (data.externalRef !== undefined) updateData.externalRef = data.externalRef ?? null
  if (data.openingBalance !== undefined) updateData.openingBalance = data.openingBalance
  if (data.createdBy !== undefined) updateData.createdBy = data.createdBy ?? null

  try {
    return await prisma.supplier.update({ where: { id }, data: updateData })
  } catch (error: any) {
    if (error?.code === 'P2025') throw new AppError(404, 'NOT_FOUND', 'Supplier not found')
    throw error
  }
}

export const softDeleteSupplier = async (id: string) => {
  try {
    return await prisma.supplier.update({ where: { id }, data: { deletedAt: new Date() } })
  } catch (error: any) {
    if (error?.code === 'P2025') throw new AppError(404, 'NOT_FOUND', 'Supplier not found')
    throw error
  }
}

export const countSuppliers = async (opts: { search?: string; status?: 'ACTIVE' | 'INACTIVE' } = {}) => {
  const where: Record<string, unknown> = {}
  if (opts.search) where.name = { contains: opts.search, mode: 'insensitive' }
  if (opts.status) where.status = opts.status
  return prisma.supplier.count({ where })
}
