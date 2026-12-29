import { AppError } from '../../../src/core/errors'

/* ------------------------------------------------------------------ */
/*  Prisma model mocks                                                */
/* ------------------------------------------------------------------ */

const customerCreate = jest.fn()
const customerFindUnique = jest.fn()
const customerFindMany = jest.fn()
const customerUpdate = jest.fn()
const customerCount = jest.fn()
const customerLedgerEntryCreate = jest.fn()
const customerLedgerEntryFindFirst = jest.fn()

const salesOrderCreate = jest.fn()
const salesOrderFindUnique = jest.fn()
const salesOrderFindMany = jest.fn()
const salesOrderUpdate = jest.fn()
const salesOrderItemCreate = jest.fn()
const salesOrderItemCreateMany = jest.fn()
const salesOrderItemFindMany = jest.fn()

const salesInvoiceCreate = jest.fn()
const salesInvoiceFindUnique = jest.fn()
const salesInvoiceFindMany = jest.fn()
const salesInvoiceUpdate = jest.fn()
const salesInvoiceItemCreate = jest.fn()
const salesInvoiceItemCreateMany = jest.fn()
const salesInvoiceItemFindMany = jest.fn()

const salesInvoicePaymentCreate = jest.fn()
const salesInvoicePaymentFindUnique = jest.fn()
const salesInvoicePaymentFindFirst = jest.fn()
const salesInvoicePaymentFindMany = jest.fn()
const salesInvoicePaymentUpdate = jest.fn()
const salesInvoicePaymentDelete = jest.fn()
const salesInvoicePaymentAggregate = jest.fn()

const documentSequenceUpsert = jest.fn()
const finishedGoodProductFindMany = jest.fn()

const tx = {
  customer: {
    create: customerCreate,
    findUnique: customerFindUnique,
    findMany: customerFindMany,
    update: customerUpdate,
    count: customerCount,
  },
  customerLedgerEntry: {
    create: customerLedgerEntryCreate,
    findFirst: customerLedgerEntryFindFirst,
  },
  salesOrder: {
    create: salesOrderCreate,
    findUnique: salesOrderFindUnique,
    findMany: salesOrderFindMany,
    update: salesOrderUpdate,
  },
  salesOrderItem: {
    create: salesOrderItemCreate,
    createMany: salesOrderItemCreateMany,
    findMany: salesOrderItemFindMany,
  },
  salesInvoice: {
    create: salesInvoiceCreate,
    findUnique: salesInvoiceFindUnique,
    findMany: salesInvoiceFindMany,
    update: salesInvoiceUpdate,
  },
  salesInvoiceItem: {
    create: salesInvoiceItemCreate,
    createMany: salesInvoiceItemCreateMany,
    findMany: salesInvoiceItemFindMany,
  },
  salesInvoicePayment: {
    create: salesInvoicePaymentCreate,
    findUnique: salesInvoicePaymentFindUnique,
    findFirst: salesInvoicePaymentFindFirst,
    findMany: salesInvoicePaymentFindMany,
    update: salesInvoicePaymentUpdate,
    delete: salesInvoicePaymentDelete,
    aggregate: salesInvoicePaymentAggregate,
  },
  documentSequence: {
    upsert: documentSequenceUpsert,
  },
  finishedGoodProduct: {
    findMany: finishedGoodProductFindMany,
  },
}

jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => {
    const instance: any = {
      $transaction: jest.fn().mockImplementation(async (callback: (tx: any) => unknown) =>
        callback(tx))
    }
    Object.assign(instance, tx)
    return instance
  }),
}))

/* ------------------------------------------------------------------ */
/*  Repository imports                                                */
/* ------------------------------------------------------------------ */

import {
  createCustomer,
  getCustomer,
  listCustomers,
  updateCustomer,
  softDeleteCustomer,
  countCustomers,
  type CustomerCreateInput,
} from '../repositories/customerRepository'
import {
  createSalesOrder,
  getSalesOrder,
  listSalesOrders,
  updateSalesOrder,
  cancelSalesOrder,
  countSalesOrders,
} from '../repositories/salesOrderRepository'
import {
  createSalesInvoice,
  getSalesInvoice,
  listSalesInvoices,
  cancelSalesInvoice,
} from '../repositories/salesInvoiceRepository'
import {
  createSalesInvoiceItems,
  listSalesInvoiceItems,
} from '../repositories/salesInvoiceItemRepository'
import {
  recordSalesInvoicePayment,
  updateSalesInvoicePayment,
  deleteSalesInvoicePayment,
  listSalesInvoicePayments,
} from '../repositories/salesInvoicePaymentRepository'

const resetMocks = () => {
  customerCreate.mockReset()
  customerFindUnique.mockReset()
  customerFindMany.mockReset()
  customerUpdate.mockReset()
  customerCount.mockReset()
  customerLedgerEntryCreate.mockReset()
  customerLedgerEntryFindFirst.mockReset()
  salesOrderCreate.mockReset()
  salesOrderFindUnique.mockReset()
  salesOrderFindMany.mockReset()
  salesOrderUpdate.mockReset()
  salesOrderItemCreate.mockReset()
  salesOrderItemCreateMany.mockReset()
  salesOrderItemFindMany.mockReset()
  salesInvoiceCreate.mockReset()
  salesInvoiceFindUnique.mockReset()
  salesInvoiceFindMany.mockReset()
  salesInvoiceUpdate.mockReset()
  salesInvoiceItemCreate.mockReset()
  salesInvoiceItemCreateMany.mockReset()
  salesInvoiceItemFindMany.mockReset()
  salesInvoicePaymentCreate.mockReset()
  salesInvoicePaymentFindUnique.mockReset()
  salesInvoicePaymentFindFirst.mockReset()
  salesInvoicePaymentFindMany.mockReset()
  salesInvoicePaymentUpdate.mockReset()
  salesInvoicePaymentDelete.mockReset()
  salesInvoicePaymentAggregate.mockReset()
  documentSequenceUpsert.mockReset()
  finishedGoodProductFindMany.mockReset()
}

beforeEach(() => {
  resetMocks()
})

const now = new Date('2026-06-12T00:00:00.000Z')

describe('customerRepository', () => {
  test('createCustomer trims name, creates customer and opens a ledger entry when openingBalance > 0', async () => {
    const created = { id: 'cus_1', customerNumber: 'CUS-001', customerName: 'Acme', openingBalance: 500 }
    customerCreate.mockResolvedValueOnce(created)
    customerLedgerEntryCreate.mockResolvedValueOnce({ id: 'led_1' })

    const result = await createCustomer({
      customerName: '  Acme  ',
      customerNumber: 'CUS-001',
      phone: '555-0100',
      openingBalance: 500,
      createdBy: 7,
    } as CustomerCreateInput)

    expect(customerCreate).toHaveBeenCalledWith({
      data: {
        customerName: 'Acme',
        customerNumber: 'CUS-001',
        phone: '555-0100',
        email: null,
        address: null,
        panVatNumber: null,
        customerType: null,
        notes: null,
        openingBalance: 500,
        createdBy: 7,
        updatedBy: 7,
      },
    })
    expect(customerLedgerEntryCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        customerId: 'cus_1',
        entryType: 'OPENING_BALANCE',
        debit: 500,
        credit: 0,
        createdBy: 7,
      }),
    })
    expect(result).toBe(created)
  })

  test('createCustomer skips ledger entry when openingBalance is 0', async () => {
    const created = { id: 'cus_1', customerName: 'Acme', openingBalance: 0 }
    customerCreate.mockResolvedValueOnce(created)

    await createCustomer({ customerName: 'Acme', openingBalance: 0 } as CustomerCreateInput)

    expect(customerLedgerEntryCreate).not.toHaveBeenCalled()
  })

  test('getCustomer returns customer with relations', async () => {
    const customer = { id: 'cus_1', customerName: 'Acme', salesInvoices: [], salesOrders: [], ledgerEntries: [] }
    customerFindUnique.mockResolvedValueOnce(customer)

    const result = await getCustomer('cus_1')

    expect(customerFindUnique).toHaveBeenCalledWith({
      where: { id: 'cus_1' },
      include: { salesInvoices: true, salesOrders: true, ledgerEntries: true },
    })
    expect(result).toBe(customer)
  })

  test('getCustomer throws NOT_FOUND when missing', async () => {
    customerFindUnique.mockResolvedValueOnce(null)
    await expect(getCustomer('missing')).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'Customer not found',
    })
  })

  test('listCustomers applies search, pagination and ordering', async () => {
    customerFindMany.mockResolvedValueOnce([])
    await listCustomers({ skip: 0, take: 10, search: 'acme' })
    expect(customerFindMany).toHaveBeenCalledWith({
      where: { customerName: { contains: 'acme', mode: 'insensitive' } },
      skip: 0,
      take: 10,
      orderBy: { customerName: 'asc' },
    })
  })

  test('updateCustomer applies changes and trims name', async () => {
    const updated = { id: 'cus_1', customerName: 'Acme Global' }
    customerUpdate.mockResolvedValueOnce(updated)
    const result = await updateCustomer('cus_1', { customerName: '  Acme Global  ', phone: '555-0200' })
    expect(customerUpdate).toHaveBeenCalledWith({
      where: { id: 'cus_1' },
      data: { customerName: 'Acme Global', phone: '555-0200' },
    })
    expect(result).toEqual(updated)
  })

  test('updateCustomer throws NOT_FOUND on P2025', async () => {
    customerUpdate.mockRejectedValueOnce(Object.assign(new Error('Not found'), { code: 'P2025' }))
    await expect(updateCustomer('missing', { customerName: 'X' })).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
    })
  })

  test('softDeleteCustomer sets deletedAt', async () => {
    customerUpdate.mockResolvedValueOnce({ id: 'cus_1', deletedAt: now })
    const result = await softDeleteCustomer('cus_1')
    const [options] = customerUpdate.mock.calls[0]
    expect(options.where).toEqual({ id: 'cus_1' })
    expect(options.data.deletedAt).toEqual(expect.any(Date))
    expect(result).toEqual({ id: 'cus_1', deletedAt: now })
  })

  test('countCustomers applies search filter', async () => {
    customerCount.mockResolvedValueOnce(2)
    const total = await countCustomers({ search: 'acme' })
    expect(customerCount).toHaveBeenCalledWith({
      where: { customerName: { contains: 'acme', mode: 'insensitive' } },
    })
    expect(total).toBe(2)
  })
})

describe('salesOrderRepository', () => {
  test('createSalesOrder creates order, items and computes totals', async () => {
    const order = {
      id: 'so_1',
      orderNumber: 'SO-00001',
      customerId: 'cus_1',
      subtotal: 200,
      discountAmount: 20,
      taxAmount: 18,
      grandTotal: 198,
    }
    salesOrderCreate.mockResolvedValueOnce(order)
    salesOrderItemCreateMany.mockResolvedValueOnce({ count: 2 })

    const result = await createSalesOrder(
      {
        customerId: 'cus_1',
        orderDate: now,
        notes: 'Web order',
        items: [
          { productId: 'prod_1', quantity: 1, unitPrice: 100, discountAmount: 5, taxAmount: 9 },
          { productId: 'prod_2', quantity: 1, unitPrice: 100, discountAmount: 15, taxAmount: 9 },
        ],
        createdBy: 7,
      },
      7
    )

    expect(salesOrderCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        customerId: 'cus_1',
        orderDate: now,
        notes: 'Web order',
        subtotal: 200,
        discountAmount: 20,
        taxAmount: 18,
        grandTotal: 198,
        createdBy: 7,
        updatedBy: 7,
      }),
    })
    expect(salesOrderItemCreateMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({ salesOrderId: 'so_1', productId: 'prod_1', quantity: 1, lineTotal: 104 }),
        expect.objectContaining({ salesOrderId: 'so_1', productId: 'prod_2', quantity: 1, lineTotal: 94 }),
      ]),
    })
    expect(result).toEqual(order)
  })

  test('getSalesOrder throws NOT_FOUND when missing (P2025)', async () => {
    salesOrderFindUnique.mockResolvedValueOnce(null)
    await expect(getSalesOrder('missing')).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
    })
  })

  test('listSalesOrders filters by customer and paginates', async () => {
    salesOrderFindMany.mockResolvedValueOnce([])
    await listSalesOrders({ customerId: 'cus_1', skip: 0, take: 20 })
    expect(salesOrderFindMany).toHaveBeenCalledWith({
      where: { customerId: 'cus_1' },
      skip: 0,
      take: 20,
      orderBy: { orderDate: 'desc' },
      include: expect.any(Object),
    })
  })

  test('cancelSalesOrder sets status CANCELLED with reason and timestamps', async () => {
    salesOrderFindUnique.mockResolvedValueOnce({ id: 'so_1', customerId: 'cus_1', status: 'DRAFT', items: [] })
    salesOrderUpdate.mockResolvedValueOnce({ id: 'so_1', status: 'CANCELLED' })
    await cancelSalesOrder('so_1', 'Customer cancelled', 7)
    expect(salesOrderUpdate).toHaveBeenCalledWith({
      where: { id: 'so_1' },
      data: {
        status: 'CANCELLED',
        cancelledBy: 7,
        cancelledAt: expect.any(Date),
        cancellationReason: 'Customer cancelled',
      },
    })
  })
})

describe('salesInvoiceRepository', () => {
  test('createSalesInvoice creates invoice, items and a SALES_INVOICE ledger entry (debit = grandTotal)', async () => {
    documentSequenceUpsert.mockResolvedValueOnce({ key: 'sales_invoice:2026', nextNumber: 1 })
    const invoice = {
      id: 'inv_1',
      invoiceNumber: 'INV-2026-00001',
      customerId: 'cus_1',
      grandTotal: 113,
    }
    salesInvoiceCreate.mockResolvedValueOnce(invoice)
    salesInvoiceItemCreateMany.mockResolvedValueOnce({ count: 1 })
    customerLedgerEntryCreate.mockResolvedValueOnce({ id: 'led_inv' })

    const result = await createSalesInvoice(
      {
        customerId: 'cus_1',
        invoiceDate: now,
        dueDate: now,
        discountAmount: 0,
        taxableAmount: 100,
        nonTaxableAmount: 0,
        taxAmount: 13,
        createdBy: 7,
      },
      [
        {
          productId: 'prod_1',
          productCode: 'FG-001',
          productName: 'Finished Good 1',
          quantity: 1,
          unitPrice: 100,
          discountAmount: 0,
          taxableAmount: 100,
          taxAmount: 13,
          costPrice: 40,
          profitAmount: 73,
          warehouseId: null,
        },
      ],
      7
    )

    expect(salesInvoiceCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        customerId: 'cus_1',
        invoiceNumber: 'INV-2026-00001',
        grandTotal: 113,
        createdBy: 7,
        updatedBy: 7,
      }),
    })
    expect(salesInvoiceItemCreateMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({ invoiceId: 'inv_1', productId: 'prod_1', lineTotal: 113 }),
      ]),
    })
    expect(customerLedgerEntryCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        customerId: 'cus_1',
        entryType: 'SALES_INVOICE',
        referenceType: 'sales_invoice',
        referenceId: 'inv_1',
        debit: 113,
        credit: 0,
        createdBy: 7,
      }),
    })
    expect(result.invoiceNumber).toBe('INV-2026-00001')
  })

  test('getSalesInvoice throws NOT_FOUND when missing', async () => {
    salesInvoiceFindUnique.mockResolvedValueOnce(null)
    await expect(getSalesInvoice('missing')).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'Sales invoice not found',
    })
  })

  test('listSalesInvoices paginates and filters', async () => {
    salesInvoiceFindMany.mockResolvedValueOnce([])
    await listSalesInvoices({ customerId: 'cus_1', page: 1, pageSize: 20 })
    expect(salesInvoiceFindMany).toHaveBeenCalledWith({
      where: { customerId: 'cus_1' },
      skip: 0,
      take: 20,
      orderBy: { createdAt: 'desc' },
      include: expect.any(Object),
    })
  })

  test('cancelSalesInvoice sets status CANCELLED', async () => {
    salesInvoiceFindUnique.mockResolvedValueOnce({
      id: 'inv_1',
      customerId: 'cus_1',
      invoiceStatus: 'ISSUED',
      items: [],
    })
    salesInvoiceUpdate.mockResolvedValueOnce({ id: 'inv_1', invoiceStatus: 'CANCELLED' })
    await cancelSalesInvoice('inv_1', 'Duplicate', 7)
    expect(salesInvoiceUpdate).toHaveBeenCalledWith({
      where: { id: 'inv_1' },
      data: {
        invoiceStatus: 'CANCELLED',
        cancelledBy: 7,
        cancelledAt: expect.any(Date),
        cancellationReason: 'Duplicate',
      },
    })
  })
})

describe('salesInvoiceItemRepository', () => {
  test('createSalesInvoiceItems creates many items linked to the invoice', async () => {
    salesInvoiceItemCreateMany.mockResolvedValueOnce({ count: 2 })
    const items = [
      { invoiceId: 'inv_1', productId: 'prod_1', quantity: 1, unitPrice: 100, lineTotal: 100 },
      { invoiceId: 'inv_1', productId: 'prod_2', quantity: 2, unitPrice: 50, lineTotal: 100 },
    ]
    const result = await createSalesInvoiceItems('inv_1', items)
    expect(salesInvoiceItemCreateMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({ invoiceId: 'inv_1', productId: 'prod_1', lineTotal: 100 }),
        expect.objectContaining({ invoiceId: 'inv_1', productId: 'prod_2', lineTotal: 100 }),
      ]),
    })
    expect(result).toEqual({ count: 2 })
  })

  test('listSalesInvoiceItems returns items for an invoice ordered by createdAt', async () => {
    salesInvoiceFindUnique.mockResolvedValueOnce({ id: 'inv_1' })
    salesInvoiceItemFindMany.mockResolvedValueOnce([])
    await listSalesInvoiceItems('inv_1')
    expect(salesInvoiceItemFindMany).toHaveBeenCalledWith({
      where: { invoiceId: 'inv_1' },
      orderBy: { createdAt: 'asc' },
    })
  })
})

describe('salesInvoicePaymentRepository', () => {
  test('recordSalesInvoicePayment creates payment, refreshes totals and appends PAYMENT_RECEIVED ledger entry (credit = amount)', async () => {
    salesInvoiceFindUnique.mockResolvedValueOnce({
      id: 'inv_1',
      customerId: 'cus_1',
      invoiceStatus: 'ISSUED',
      fiscalYear: '2026',
      invoiceDate: now,
      grandTotal: 500,
      paidAmount: 0,
      dueAmount: 500,
      payments: [],
    })
    documentSequenceUpsert.mockResolvedValueOnce({ key: 'payment:2026', nextNumber: 1 })
    salesInvoicePaymentCreate.mockResolvedValueOnce({ id: 'pay_1', paymentNumber: 'PAY-2026-00001' })
    salesInvoicePaymentFindFirst.mockResolvedValueOnce({
      id: 'pay_1',
      paymentNumber: 'PAY-2026-00001',
      paymentDate: now,
    })
    salesInvoicePaymentAggregate.mockResolvedValueOnce({ _sum: { amount: 200 } })
    salesInvoiceUpdate.mockResolvedValueOnce({ id: 'inv_1' })
    customerLedgerEntryCreate.mockResolvedValueOnce({ id: 'led_pay' })

    const result = await recordSalesInvoicePayment('inv_1', {
      amount: 200,
      paymentMethod: 'cash',
      paymentDate: now,
      note: 'Partial',
    }, 7)

    expect(salesInvoicePaymentCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        invoiceId: 'inv_1',
        paymentNumber: 'PAY-2026-00001',
        amount: 200,
        paymentMethod: 'cash',
        receivedBy: 7,
      }),
    })
    expect(salesInvoiceUpdate).toHaveBeenCalledWith({
      where: { id: 'inv_1' },
      data: expect.objectContaining({
        paidAmount: 200,
        dueAmount: 300,
        paymentStatus: 'PARTIAL',
      }),
    })
    expect(customerLedgerEntryCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        customerId: 'cus_1',
        entryType: 'PAYMENT_RECEIVED',
        referenceType: 'sales_invoice_payment',
        referenceId: 'pay_1',
        debit: 0,
        credit: 200,
        createdBy: 7,
      }),
    })
    expect(result.paidAmount).toBe(200)
  })

  test('recordSalesInvoicePayment rejects payment exceeding due amount', async () => {
    salesInvoiceFindUnique.mockResolvedValueOnce({
      id: 'inv_1',
      customerId: 'cus_1',
      invoiceStatus: 'ISSUED',
      grandTotal: 500,
      paidAmount: 400,
      dueAmount: 100,
    })
    await expect(
      recordSalesInvoicePayment('inv_1', { amount: 200, paymentMethod: 'cash' }, 7)
    ).rejects.toMatchObject({ statusCode: 400, code: 'PAYMENT_EXCEEDS_DUE' })
  })

  test('updateSalesInvoicePayment updates payment, replaces ledger entry and refreshes totals', async () => {
    salesInvoiceFindUnique.mockResolvedValueOnce({
      id: 'inv_1',
      customerId: 'cus_1',
      invoiceStatus: 'ISSUED',
      grandTotal: 500,
      paidAmount: 200,
      dueAmount: 300,
      payments: [],
    })
    salesInvoicePaymentFindFirst.mockResolvedValueOnce({
      id: 'pay_1',
      invoiceId: 'inv_1',
      paymentNumber: 'PAY-001',
      amount: 200,
      paymentDate: now,
      receivedBy: 3,
    })
    salesInvoicePaymentUpdate.mockResolvedValueOnce({ id: 'pay_1', amount: 250 })
    salesInvoicePaymentAggregate.mockResolvedValueOnce({ _sum: { amount: 250 } })
    salesInvoiceUpdate.mockResolvedValueOnce({ id: 'inv_1' })
    customerLedgerEntryCreate.mockResolvedValueOnce({ id: 'led_upd' })

    await updateSalesInvoicePayment('inv_1', 'pay_1', { amount: 250, paymentMethod: 'bank' }, 9)

    expect(salesInvoicePaymentUpdate).toHaveBeenCalledWith({
      where: { id: 'pay_1' },
      data: expect.objectContaining({ amount: 250, paymentMethod: 'bank', receivedBy: 9 }),
    })
    expect(customerLedgerEntryCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        customerId: 'cus_1',
        entryType: 'PAYMENT_RECEIVED',
        referenceType: 'sales_invoice_payment',
        referenceId: 'pay_1',
        credit: 250,
      }),
    })
    expect(salesInvoiceUpdate).toHaveBeenCalledWith({
      where: { id: 'inv_1' },
      data: expect.objectContaining({ paidAmount: 250, dueAmount: 250, paymentStatus: 'PARTIAL' }),
    })
  })

  test('deleteSalesInvoicePayment removes payment and ledger entry and refreshes totals', async () => {
    salesInvoiceFindUnique.mockResolvedValueOnce({
      id: 'inv_1',
      customerId: 'cus_1',
      invoiceStatus: 'ISSUED',
      grandTotal: 500,
      paidAmount: 200,
      dueAmount: 300,
      payments: [],
    })
    salesInvoicePaymentFindFirst.mockResolvedValueOnce({
      id: 'pay_1',
      invoiceId: 'inv_1',
      paymentNumber: 'PAY-001',
      amount: 200,
      paymentDate: now,
      receivedBy: 3,
    })
    salesInvoicePaymentDelete.mockResolvedValueOnce({ id: 'pay_1' })
    salesInvoicePaymentAggregate.mockResolvedValueOnce({ _sum: { amount: 0 } })
    salesInvoiceUpdate.mockResolvedValueOnce({ id: 'inv_1' })
    customerLedgerEntryCreate.mockResolvedValueOnce({ id: 'led_rem' })

    await deleteSalesInvoicePayment('inv_1', 'pay_1')

    expect(salesInvoicePaymentDelete).toHaveBeenCalledWith({ where: { id: 'pay_1' } })
    expect(customerLedgerEntryCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        customerId: 'cus_1',
        entryType: 'PAYMENT_RECEIVED',
        referenceType: 'sales_invoice_payment',
        referenceId: 'pay_1',
        debit: 200,
        credit: 0,
      }),
    })
    expect(salesInvoiceUpdate).toHaveBeenCalledWith({
      where: { id: 'inv_1' },
      data: expect.objectContaining({ paidAmount: 0, dueAmount: 500, paymentStatus: 'UNPAID' }),
    })
  })

  test('listSalesInvoicePayments returns payments for an invoice ordered by paymentDate desc', async () => {
    salesInvoiceFindUnique.mockResolvedValueOnce({ id: 'inv_1' })
    salesInvoicePaymentFindMany.mockResolvedValueOnce([])
    await listSalesInvoicePayments('inv_1')
    expect(salesInvoicePaymentFindMany).toHaveBeenCalledWith({
      where: { invoiceId: 'inv_1' },
      orderBy: { paymentDate: 'desc' },
    })
  })
})
