import { AppError } from '../../../src/core/errors'
import { eventBus } from '../../../src/core/events'

/* ------------------------------------------------------------------ */
/*  Repository mocks                                                  */
/* ------------------------------------------------------------------ */

// customerRepository
const createCustomerRepo = jest.fn()
const getCustomerRepo = jest.fn()
const listCustomersRepo = jest.fn()
const countCustomersRepo = jest.fn()
const updateCustomerRepo = jest.fn()
const softDeleteCustomerRepo = jest.fn()

// salesOrderRepository
const createSalesOrderRepo = jest.fn()
const getSalesOrderRepo = jest.fn()
const listSalesOrdersRepo = jest.fn()
const countSalesOrdersRepo = jest.fn()
const updateSalesOrderRepo = jest.fn()
const cancelSalesOrderRepo = jest.fn()

// salesInvoiceRepository
const createSalesInvoiceRepo = jest.fn()
const getSalesInvoiceRepo = jest.fn()
const listSalesInvoicesRepo = jest.fn()
const countSalesInvoicesRepo = jest.fn()
const updateSalesInvoiceRepo = jest.fn()
const cancelSalesInvoiceRepo = jest.fn()

// salesInvoicePaymentRepository
const recordSalesInvoicePaymentRepo = jest.fn()

// Prisma surface used directly by the service (credit notes, overdue job)
const salesInvoiceFindMany = jest.fn()
const salesInvoiceUpdate = jest.fn()
const customerLedgerEntryCreate = jest.fn()
const prismaMock = {
  salesInvoice: { findMany: salesInvoiceFindMany, update: salesInvoiceUpdate },
  customerLedgerEntry: { create: customerLedgerEntryCreate },
  $transaction: jest.fn(async (callback: (tx: any) => unknown) => callback(prismaMock)),
} as any

jest.mock('../repositories/customerRepository', () => ({
  createCustomer: createCustomerRepo,
  getCustomer: getCustomerRepo,
  listCustomers: listCustomersRepo,
  countCustomers: countCustomersRepo,
  updateCustomer: updateCustomerRepo,
  softDeleteCustomer: softDeleteCustomerRepo,
}))
jest.mock('../repositories/salesOrderRepository', () => ({
  createSalesOrder: createSalesOrderRepo,
  getSalesOrder: getSalesOrderRepo,
  listSalesOrders: listSalesOrdersRepo,
  countSalesOrders: countSalesOrdersRepo,
  updateSalesOrder: updateSalesOrderRepo,
  cancelSalesOrder: cancelSalesOrderRepo,
}))
jest.mock('../repositories/salesInvoiceRepository', () => ({
  createSalesInvoice: createSalesInvoiceRepo,
  getSalesInvoice: getSalesInvoiceRepo,
  listSalesInvoices: listSalesInvoicesRepo,
  countSalesInvoices: countSalesInvoicesRepo,
  updateSalesInvoice: updateSalesInvoiceRepo,
  cancelSalesInvoice: cancelSalesInvoiceRepo,
}))
jest.mock('../repositories/salesInvoicePaymentRepository', () => ({
  recordSalesInvoicePayment: recordSalesInvoicePaymentRepo,
}))
jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => prismaMock),
}))

const emitSpy = jest.spyOn(eventBus, 'emit')

import {
  createCustomer,
  getCustomer,
  listCustomers,
  updateCustomer,
  deleteCustomer,
} from '../services/customerService'
import {
  createSalesOrder,
  getSalesOrder,
  listSalesOrders,
  confirmSalesOrder,
  fulfillSalesOrder,
  cancelSalesOrder,
} from '../services/salesOrderService'
import {
  createSalesInvoice,
  createSalesInvoiceFromOrder,
  getSalesInvoice,
  listSalesInvoices,
  issueSalesInvoice,
  cancelSalesInvoice,
  applySalesInvoicePayment,
  createCreditNote,
  detectOverdueInvoices,
} from '../services/salesInvoiceService'

const now = new Date('2026-06-12T00:00:00.000Z')

beforeEach(() => {
  jest.clearAllMocks()
  emitSpy.mockClear()
  prismaMock.$transaction.mockImplementation(async (callback: (tx: any) => unknown) => callback(prismaMock))

  createCustomerRepo.mockResolvedValue({ id: 'cus000000000000000000000001', customerName: 'Acme', openingBalance: 0 })
  getCustomerRepo.mockResolvedValue({ id: 'cus000000000000000000000001', customerName: 'Acme', openingBalance: 0 })
  listCustomersRepo.mockResolvedValue([])
  countCustomersRepo.mockResolvedValue(0)
  updateCustomerRepo.mockResolvedValue({ id: 'cus000000000000000000000001' })
  softDeleteCustomerRepo.mockResolvedValue({ id: 'cus000000000000000000000001', deletedAt: now })

  const draftOrder = { id: 'co000000000000000000000001', customerId: 'cus000000000000000000000001', status: 'DRAFT', items: [], orderDate: now }
  createSalesOrderRepo.mockResolvedValue(draftOrder)
  getSalesOrderRepo.mockResolvedValue(draftOrder)
  listSalesOrdersRepo.mockResolvedValue([])
  countSalesOrdersRepo.mockResolvedValue(0)
  updateSalesOrderRepo.mockResolvedValue({ id: 'co000000000000000000000001', status: 'CONFIRMED' })
  cancelSalesOrderRepo.mockResolvedValue({ id: 'co000000000000000000000001', status: 'CANCELLED' })

  const draftInvoice = {
    id: 'ci000000000000000000000001',
    customerId: 'cus000000000000000000000001',
    salesOrderId: 'co000000000000000000000001',
    invoiceStatus: 'DRAFT',
    paymentStatus: 'UNPAID',
    grandTotal: 500,
    paidAmount: 0,
    dueAmount: 500,
    dueDate: null,
  }
  createSalesInvoiceRepo.mockResolvedValue({ ...draftInvoice, invoiceNumber: 'INV-2026-00001' })
  getSalesInvoiceRepo.mockResolvedValue(draftInvoice)
  listSalesInvoicesRepo.mockResolvedValue([])
  countSalesInvoicesRepo.mockResolvedValue(0)
  updateSalesInvoiceRepo.mockResolvedValue({ ...draftInvoice, invoiceStatus: 'ISSUED' })
  cancelSalesInvoiceRepo.mockResolvedValue({ ...draftInvoice, invoiceStatus: 'CANCELLED' })
  recordSalesInvoicePaymentRepo.mockResolvedValue({
    id: 'ci000000000000000000000001',
    paidAmount: 200,
    dueAmount: 300,
    paymentStatus: 'PARTIAL',
  })

  salesInvoiceFindMany.mockResolvedValue([])
  salesInvoiceUpdate.mockResolvedValue({ id: 'ci000000000000000000000001' })
  customerLedgerEntryCreate.mockResolvedValue({ id: 'led_1' })
})

afterAll(() => {
  emitSpy.mockRestore()
  eventBus.removeAllListeners()
})

describe('customerService', () => {
  describe('createCustomer', () => {
    test('creates the customer, trims the name, passes createdBy and emits sales.customer.created', async () => {
      const created = { id: 'cus000000000000000000000001', customerName: 'Acme', customerNumber: 'CUS-001', openingBalance: 500 }
      createCustomerRepo.mockResolvedValueOnce(created)

      const result = await createCustomer(
        { customerName: '  Acme  ', customerNumber: 'CUS-001', phone: '555-0100', openingBalance: 500 },
        7
      )

      expect(createCustomerRepo).toHaveBeenCalledWith(
        expect.objectContaining({
          customerName: 'Acme',
          customerNumber: 'CUS-001',
          phone: '555-0100',
          openingBalance: 500,
          createdBy: 7,
        })
      )
      expect(result).toEqual(created)
      expect(emitSpy).toHaveBeenCalledWith('sales.customer.created', { customer: created })
    })

    test('passes openingBalance through so the repository opens the double-entry receivable ledger', async () => {
      const created = { id: 'cus000000000000000000000001', customerName: 'Acme', openingBalance: 1000 }
      createCustomerRepo.mockResolvedValueOnce(created)

      await createCustomer({ customerName: 'Acme', openingBalance: 1000 }, 7)

      expect(createCustomerRepo).toHaveBeenCalledWith(
        expect.objectContaining({ customerName: 'Acme', openingBalance: 1000, createdBy: 7 })
      )
    })

    test('rejects a blank customer name with VALIDATION_ERROR', async () => {
      await expect(createCustomer({ customerName: '   ' })).rejects.toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      })
      expect(createCustomerRepo).not.toHaveBeenCalled()
      expect(emitSpy).not.toHaveBeenCalled()
    })

    test('maps a duplicate customer number to DUPLICATE_ENTRY', async () => {
      createCustomerRepo.mockRejectedValueOnce(
        Object.assign(new Error('dup'), { code: 'P2002', meta: { target: ['customerNumber'] } })
      )
      await expect(
        createCustomer({ customerName: 'Acme', customerNumber: 'CUS-001' })
      ).rejects.toMatchObject({ statusCode: 409, code: 'DUPLICATE_ENTRY' })
      expect(emitSpy).not.toHaveBeenCalled()
    })
  })

  describe('getCustomer', () => {
    test('returns the customer', async () => {
      const customer = { id: 'cus000000000000000000000001', customerName: 'Acme', openingBalance: 0 }
      getCustomerRepo.mockResolvedValueOnce(customer)
      expect(await getCustomer('cus000000000000000000000001')).toBe(customer)
      expect(getCustomerRepo).toHaveBeenCalledWith('cus000000000000000000000001')
    })

    test('propagates NOT_FOUND', async () => {
      getCustomerRepo.mockRejectedValueOnce(new AppError(404, 'NOT_FOUND', 'Customer not found'))
      await expect(getCustomer('missing')).rejects.toMatchObject({
        statusCode: 404,
        code: 'NOT_FOUND',
      })
    })
  })

  describe('listCustomers', () => {
    test('paginates, searches and returns the envelope', async () => {
      listCustomersRepo.mockResolvedValueOnce([{ id: 'cus000000000000000000000001', customerName: 'Acme' }])
      countCustomersRepo.mockResolvedValueOnce(45)

      const result = await listCustomers({ page: 3, pageSize: 10, search: 'acme' })

      expect(listCustomersRepo).toHaveBeenCalledWith({ skip: 20, take: 10, search: 'acme' })
      expect(countCustomersRepo).toHaveBeenCalledWith({ search: 'acme' })
      expect(result).toEqual({
        data: [{ id: 'cus000000000000000000000001', customerName: 'Acme' }],
        total: 45,
        page: 3,
        pageSize: 10,
        totalPages: 5,
      })
    })

    test('defaults page to 1 and pageSize to 50', async () => {
      await listCustomers()
      expect(listCustomersRepo).toHaveBeenCalledWith({ skip: 0, take: 50, search: undefined })
      expect(countCustomersRepo).toHaveBeenCalledWith({ search: undefined })
    })
  })

  describe('updateCustomer', () => {
    test('applies changes, trims the name and emits sales.customer.updated', async () => {
      const updated = { id: 'cus000000000000000000000001', customerName: 'Acme Global' }
      updateCustomerRepo.mockResolvedValueOnce(updated)

      const result = await updateCustomer('cus000000000000000000000001', { customerName: '  Acme Global  ', phone: '555-0200' }, 7)

      expect(updateCustomerRepo).toHaveBeenCalledWith(
        'cus000000000000000000000001',
        expect.objectContaining({ customerName: 'Acme Global', phone: '555-0200' })
      )
      expect(result).toEqual(updated)
      expect(emitSpy).toHaveBeenCalledWith('sales.customer.updated', { customer: updated })
    })

    test('propagates NOT_FOUND', async () => {
      updateCustomerRepo.mockRejectedValueOnce(new AppError(404, 'NOT_FOUND', 'Customer not found'))
      await expect(updateCustomer('cus000000000000000000000001', { customerName: 'X' })).rejects.toMatchObject({
        statusCode: 404,
        code: 'NOT_FOUND',
      })
    })

    test('rejects invalid input with VALIDATION_ERROR', async () => {
      await expect(updateCustomer('cus000000000000000000000001', { customerName: '' })).rejects.toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      })
      expect(updateCustomerRepo).not.toHaveBeenCalled()
      expect(emitSpy).not.toHaveBeenCalled()
    })
  })

  describe('deleteCustomer', () => {
    test('soft-deletes the customer and emits sales.customer.deleted', async () => {
      const deleted = { id: 'cus000000000000000000000001', deletedAt: now }
      softDeleteCustomerRepo.mockResolvedValueOnce(deleted)

      const result = await deleteCustomer('cus000000000000000000000001')

      expect(softDeleteCustomerRepo).toHaveBeenCalledWith('cus000000000000000000000001')
      expect(result).toEqual(deleted)
      expect(emitSpy).toHaveBeenCalledWith('sales.customer.deleted', { id: 'cus000000000000000000000001' })
    })

    test('propagates NOT_FOUND', async () => {
      softDeleteCustomerRepo.mockRejectedValueOnce(new AppError(404, 'NOT_FOUND', 'Customer not found'))
      await expect(deleteCustomer('cus000000000000000000000001')).rejects.toMatchObject({
        statusCode: 404,
        code: 'NOT_FOUND',
      })
    })
  })
})

describe('salesOrderService', () => {
  describe('createSalesOrder', () => {
    test('creates the order with items and totals and emits sales.order.created', async () => {
      const created = { id: 'co000000000000000000000001', customerId: 'cus000000000000000000000001', status: 'DRAFT', grandTotal: 198 }
      createSalesOrderRepo.mockResolvedValueOnce(created)

      const result = await createSalesOrder(
        {
          customerId: 'cus000000000000000000000001',
          orderDate: now.toISOString(),
          notes: 'Web order',
          items: [
            { productId: 'cpr000000000000000000000001', quantity: 1, unitPrice: 100, discountAmount: 5, taxAmount: 9 },
            { productId: 'cpr000000000000000000000002', quantity: 1, unitPrice: 100, discountAmount: 15, taxAmount: 9 },
          ],
        },
        7
      )

      expect(createSalesOrderRepo).toHaveBeenCalledWith(
        expect.objectContaining({
          customerId: 'cus000000000000000000000001',
          notes: 'Web order',
          items: expect.arrayContaining([
            expect.objectContaining({ productId: 'cpr000000000000000000000001', quantity: 1, unitPrice: 100 }),
            expect.objectContaining({ productId: 'cpr000000000000000000000002', quantity: 1, unitPrice: 100 }),
          ]),
        }),
        7
      )
      expect(result).toEqual(created)
      expect(emitSpy).toHaveBeenCalledWith('sales.order.created', { order: created })
    })

    test('rejects invalid input with VALIDATION_ERROR', async () => {
      await expect(
        createSalesOrder({ customerId: 'cus000000000000000000000001', items: [] })
      ).rejects.toMatchObject({ statusCode: 400, code: 'VALIDATION_ERROR' })
      expect(createSalesOrderRepo).not.toHaveBeenCalled()
      expect(emitSpy).not.toHaveBeenCalled()
    })
  })

  describe('getSalesOrder', () => {
    test('returns the order', async () => {
      const order = { id: 'co000000000000000000000001', customerId: 'cus000000000000000000000001', status: 'DRAFT' }
      getSalesOrderRepo.mockResolvedValueOnce(order)
      expect(await getSalesOrder('co000000000000000000000001')).toBe(order)
    })

    test('propagates NOT_FOUND', async () => {
      getSalesOrderRepo.mockRejectedValueOnce(
        Object.assign(new Error('missing'), { statusCode: 404, code: 'NOT_FOUND' })
      )
      await expect(getSalesOrder('missing')).rejects.toMatchObject({
        statusCode: 404,
        code: 'NOT_FOUND',
      })
    })
  })

  describe('listSalesOrders', () => {
    test('paginates, filters and returns the envelope', async () => {
      listSalesOrdersRepo.mockResolvedValueOnce([{ id: 'co000000000000000000000001' }])
      countSalesOrdersRepo.mockResolvedValueOnce(7)

      const result = await listSalesOrders({ page: 2, pageSize: 15, customerId: 'cus000000000000000000000001', status: 'CONFIRMED' })

      expect(listSalesOrdersRepo).toHaveBeenCalledWith({
        skip: 15,
        take: 15,
        where: { customerId: 'cus000000000000000000000001', status: 'CONFIRMED' },
        include: { items: true, customer: true },
      })
      expect(countSalesOrdersRepo).toHaveBeenCalledWith({ where: { customerId: 'cus000000000000000000000001', status: 'CONFIRMED' } })
      expect(result.total).toBe(7)
      expect(result.totalPages).toBe(1)
    })
  })

  describe('confirmSalesOrder', () => {
    test('moves DRAFT to CONFIRMED and emits sales.order.confirmed', async () => {
      getSalesOrderRepo.mockResolvedValueOnce({ id: 'co000000000000000000000001', status: 'DRAFT' })
      updateSalesOrderRepo.mockResolvedValueOnce({ id: 'co000000000000000000000001', status: 'CONFIRMED' })

      const result = await confirmSalesOrder('co000000000000000000000001', 7)

      expect(updateSalesOrderRepo).toHaveBeenCalledWith('co000000000000000000000001', { status: 'CONFIRMED' })
      expect(result).toEqual({ id: 'co000000000000000000000001', status: 'CONFIRMED' })
      expect(emitSpy).toHaveBeenCalledWith('sales.order.confirmed', {
        order: { id: 'co000000000000000000000001', status: 'CONFIRMED' },
        previousStatus: 'DRAFT',
      })
    })

    test('rejects confirming an order that is not DRAFT', async () => {
      getSalesOrderRepo.mockResolvedValueOnce({ id: 'co000000000000000000000001', status: 'FULFILLED' })
      await expect(confirmSalesOrder('co000000000000000000000001', 7)).rejects.toMatchObject({
        statusCode: 409,
        code: 'INVALID_STATE_TRANSITION',
      })
      expect(updateSalesOrderRepo).not.toHaveBeenCalled()
      expect(emitSpy).not.toHaveBeenCalled()
    })

    test('propagates NOT_FOUND', async () => {
      getSalesOrderRepo.mockRejectedValueOnce(
        Object.assign(new Error('missing'), { statusCode: 404, code: 'NOT_FOUND' })
      )
      await expect(confirmSalesOrder('missing', 7)).rejects.toMatchObject({
        statusCode: 404,
        code: 'NOT_FOUND',
      })
    })
  })

  describe('fulfillSalesOrder', () => {
    test('moves CONFIRMED to FULFILLED and emits sales.order.fulfilled', async () => {
      getSalesOrderRepo.mockResolvedValueOnce({ id: 'co000000000000000000000001', status: 'CONFIRMED' })
      updateSalesOrderRepo.mockResolvedValueOnce({ id: 'co000000000000000000000001', status: 'FULFILLED' })

      const result = await fulfillSalesOrder('co000000000000000000000001', 7)

      expect(updateSalesOrderRepo).toHaveBeenCalledWith('co000000000000000000000001', { status: 'FULFILLED' })
      expect(result).toEqual({ id: 'co000000000000000000000001', status: 'FULFILLED' })
      expect(emitSpy).toHaveBeenCalledWith('sales.order.fulfilled', {
        order: { id: 'co000000000000000000000001', status: 'FULFILLED' },
        previousStatus: 'CONFIRMED',
      })
    })

    test('rejects fulfilling an order that is not CONFIRMED', async () => {
      getSalesOrderRepo.mockResolvedValueOnce({ id: 'co000000000000000000000001', status: 'DRAFT' })
      await expect(fulfillSalesOrder('co000000000000000000000001', 7)).rejects.toMatchObject({
        statusCode: 409,
        code: 'INVALID_STATE_TRANSITION',
      })
      expect(updateSalesOrderRepo).not.toHaveBeenCalled()
    })
  })

  describe('cancelSalesOrder', () => {
    test('cancels the order and emits sales.order.cancelled', async () => {
      getSalesOrderRepo.mockResolvedValueOnce({ id: 'co000000000000000000000001', status: 'DRAFT' })
      cancelSalesOrderRepo.mockResolvedValueOnce({ id: 'co000000000000000000000001', status: 'CANCELLED' })

      const result = await cancelSalesOrder('co000000000000000000000001', 'Customer cancelled', 7)

      expect(cancelSalesOrderRepo).toHaveBeenCalledWith('co000000000000000000000001', 'Customer cancelled', 7)
      expect(result).toEqual({ id: 'co000000000000000000000001', status: 'CANCELLED' })
      expect(emitSpy).toHaveBeenCalledWith('sales.order.cancelled', {
        order: { id: 'co000000000000000000000001', status: 'CANCELLED' },
        reason: 'Customer cancelled',
      })
    })

    test('rejects cancelling an already cancelled order', async () => {
      getSalesOrderRepo.mockResolvedValueOnce({ id: 'co000000000000000000000001', status: 'CANCELLED' })
      await expect(cancelSalesOrder('co000000000000000000000001', 'x', 7)).rejects.toMatchObject({
        statusCode: 409,
        code: 'INVALID_STATE_TRANSITION',
      })
      expect(cancelSalesOrderRepo).not.toHaveBeenCalled()
      expect(emitSpy).not.toHaveBeenCalled()
    })
  })
})

describe('salesInvoiceService', () => {
  describe('createSalesInvoice', () => {
    test('creates the invoice with fiscal-year numbering and emits sales.invoice.created', async () => {
      const created = { id: 'ci000000000000000000000001', invoiceNumber: 'INV-2026-00001', customerId: 'cus000000000000000000000001' }
      createSalesInvoiceRepo.mockResolvedValueOnce(created)

      const result = await createSalesInvoice(
        {
          customerId: 'cus000000000000000000000001',
          invoiceDate: '2026-03-15T00:00:00.000Z',
          dueDate: '2026-04-15T00:00:00.000Z',
          items: [
            {
              productId: 'cpr000000000000000000000001',
              quantity: 2,
              unitPrice: 100,
              discountAmount: 0,
              taxableAmount: 200,
              taxAmount: 26,
            },
          ],
        },
        7
      )

      expect(createSalesInvoiceRepo).toHaveBeenCalledWith(
        expect.objectContaining({
          customerId: 'cus000000000000000000000001',
          fiscalYear: '2026',
          invoiceDate: '2026-03-15T00:00:00.000Z',
          dueDate: '2026-04-15T00:00:00.000Z',
        }),
        expect.arrayContaining([
          expect.objectContaining({ productId: 'cpr000000000000000000000001', quantity: 2, unitPrice: 100 }),
        ]),
        7
      )
      expect(result).toEqual(created)
      expect(emitSpy).toHaveBeenCalledWith('sales.invoice.created', { invoice: created })
    })

    test('defaults the fiscal year to the current year when no invoice date is given', async () => {
      createSalesInvoiceRepo.mockResolvedValueOnce({ id: 'ci000000000000000000000001', customerId: 'cus000000000000000000000001' })
      await createSalesInvoice({ customerId: 'cus000000000000000000000001', items: [{ productId: 'cpr000000000000000000000001', quantity: 1, unitPrice: 100 }] }, 7)
      expect(createSalesInvoiceRepo).toHaveBeenCalledWith(
        expect.objectContaining({ fiscalYear: String(now.getFullYear()) }),
        expect.anything(),
        7
      )
    })

    test('rejects invalid input with VALIDATION_ERROR', async () => {
      await expect(createSalesInvoice({ customerId: 'cus000000000000000000000001', items: [] })).rejects.toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      })
      expect(createSalesInvoiceRepo).not.toHaveBeenCalled()
      expect(emitSpy).not.toHaveBeenCalled()
    })
  })

  describe('createSalesInvoiceFromOrder', () => {
    test('creates an invoice from a confirmed order with copied items and emits sales.invoice.created', async () => {
      const created = { id: 'ci000000000000000000000001', invoiceNumber: 'INV-2026-00002', customerId: 'cus000000000000000000000001', salesOrderId: 'co000000000000000000000001' }
      createSalesInvoiceRepo.mockResolvedValueOnce(created)
      getSalesOrderRepo.mockResolvedValueOnce({
        id: 'co000000000000000000000001',
        customerId: 'cus000000000000000000000001',
        status: 'CONFIRMED',
        orderDate: now,
        items: [{ productId: 'cpr000000000000000000000001', productCode: 'FG-001', productName: 'Widget', quantity: 2, unitPrice: 100, discountAmount: 0, taxAmount: 26 }],
      })

      const result = await createSalesInvoiceFromOrder('co000000000000000000000001', { invoiceDate: '2026-06-12T00:00:00.000Z' }, 9)

      expect(createSalesInvoiceRepo).toHaveBeenCalledWith(
        expect.objectContaining({
          customerId: 'cus000000000000000000000001',
          salesOrderId: 'co000000000000000000000001',
          fiscalYear: '2026',
        }),
        expect.arrayContaining([
          expect.objectContaining({ productId: 'cpr000000000000000000000001', quantity: 2, unitPrice: 100 }),
        ]),
        9
      )
      expect(result).toEqual(created)
      expect(emitSpy).toHaveBeenCalledWith('sales.invoice.created', { invoice: created })
    })

    test('rejects invoicing a draft order', async () => {
      getSalesOrderRepo.mockResolvedValueOnce({ id: 'co000000000000000000000001', status: 'DRAFT', customerId: 'cus000000000000000000000001', items: [], orderDate: now })
      await expect(createSalesInvoiceFromOrder('co000000000000000000000001', {}, 9)).rejects.toMatchObject({
        statusCode: 409,
        code: 'INVALID_STATE_TRANSITION',
      })
      expect(createSalesInvoiceRepo).not.toHaveBeenCalled()
      expect(emitSpy).not.toHaveBeenCalled()
    })

    test('rejects invoicing a cancelled order', async () => {
      getSalesOrderRepo.mockResolvedValueOnce({ id: 'co000000000000000000000001', status: 'CANCELLED', customerId: 'cus000000000000000000000001', items: [], orderDate: now })
      await expect(createSalesInvoiceFromOrder('co000000000000000000000001', {}, 9)).rejects.toMatchObject({
        statusCode: 409,
        code: 'INVALID_STATE_TRANSITION',
      })
    })

    test('propagates NOT_FOUND when the order does not exist', async () => {
      getSalesOrderRepo.mockRejectedValueOnce(
        Object.assign(new Error('missing'), { statusCode: 404, code: 'NOT_FOUND' })
      )
      await expect(createSalesInvoiceFromOrder('missing', {}, 9)).rejects.toMatchObject({
        statusCode: 404,
        code: 'NOT_FOUND',
      })
    })
  })

  describe('getSalesInvoice', () => {
    test('returns the invoice', async () => {
      const invoice = { id: 'ci000000000000000000000001', customerId: 'cus000000000000000000000001' }
      getSalesInvoiceRepo.mockResolvedValueOnce(invoice)
      expect(await getSalesInvoice('ci000000000000000000000001')).toBe(invoice)
    })

    test('propagates NOT_FOUND', async () => {
      getSalesInvoiceRepo.mockRejectedValueOnce(
        Object.assign(new Error('missing'), { statusCode: 404, code: 'NOT_FOUND' })
      )
      await expect(getSalesInvoice('missing')).rejects.toMatchObject({
        statusCode: 404,
        code: 'NOT_FOUND',
      })
    })
  })

  describe('listSalesInvoices', () => {
    test('paginates, filters by customer and returns the envelope', async () => {
      listSalesInvoicesRepo.mockResolvedValueOnce([{ id: 'ci000000000000000000000001' }])
      countSalesInvoicesRepo.mockResolvedValueOnce(45)
      const result = await listSalesInvoices({ page: 1, pageSize: 20, customerId: 'cus000000000000000000000001' })
      expect(listSalesInvoicesRepo).toHaveBeenCalledWith({
        skip: 0,
        take: 20,
        where: { customerId: 'cus000000000000000000000001' },
        include: { items: true, customer: true, payments: true },
      })
      expect(countSalesInvoicesRepo).toHaveBeenCalledWith({ where: { customerId: 'cus000000000000000000000001' } })
      expect(result).toEqual({
        data: [{ id: 'ci000000000000000000000001' }],
        total: 45,
        page: 1,
        pageSize: 20,
        totalPages: 3,
      })
    })
  })

  describe('issueSalesInvoice', () => {
    test('moves DRAFT to ISSUED and emits sales.invoice.issued', async () => {
      getSalesInvoiceRepo.mockResolvedValueOnce({ id: 'ci000000000000000000000001', invoiceStatus: 'DRAFT' })
      updateSalesInvoiceRepo.mockResolvedValueOnce({ id: 'ci000000000000000000000001', invoiceStatus: 'ISSUED' })

      const result = await issueSalesInvoice('ci000000000000000000000001', 7)

      expect(updateSalesInvoiceRepo).toHaveBeenCalledWith('ci000000000000000000000001', {
        invoiceStatus: 'ISSUED',
        issuedAt: expect.any(Date),
        issuedBy: 7,
      })
      expect(result).toEqual({ id: 'ci000000000000000000000001', invoiceStatus: 'ISSUED' })
      expect(emitSpy).toHaveBeenCalledWith('sales.invoice.issued', { invoice: { id: 'ci000000000000000000000001', invoiceStatus: 'ISSUED' } })
    })

    test('rejects issuing an invoice that is not DRAFT', async () => {
      getSalesInvoiceRepo.mockResolvedValueOnce({ id: 'ci000000000000000000000001', invoiceStatus: 'ISSUED' })
      await expect(issueSalesInvoice('ci000000000000000000000001', 7)).rejects.toMatchObject({
        statusCode: 409,
        code: 'INVALID_STATE_TRANSITION',
      })
      expect(updateSalesInvoiceRepo).not.toHaveBeenCalled()
    })
  })

  describe('cancelSalesInvoice', () => {
    test('cancels the invoice and emits sales.invoice.cancelled', async () => {
      getSalesInvoiceRepo.mockResolvedValueOnce({ id: 'ci000000000000000000000001', invoiceStatus: 'ISSUED', customerId: 'cus000000000000000000000001' })
      cancelSalesInvoiceRepo.mockResolvedValueOnce({ id: 'ci000000000000000000000001', invoiceStatus: 'CANCELLED' })

      const result = await cancelSalesInvoice('ci000000000000000000000001', 'Duplicate', 7)

      expect(cancelSalesInvoiceRepo).toHaveBeenCalledWith('ci000000000000000000000001', 'Duplicate', 7)
      expect(result).toEqual({ id: 'ci000000000000000000000001', invoiceStatus: 'CANCELLED' })
      expect(emitSpy).toHaveBeenCalledWith('sales.invoice.cancelled', {
        invoice: { id: 'ci000000000000000000000001', invoiceStatus: 'CANCELLED' },
        reason: 'Duplicate',
      })
    })

    test('rejects cancelling an already cancelled invoice', async () => {
      getSalesInvoiceRepo.mockResolvedValueOnce({ id: 'ci000000000000000000000001', invoiceStatus: 'CANCELLED' })
      await expect(cancelSalesInvoice('ci000000000000000000000001', 'x', 7)).rejects.toMatchObject({
        statusCode: 409,
        code: 'INVALID_STATE_TRANSITION',
      })
      expect(cancelSalesInvoiceRepo).not.toHaveBeenCalled()
      expect(emitSpy).not.toHaveBeenCalled()
    })
  })

  describe('applySalesInvoicePayment', () => {
    test('records the payment, refreshes totals and emits sales.payment.applied', async () => {
      const result = await applySalesInvoicePayment(
        'ci000000000000000000000001',
        { amount: 150, paymentMethod: 'bank', paymentDate: now.toISOString(), note: 'Part payment' },
        7
      )

      expect(recordSalesInvoicePaymentRepo).toHaveBeenCalledWith('ci000000000000000000000001', {
        amount: 150,
        paymentMethod: 'bank',
        paymentDate: now.toISOString(),
        note: 'Part payment',
        bankAccountId: null,
      }, 7)
      expect(result.paymentStatus).toBe('PARTIAL')
      expect(emitSpy).toHaveBeenCalledWith('sales.payment.applied', {
        invoiceId: 'ci000000000000000000000001',
        amount: 150,
        paymentMethod: 'bank',
        paidAmount: 200,
        dueAmount: 300,
        paymentStatus: 'PARTIAL',
      })
    })

    test('rejects invalid input with VALIDATION_ERROR', async () => {
      await expect(
        applySalesInvoicePayment('ci000000000000000000000001', { amount: 0, paymentMethod: 'cash' })
      ).rejects.toMatchObject({ statusCode: 400, code: 'VALIDATION_ERROR' })
      expect(recordSalesInvoicePaymentRepo).not.toHaveBeenCalled()
      expect(emitSpy).not.toHaveBeenCalled()
    })

    test('propagates PAYMENT_EXCEEDS_DUE', async () => {
      recordSalesInvoicePaymentRepo.mockRejectedValueOnce(
        Object.assign(new Error('exceeds due'), { code: 'PAYMENT_EXCEEDS_DUE', statusCode: 400 })
      )
      await expect(
        applySalesInvoicePayment('ci000000000000000000000001', { amount: 900, paymentMethod: 'cash' })
      ).rejects.toMatchObject({ statusCode: 400, code: 'PAYMENT_EXCEEDS_DUE' })
      expect(emitSpy).not.toHaveBeenCalled()
    })

    test('propagates INVALID_STATUS when the invoice is not issued', async () => {
      recordSalesInvoicePaymentRepo.mockRejectedValueOnce(
        Object.assign(new Error('not issued'), { code: 'INVALID_STATUS', statusCode: 409 })
      )
      await expect(
        applySalesInvoicePayment('ci000000000000000000000001', { amount: 100, paymentMethod: 'cash' })
      ).rejects.toMatchObject({ statusCode: 409, code: 'INVALID_STATUS' })
    })
  })

  describe('createCreditNote', () => {
    test('credits part of the due amount inside a transaction and emits sales.creditNote.created', async () => {
      getSalesInvoiceRepo.mockResolvedValueOnce({
        id: 'ci000000000000000000000001',
        customerId: 'cus000000000000000000000001',
        invoiceStatus: 'ISSUED',
        paymentStatus: 'PARTIAL',
        grandTotal: 500,
        paidAmount: 0,
        dueAmount: 500,
      })

      const result = await createCreditNote({ invoiceId: 'ci000000000000000000000001', amount: 150, reason: 'Damaged goods' }, 7)

      expect(prismaMock.$transaction).toHaveBeenCalledTimes(1)
      expect(salesInvoiceUpdate).toHaveBeenCalledWith({
        where: { id: 'ci000000000000000000000001' },
        data: { dueAmount: 350, paymentStatus: 'PARTIAL' },
      })
      expect(customerLedgerEntryCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({
          customerId: 'cus000000000000000000000001',
          entryType: 'PAYMENT_RECEIVED',
          referenceType: 'credit_note',
          referenceId: null,
          documentNumber: null,
          debit: 0,
          credit: 150,
          description: 'Credit note: Damaged goods',
          createdBy: 7,
        }),
      })
      expect(result).toEqual({
        creditNote: {
          invoiceId: 'ci000000000000000000000001',
          amount: 150,
          reason: 'Damaged goods',
          createdBy: 7,
          createdAt: expect.any(Date),
        },
        invoice: { id: 'ci000000000000000000000001' },
      })
      expect(emitSpy).toHaveBeenCalledWith('sales.creditNote.created', {
        creditNote: expect.objectContaining({ invoiceId: 'ci000000000000000000000001', amount: 150, reason: 'Damaged goods' }),
        invoice: { id: 'ci000000000000000000000001' },
      })
    })

    test('marks the invoice PAID when the credit note covers the full due amount', async () => {
      getSalesInvoiceRepo.mockResolvedValueOnce({
        id: 'ci000000000000000000000001',
        customerId: 'cus000000000000000000000001',
        invoiceStatus: 'ISSUED',
        paymentStatus: 'UNPAID',
        grandTotal: 150,
        paidAmount: 0,
        dueAmount: 150,
      })
      await createCreditNote({ invoiceId: 'ci000000000000000000000001', amount: 150, reason: 'Settlement' }, 7)
      expect(salesInvoiceUpdate).toHaveBeenCalledWith({
        where: { id: 'ci000000000000000000000001' },
        data: { dueAmount: 0, paymentStatus: 'PAID' },
      })
    })

    test('rejects a credit note for a cancelled invoice', async () => {
      getSalesInvoiceRepo.mockResolvedValueOnce({
        id: 'ci000000000000000000000001',
        customerId: 'cus000000000000000000000001',
        invoiceStatus: 'CANCELLED',
        dueAmount: 500,
      })
      await expect(createCreditNote({ invoiceId: 'ci000000000000000000000001', amount: 100, reason: 'x' })).rejects.toMatchObject({
        statusCode: 409,
        code: 'INVALID_STATE_TRANSITION',
      })
      expect(prismaMock.$transaction).not.toHaveBeenCalled()
      expect(emitSpy).not.toHaveBeenCalled()
    })

    test('rejects a non-positive amount', async () => {
      await expect(createCreditNote({ invoiceId: 'ci000000000000000000000001', amount: 0, reason: 'x' })).rejects.toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      })
      expect(prismaMock.$transaction).not.toHaveBeenCalled()
    })

    test('rejects an amount greater than the outstanding due', async () => {
      getSalesInvoiceRepo.mockResolvedValueOnce({
        id: 'ci000000000000000000000001',
        customerId: 'cus000000000000000000000001',
        invoiceStatus: 'ISSUED',
        dueAmount: 100,
      })
      await expect(createCreditNote({ invoiceId: 'ci000000000000000000000001', amount: 200, reason: 'x' })).rejects.toMatchObject({
        statusCode: 409,
        code: 'CONFLICT',
      })
      expect(prismaMock.$transaction).not.toHaveBeenCalled()
    })

    test('propagates NOT_FOUND when the invoice does not exist', async () => {
      getSalesInvoiceRepo.mockRejectedValueOnce(
        Object.assign(new Error('missing'), { statusCode: 404, code: 'NOT_FOUND' })
      )
      await expect(createCreditNote({ invoiceId: 'missing', amount: 100, reason: 'x' })).rejects.toMatchObject({
        statusCode: 404,
        code: 'NOT_FOUND',
      })
    })
  })

  describe('detectOverdueInvoices', () => {
    test('detects overdue invoices, emits sales.invoice.overdue for each and returns them', async () => {
      const overdue = [
        {
          id: 'ci000000000000000000000001',
          customerId: 'cus000000000000000000000001',
          dueDate: new Date('2026-06-10T00:00:00.000Z'),
          paymentStatus: 'UNPAID',
          invoiceStatus: 'ISSUED',
          customer: { id: 'cus000000000000000000000001' },
        },
      ]
      salesInvoiceFindMany.mockResolvedValueOnce(overdue)

      const result = await detectOverdueInvoices(now)

      expect(salesInvoiceFindMany).toHaveBeenCalledWith({
        where: {
          dueDate: { lt: now },
          invoiceStatus: { not: 'CANCELLED' },
          paymentStatus: { not: 'PAID' },
        },
        include: { customer: true },
        orderBy: { dueDate: 'asc' },
      })
      expect(result).toEqual(overdue)
      expect(emitSpy).toHaveBeenCalledTimes(1)
      expect(emitSpy).toHaveBeenCalledWith('sales.invoice.overdue', {
        invoice: overdue[0],
        dueDate: overdue[0].dueDate,
        daysOverdue: 2,
      })
    })

    test('excludes paid, cancelled and future-due invoices', async () => {
      salesInvoiceFindMany.mockResolvedValueOnce([])

      const result = await detectOverdueInvoices(now)

      expect(salesInvoiceFindMany).toHaveBeenCalledWith({
        where: {
          dueDate: { lt: now },
          invoiceStatus: { not: 'CANCELLED' },
          paymentStatus: { not: 'PAID' },
        },
        include: { customer: true },
        orderBy: { dueDate: 'asc' },
      })
      expect(result).toEqual([])
      expect(emitSpy).not.toHaveBeenCalled()
    })
  })
})
