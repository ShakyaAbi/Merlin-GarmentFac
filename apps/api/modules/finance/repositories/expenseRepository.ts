import { AppError } from '../../../src/core/errors'

const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

export { prisma }

export type ExpenseCreateInput = {
  expenseDate?: Date | string | null
  category: string
  vendor?: string | null
  description: string
  amount?: number
  currency?: string
  status?: 'APPROVED' | 'PAID' | 'VOID'
  paymentDate?: Date | string | null
  notes?: string | null
  createdBy?: number
}

export type ExpenseUpdateInput = {
  category?: string
  vendor?: string | null
  description?: string
  amount?: number
  currency?: string
  status?: 'APPROVED' | 'PAID' | 'VOID'
  paymentDate?: Date | string | null
  notes?: string | null
}

const dec = (value: number | null | undefined): number => Number(value ?? 0)

const parseDate = (
  value: Date | string | null | undefined
): Date | null => {
  if (!value) return null
  const date = typeof value === 'string' ? new Date(value) : value
  return Number.isNaN(date.getTime()) ? null : date
}

export const createExpense = async (
  data: ExpenseCreateInput,
  userId?: number
) => {
  if (!data.category || !data.category.trim()) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Expense category is required')
  }
  if (!data.description || !data.description.trim()) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Expense description is required'
    )
  }

  const expenseDate = parseDate(data.expenseDate) || new Date()

  return prisma.expense.create({
    data: {
      expenseDate,
      category: data.category.trim(),
      vendor: data.vendor ?? null,
      description: data.description.trim(),
      amount: dec(data.amount),
      currency: data.currency || 'NPR',
      status: data.status || 'APPROVED',
      paymentDate: parseDate(data.paymentDate) || null,
      notes: data.notes ?? null,
      createdBy: userId ?? data.createdBy ?? null,
      updatedBy: userId ?? data.createdBy ?? null,
    },
  })
}

export const getExpense = async (id: string) => {
  const expense = await prisma.expense.findUnique({ where: { id } })
  if (!expense) throw new AppError(404, 'NOT_FOUND', 'Expense not found')
  return expense
}

export const listExpenses = async (
  opts: {
    skip?: number
    take?: number
    status?: string
    category?: string
    search?: string
  } = {}
) => {
  const where: Record<string, unknown> = {}
  if (opts.status) where.status = opts.status
  if (opts.category) {
    where.category = { contains: opts.category, mode: 'insensitive' }
  }
  if (opts.search) {
    const search = { contains: opts.search, mode: 'insensitive' }
    where.OR = [
      { expenseNumber: search },
      { category: search },
      { vendor: search },
      { description: search },
    ]
  }

  return prisma.expense.findMany({
    where,
    skip: opts.skip,
    take: opts.take,
    orderBy: { expenseDate: 'desc' },
  })
}

export const updateExpense = async (
  id: string,
  data: ExpenseUpdateInput,
  userId?: number
) => {
  const existing = await prisma.expense.findUnique({ where: { id } })
  if (!existing) throw new AppError(404, 'NOT_FOUND', 'Expense not found')

  const updateData: Record<string, unknown> = {}
  if (data.category !== undefined) updateData.category = data.category.trim()
  if (data.vendor !== undefined) updateData.vendor = data.vendor ?? null
  if (data.description !== undefined) {
    updateData.description = data.description.trim()
  }
  if (data.amount !== undefined) updateData.amount = dec(data.amount)
  if (data.currency !== undefined) updateData.currency = data.currency
  if (data.status !== undefined) updateData.status = data.status
  if (data.paymentDate !== undefined) {
    updateData.paymentDate = parseDate(data.paymentDate) || null
  }
  if (data.notes !== undefined) updateData.notes = data.notes ?? null
  if (userId !== undefined) updateData.updatedBy = userId

  try {
    return await prisma.expense.update({ where: { id }, data: updateData })
  } catch (error: any) {
    if (error?.code === 'P2025') {
      throw new AppError(404, 'NOT_FOUND', 'Expense not found')
    }
    throw error
  }
}

export const voidExpense = async (id: string, userId?: number) => {
  const existing = await prisma.expense.findUnique({ where: { id } })
  if (!existing) throw new AppError(404, 'NOT_FOUND', 'Expense not found')

  return prisma.expense.update({
    where: { id },
    data: {
      deletedAt: new Date(),
      status: 'VOID',
      updatedBy: userId ?? null,
    },
  })
}

export const countExpenses = async (
  opts: {
    status?: string
    category?: string
    search?: string
  } = {}
) => {
  const where: Record<string, unknown> = {}
  if (opts.status) where.status = opts.status
  if (opts.category) {
    where.category = { contains: opts.category, mode: 'insensitive' }
  }
  if (opts.search) {
    const search = { contains: opts.search, mode: 'insensitive' }
    where.OR = [
      { expenseNumber: search },
      { category: search },
      { vendor: search },
      { description: search },
    ]
  }

  return prisma.expense.count({ where })
}
