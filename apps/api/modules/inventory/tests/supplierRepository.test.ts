import { AppError } from '../../../src/core/errors'

const supplierCreate = jest.fn()
const supplierFindUnique = jest.fn()
const supplierFindMany = jest.fn()
const supplierUpdate = jest.fn()
const supplierCount = jest.fn()

jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => ({
    supplier: {
      create: (...args: unknown[]) => supplierCreate(...args),
      findUnique: (...args: unknown[]) => supplierFindUnique(...args),
      findMany: (...args: unknown[]) => supplierFindMany(...args),
      update: (...args: unknown[]) => supplierUpdate(...args),
      count: (...args: unknown[]) => supplierCount(...args),
    },
  })),
}))

import {
  createSupplier,
  getSupplier,
  listSuppliers,
  updateSupplier,
  softDeleteSupplier,
  countSuppliers,
} from '../repositories/supplierRepository'

describe('supplierRepository', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  test('createSupplier trims name and creates the supplier', async () => {
    const created = { id: 'sup_1', name: 'Acme Textiles', supplierNumber: 'SUP-001' }
    supplierCreate.mockResolvedValueOnce(created)

    const result = await createSupplier({
      name: '  Acme Textiles  ',
      supplierNumber: 'SUP-001',
      contactName: '  Jane Doe  ',
      status: 'ACTIVE',
      openingBalance: 500,
    })

    expect(supplierCreate).toHaveBeenCalledWith({
      data: {
        name: 'Acme Textiles',
        supplierNumber: 'SUP-001',
        contactName: 'Jane Doe',
        phone: null,
        email: null,
        address: null,
        panVatNumber: null,
        status: 'ACTIVE',
        notes: undefined,
        externalRef: null,
        openingBalance: 500,
        createdBy: null,
      },
    })
    expect(result).toBe(created)
  })

  test('createSupplier maps duplicate supplierNumber to DUPLICATE_ENTRY', async () => {
    supplierCreate.mockRejectedValueOnce(
      Object.assign(new Error('Unique constraint'), { code: 'P2002', meta: { target: ['supplierNumber'] } })
    )
    await expect(
      createSupplier({ name: 'Dup', supplierNumber: 'EXISTS' })
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'DUPLICATE_ENTRY',
      message: 'A supplier with this supplier number already exists',
    })
  })

  test('getSupplier returns supplier with purchases and payments', async () => {
    const supplier = {
      id: 'sup_1',
      name: 'Acme Textiles',
      purchases: [],
      supplierPayments: [],
    }
    supplierFindUnique.mockResolvedValueOnce(supplier)

    const result = await getSupplier('sup_1')

    expect(supplierFindUnique).toHaveBeenCalledWith({
      where: { id: 'sup_1' },
      include: {
        purchases: { orderBy: { invoiceDate: 'desc' } },
        supplierPayments: { orderBy: { paymentDate: 'desc' } },
      },
    })
    expect(result).toBe(supplier)
  })

  test('getSupplier throws NOT_FOUND when missing', async () => {
    supplierFindUnique.mockResolvedValueOnce(null)
    await expect(getSupplier('missing')).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'Supplier not found',
    })
  })

  test('listSuppliers applies search, status and pagination', async () => {
    supplierFindMany.mockResolvedValueOnce([])
    await listSuppliers({ skip: 0, take: 10, search: 'acme', status: 'ACTIVE' })
    expect(supplierFindMany).toHaveBeenCalledWith({
      where: {
        name: { contains: 'acme', mode: 'insensitive' },
        status: 'ACTIVE',
      },
      skip: 0,
      take: 10,
      orderBy: { name: 'asc' },
    })
  })

  test('listSuppliers defaults', async () => {
    supplierFindMany.mockResolvedValueOnce([])
    await listSuppliers()
    expect(supplierFindMany).toHaveBeenCalledWith({
      where: {},
      skip: undefined,
      take: undefined,
      orderBy: { name: 'asc' },
    })
  })

  test('updateSupplier applies changes', async () => {
    const updated = { id: 'sup_1', name: 'Acme Global' }
    supplierUpdate.mockResolvedValueOnce(updated)
    const result = await updateSupplier('sup_1', { name: '  Acme Global  ', phone: '555-0100' })
    expect(supplierUpdate).toHaveBeenCalledWith({
      where: { id: 'sup_1' },
      data: { name: 'Acme Global', phone: '555-0100' },
    })
    expect(result).toEqual(updated)
  })

  test('updateSupplier throws NOT_FOUND on missing record (P2025)', async () => {
    supplierUpdate.mockRejectedValueOnce(Object.assign(new Error('Not found'), { code: 'P2025' }))
    await expect(updateSupplier('missing', { name: 'X' })).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
    })
  })

  test('softDeleteSupplier sets deletedAt', async () => {
    supplierUpdate.mockResolvedValueOnce({ id: 'sup_1', deletedAt: new Date() })
    const result = await softDeleteSupplier('sup_1')
    const [options] = supplierUpdate.mock.calls[0]
    expect(options.where).toEqual({ id: 'sup_1' })
    expect(options.data.deletedAt).toEqual(expect.any(Date))
    expect(result).toEqual({ id: 'sup_1', deletedAt: expect.any(Date) })
  })

  test('countSuppliers applies search filter', async () => {
    supplierCount.mockResolvedValueOnce(2)
    const total = await countSuppliers({ search: 'acme' })
    expect(supplierCount).toHaveBeenCalledWith({
      where: { name: { contains: 'acme', mode: 'insensitive' } },
    })
    expect(total).toBe(2)
  })
})
