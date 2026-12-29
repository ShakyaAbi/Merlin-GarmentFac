import { AppError } from '../../../src/core/errors'

const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

export { prisma }

export type OrganizationBankAccountCreateInput = {
  bankName: string
  accountName: string
  accountNumber: string
  branchName?: string | null
  branchCode?: string | null
  accountType?: string
  currency?: string
  active?: boolean
}

export type OrganizationBankAccountUpdateInput = {
  bankName?: string
  accountName?: string
  accountNumber?: string
  branchName?: string | null
  branchCode?: string | null
  accountType?: string
  currency?: string
  active?: boolean
}

const accountFields = (data: OrganizationBankAccountCreateInput) => ({
  bankName: data.bankName,
  accountName: data.accountName,
  accountNumber: data.accountNumber,
  branchName: data.branchName,
  branchCode: data.branchCode,
  accountType: data.accountType || 'CURRENT',
  currency: data.currency || 'NPR',
  active: data.active ?? true,
})

export const createOrganizationBankAccount = (
  organizationId: number,
  data: OrganizationBankAccountCreateInput
) =>
  prisma.organizationBankAccount.create({
    data: {
      ...accountFields(data),
      organizationId,
    },
  })

export const getOrganizationBankAccount = (
  id: string,
  organizationId: number
) =>
  prisma.organizationBankAccount.findFirst({
    where: { id, organizationId, active: true },
  })

export const listActiveOrganizationBankAccounts = (organizationId: number) =>
  prisma.organizationBankAccount.findMany({
    where: { organizationId, active: true },
    orderBy: [
      { bankName: 'asc' },
      { branchName: 'asc' },
      { accountName: 'asc' },
    ],
  })

export const listOrganizationBankAccounts = (organizationId: number) =>
  prisma.organizationBankAccount.findMany({
    where: { organizationId },
    orderBy: [
      { bankName: 'asc' },
      { branchName: 'asc' },
      { accountName: 'asc' },
    ],
  })

export const updateOrganizationBankAccount = async (
  id: string,
  organizationId: number,
  data: OrganizationBankAccountUpdateInput
) => {
  const existing = await prisma.organizationBankAccount.findFirst({
    where: { id, organizationId, active: true },
  })
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Bank account not found')
  }

  const updateData: Record<string, unknown> = {}
  if (data.bankName !== undefined) updateData.bankName = data.bankName
  if (data.accountName !== undefined) updateData.accountName = data.accountName
  if (data.accountNumber !== undefined) {
    updateData.accountNumber = data.accountNumber
  }
  if (data.branchName !== undefined) {
    updateData.branchName = data.branchName ?? null
  }
  if (data.branchCode !== undefined) {
    updateData.branchCode = data.branchCode ?? null
  }
  if (data.accountType !== undefined) {
    updateData.accountType = data.accountType
  }
  if (data.currency !== undefined) updateData.currency = data.currency
  if (data.active !== undefined) updateData.active = data.active

  return prisma.organizationBankAccount.update({
    where: { id, organizationId },
    data: updateData,
  })
}

export const deactivateOrganizationBankAccount = (
  id: string,
  organizationId: number
) =>
  prisma.organizationBankAccount.update({
    where: { id, organizationId },
    data: { active: false },
  })
