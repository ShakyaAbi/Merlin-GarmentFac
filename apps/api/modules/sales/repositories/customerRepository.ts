import { AppError } from '../../../src/core/errors'

const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

export { prisma }

export type CustomerCreateInput = {
  customerName: string
  customerNumber?: string | null
  phone?: string | null
  email?: string | null
  address?: string | null
  panVatNumber?: string | null
  customerType?: string | null
  notes?: string | null
  openingBalance?: number
  createdBy?: number
}

export type CustomerUpdateInput = Partial<
  Omit<CustomerCreateInput, 'customerName'> & { customerName?: string }
>

const dec = (value: number | null | undefined): number => Number(value ?? 0)

async function appendCustomerLedgerEntry(tx: any, input: {
  customerId: string
  entryType: 'OPENING_BALANCE' | 'SALES_INVOICE' | 'PAYMENT_RECEIVED'
  entryDate?: Date
  referenceType?: string | null
  referenceId?: string | null
  documentNumber?: string | null
  description?: string | null
  debit?: number
  credit?: number
  createdBy?: number | null
}) {
  const previous = await tx.customerLedgerEntry.findFirst({
    where: { customerId: input.customerId },
    orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }],
  })
  const base = previous ? dec(previous.runningBalance) : 0
  const runningBalance = base + dec(input.debit) - dec(input.credit)
  return tx.customerLedgerEntry.create({
    data: {
      customerId: input.customerId,
      entryType: input.entryType,
      entryDate: input.entryDate || new Date(),
      referenceType: input.referenceType ?? null,
      referenceId: input.referenceId ?? null,
      documentNumber: input.documentNumber ?? null,
      description: input.description ?? null,
      debit: dec(input.debit),
      credit: dec(input.credit),
      runningBalance,
      createdBy: input.createdBy ?? null,
    },
  })
}

export const createCustomer = async (data: CustomerCreateInput) => {
  const openingBalance = dec(data.openingBalance)
  const created = await prisma.customer.create({
    data: {
      customerName: data.customerName.trim(),
      customerNumber: data.customerNumber ?? null,
      phone: data.phone ?? null,
      email: data.email ?? null,
      address: data.address ?? null,
      panVatNumber: data.panVatNumber ?? null,
      customerType: data.customerType ?? null,
      notes: data.notes ?? null,
      openingBalance,
      createdBy: data.createdBy ?? null,
      updatedBy: data.createdBy ?? null,
    },
  })

  // Double-entry ledger: opening balance is a debit to the customer receivable.
  if (openingBalance > 0) {
    await appendCustomerLedgerEntry(prisma, {
      customerId: created.id,
      entryType: 'OPENING_BALANCE',
      entryDate: new Date(),
      description: 'Opening balance',
      debit: openingBalance,
      credit: 0,
      createdBy: data.createdBy ?? null,
    })
  }

  return created
}

export const getCustomer = async (id: string) => {
  const customer = await prisma.customer.findUnique({
    where: { id },
    include: { salesInvoices: true, salesOrders: true, ledgerEntries: true },
  })
  if (!customer) throw new AppError(404, 'NOT_FOUND', 'Customer not found')
  return customer
}

export const listCustomers = async (opts: {
  skip?: number
  take?: number
  search?: string
} = {}) => {
  const where: Record<string, unknown> = {}
  if (opts.search) {
    where.customerName = { contains: opts.search, mode: 'insensitive' }
  }
  return prisma.customer.findMany({
    where,
    skip: opts.skip,
    take: opts.take,
    orderBy: { customerName: 'asc' },
  })
}

export const countCustomers = async (opts: { search?: string } = {}) => {
  const where: Record<string, unknown> = {}
  if (opts.search) {
    where.customerName = { contains: opts.search, mode: 'insensitive' }
  }
  return prisma.customer.count({ where })
}

export const updateCustomer = async (id: string, data: CustomerUpdateInput) => {
  const updateData: Record<string, unknown> = {}
  if (data.customerName !== undefined) updateData.customerName = data.customerName.trim()
  if (data.customerNumber !== undefined) updateData.customerNumber = data.customerNumber ?? null
  if (data.phone !== undefined) updateData.phone = data.phone ?? null
  if (data.email !== undefined) updateData.email = data.email ?? null
  if (data.address !== undefined) updateData.address = data.address ?? null
  if (data.panVatNumber !== undefined) updateData.panVatNumber = data.panVatNumber ?? null
  if (data.customerType !== undefined) updateData.customerType = data.customerType ?? null
  if (data.notes !== undefined) updateData.notes = data.notes ?? null
  if (data.openingBalance !== undefined) updateData.openingBalance = dec(data.openingBalance)

  try {
    return await prisma.customer.update({ where: { id }, data: updateData })
  } catch (error: any) {
    if (error?.code === 'P2025') throw new AppError(404, 'NOT_FOUND', 'Customer not found')
    throw error
  }
}

export const softDeleteCustomer = async (id: string) => {
  try {
    return await prisma.customer.update({
      where: { id },
      data: { deletedAt: new Date() },
    })
  } catch (error: any) {
    if (error?.code === 'P2025') throw new AppError(404, 'NOT_FOUND', 'Customer not found')
    throw error
  }
}
