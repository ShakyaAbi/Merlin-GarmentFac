import { AppError, ERROR_CODES } from '../../../src/core/errors'
import { eventBus } from '../../../src/core/events'
import { createBomSchema, type CreateBomInput } from '../../../../../packages/shared/src/index'

import { type UpdateBomInput } from '../repositories/bomRepository'
import {
  createBom as createBomRepo,
  getBom as getBomRepo,
  listBoms as listBomsRepo,
  countBoms as countBomsRepo,
  updateBom as updateBomRepo,
} from '../repositories/bomRepository'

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

export const createBomService = async (data: unknown, createdBy?: number) => {
  const input = parseInput<CreateBomInput>(createBomSchema, data)
  const bom = await createBomRepo(input)
  await eventBus.emit('bom.created', { bom, createdBy })
  return bom
}

export const getBomService = async (id: string) => {
  return getBomRepo(id)
}

export type BomListResult = {
  data: unknown[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export const listBomsService = async (opts: {
  page?: number
  pageSize?: number
  search?: string
  finishedGoodId?: string
  status?: 'DRAFT' | 'ACTIVE' | 'ARCHIVED'
} = {}): Promise<BomListResult> => {
  const page = opts.page ?? 1
  const pageSize = opts.pageSize ?? 50
  const skip = (page - 1) * pageSize
  const [data, total] = await Promise.all([
    listBomsRepo({
      skip,
      take: pageSize,
      search: opts.search,
      finishedGoodId: opts.finishedGoodId,
      status: opts.status,
    }),
    countBomsRepo({
      search: opts.search,
      finishedGoodId: opts.finishedGoodId,
      status: opts.status,
    }),
  ])
  return { data, total, page, pageSize, totalPages: Math.ceil(total / pageSize) }
}

export const updateBomService = async (id: string, data: unknown) => {
  const input = parseInput<UpdateBomInput>(createBomSchema.partial(), data)
  const bom = await updateBomRepo(id, input)
  await eventBus.emit('bom.updated', { id, bom })
  return bom
}
