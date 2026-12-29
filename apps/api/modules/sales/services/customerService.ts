import { AppError, ERROR_CODES } from '../../../src/core/errors'
import { eventBus } from '../../../src/core/events'
import {
  createCustomer as createCustomerRepo,
  getCustomer as getCustomerRepo,
  listCustomers as listCustomersRepo,
  countCustomers as countCustomersRepo,
  updateCustomer as updateCustomerRepo,
  softDeleteCustomer as softDeleteCustomerRepo,
} from '../repositories/customerRepository'
import {
  createCustomerSchema,
  paginationParamsSchema,
  type CreateCustomerInput,
} from '/opt/data/home/Merlin-GarmentFac/packages/shared/src/index'

function parseInput<T = unknown>(schema: unknown, input: unknown): T {
  try {
    return (schema as { parse: (value: unknown) => unknown }).parse(input) as T
  } catch (error: unknown) {
    const issues = (error as { issues?: Array<unknown> })?.issues
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid input', { issues })
  }
}

/* ========================================================================
   Customer CRUD
   Double-entry: a positive opening balance is recorded as a debit to the
   customer receivable ledger (OPENING_BALANCE entry) by the repository.
   ======================================================================== */

export const createCustomer = async (input: unknown, createdBy?: number) => {
  const data = parseInput<CreateCustomerInput>(createCustomerSchema, input)
  try {
    const customer = await createCustomerRepo({ ...data, createdBy: createdBy ?? undefined })
    await eventBus.emit('sales.customer.created', { customer })
    return customer
  } catch (error: unknown) {
    if ((error as { code?: string })?.code === 'P2002') {
      throw new AppError(
        409,
        ERROR_CODES.DUPLICATE_ENTRY,
        'A customer with this customer number already exists'
      )
    }
    throw error
  }
}

export const getCustomer = async (id: string) => getCustomerRepo(id)

export const listCustomers = async (
  opts: { page?: number; pageSize?: number; search?: string } = {}
) => {
  const params = parseInput<{ page: number; pageSize: number }>(
    paginationParamsSchema,
    opts
  )
  const { page, pageSize } = params
  const { search } = opts
  const skip = (page - 1) * pageSize
  const [data, total] = await Promise.all([
    listCustomersRepo({ skip, take: pageSize, search }),
    countCustomersRepo({ search }),
  ])
  return {
    data,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  }
}

export const updateCustomer = async (id: string, input: unknown, createdBy?: number) => {
  const data = parseInput<CreateCustomerInput>(createCustomerSchema.partial(), input)
  const customer = await updateCustomerRepo(id, data)
  await eventBus.emit('sales.customer.updated', { customer })
  return customer
}

export const deleteCustomer = async (id: string) => {
  const customer = await softDeleteCustomerRepo(id)
  await eventBus.emit('sales.customer.deleted', { id })
  return customer
}
