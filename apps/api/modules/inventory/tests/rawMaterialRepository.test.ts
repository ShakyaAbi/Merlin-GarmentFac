import { AppError } from '../../../src/core/errors'

const rawMaterialCreate = jest.fn()
const rawMaterialFindUnique = jest.fn()
const rawMaterialFindMany = jest.fn()
const rawMaterialUpdate = jest.fn()
const rawMaterialCount = jest.fn()
const stockLedgerAggregate = jest.fn()

jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => ({
    rawMaterial: {
      create: (...args: unknown[]) => rawMaterialCreate(...args),
      findUnique: (...args: unknown[]) => rawMaterialFindUnique(...args),
      findMany: (...args: unknown[]) => rawMaterialFindMany(...args),
      update: (...args: unknown[]) => rawMaterialUpdate(...args),
      count: (...args: unknown[]) => rawMaterialCount(...args),
    },
    stockLedger: {
      aggregate: (...args: unknown[]) => stockLedgerAggregate(...args),
    },
  })),
}))

import {
  createRawMaterial,
  getRawMaterial,
  listRawMaterials,
  updateRawMaterial,
  softDeleteRawMaterial,
  countRawMaterials,
  getCurrentStock,
} from '../repositories/rawMaterialRepository'

describe('rawMaterialRepository', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  test('createRawMaterial trims name and creates the material', async () => {
    const created = { id: 'mat_1', name: 'Cotton Fabric', sku: 'CF-001' }
    rawMaterialCreate.mockResolvedValueOnce(created)

    const result = await createRawMaterial({
      name: '  Cotton Fabric  ',
      sku: 'CF-001',
      description: '  Plain cotton  ',
      defaultUnit: 'meter',
    })

    expect(rawMaterialCreate).toHaveBeenCalledWith({
      data: {
        name: 'Cotton Fabric',
        sku: 'CF-001',
        description: 'Plain cotton',
        defaultUnit: 'meter',
        categoryId: null,
        reorderLevel: null,
        costPrice: null,
        averageUnitCost: null,
        unitConversions: null,
        notes: undefined,
        active: true,
      },
    })
    expect(result).toBe(created)
  })

  test('createRawMaterial maps duplicate SKU to DUPLICATE_ENTRY', async () => {
    rawMaterialCreate.mockRejectedValueOnce(
      Object.assign(new Error('Unique constraint failed on sku'), {
        code: 'P2002',
        meta: { target: ['sku'] },
      })
    )

    await expect(
      createRawMaterial({ name: 'Dup', sku: 'EXISTS', defaultUnit: 'pcs' })
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'DUPLICATE_ENTRY',
      message: 'A raw material with this SKU already exists',
    })
  })

  test('getRawMaterial returns material with category', async () => {
    const material = { id: 'mat_1', name: 'Yarn', category: { id: 'cat_1', categoryName: 'Threads' } }
    rawMaterialFindUnique.mockResolvedValueOnce(material)

    const result = await getRawMaterial('mat_1')

    expect(rawMaterialFindUnique).toHaveBeenCalledWith({
      where: { id: 'mat_1' },
      include: { category: true },
    })
    expect(result).toBe(material)
  })

  test('getRawMaterial throws NOT_FOUND when missing', async () => {
    rawMaterialFindUnique.mockResolvedValueOnce(null)
    await expect(getRawMaterial('missing')).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'Raw material not found',
    })
  })

  test('listRawMaterials applies filters, pagination and ordering', async () => {
    rawMaterialFindMany.mockResolvedValueOnce([])

    await listRawMaterials({
      skip: 10,
      take: 25,
      search: 'cotton',
      categoryId: 'cat_1',
      active: true,
    })

    expect(rawMaterialFindMany).toHaveBeenCalledWith({
      where: {
        deletedAt: null,
        OR: [
          { name: { contains: 'cotton', mode: 'insensitive' } },
          { sku: { contains: 'cotton', mode: 'insensitive' } },
        ],
        categoryId: 'cat_1',
        active: true,
      },
      skip: 10,
      take: 25,
      orderBy: { name: 'asc' },
      include: { category: true },
    })
  })

  test('listRawMaterials defaults deleted to not-deleted', async () => {
    rawMaterialFindMany.mockResolvedValueOnce([])
    await listRawMaterials()
    expect(rawMaterialFindMany).toHaveBeenCalledWith({
      where: { deletedAt: null },
      skip: 0,
      take: 20,
      orderBy: { name: 'asc' },
      include: { category: true },
    })
  })

  test('updateRawMaterial applies changes', async () => {
    const updated = { id: 'mat_1', name: 'Wool', costPrice: 120 }
    rawMaterialUpdate.mockResolvedValueOnce(updated)

    const result = await updateRawMaterial('mat_1', { name: '  Wool  ', costPrice: 120 })

    expect(rawMaterialUpdate).toHaveBeenCalledWith({
      where: { id: 'mat_1' },
      data: { name: 'Wool', costPrice: 120 },
    })
    expect(result).toEqual(updated)
  })

  test('updateRawMaterial throws NOT_FOUND on missing record (P2025)', async () => {
    rawMaterialUpdate.mockRejectedValueOnce(Object.assign(new Error('Not found'), { code: 'P2025' }))
    await expect(updateRawMaterial('missing', { name: 'X' })).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
    })
  })

  test('softDeleteRawMaterial marks deletedAt and inactive', async () => {
    const deletedAt = new Date('2026-01-01T00:00:00Z')
    const originalDate = global.Date
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    ;(global as any).Date = class extends originalDate {
      constructor() {
        super()
        return deletedAt
      }
    } as any
    try {
      rawMaterialUpdate.mockResolvedValueOnce({ id: 'mat_1', active: false })
      const result = await softDeleteRawMaterial('mat_1')
      const [options] = rawMaterialUpdate.mock.calls[0]
      expect(options.where).toEqual({ id: 'mat_1' })
      expect(options.data.active).toBe(false)
      expect(options.data.deletedAt).toEqual(deletedAt)
      expect(result).toEqual({ id: 'mat_1', active: false })
    } finally {
      ;(global as any).Date = originalDate
    }
  })

  test('softDeleteRawMaterial throws NOT_FOUND on missing record (P2025)', async () => {
    rawMaterialUpdate.mockRejectedValueOnce(Object.assign(new Error('Not found'), { code: 'P2025' }))
    await expect(softDeleteRawMaterial('missing')).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
    })
  })

  test('countRawMaterials applies where filters', async () => {
    rawMaterialCount.mockResolvedValueOnce(3)
    const total = await countRawMaterials({ search: 'cotton', categoryId: 'cat_1' })
    expect(rawMaterialCount).toHaveBeenCalledWith({
      where: {
        deletedAt: null,
        OR: [
          { name: { contains: 'cotton', mode: 'insensitive' } },
          { sku: { contains: 'cotton', mode: 'insensitive' } },
        ],
        categoryId: 'cat_1',
      },
    })
    expect(total).toBe(3)
  })

  test('getCurrentStock sums stock ledger changes', async () => {
    stockLedgerAggregate.mockResolvedValueOnce({ _sum: { change: 125 } })
    expect(await getCurrentStock('mat_1')).toBe(125)
    expect(stockLedgerAggregate).toHaveBeenCalledWith({
      _sum: { change: true },
      where: { rawMaterialId: 'mat_1' },
    })
  })

  test('getCurrentStock returns zero when there are no ledger entries', async () => {
    stockLedgerAggregate.mockResolvedValueOnce({ _sum: { change: null } })
    expect(await getCurrentStock('mat_1')).toBe(0)
  })
})
