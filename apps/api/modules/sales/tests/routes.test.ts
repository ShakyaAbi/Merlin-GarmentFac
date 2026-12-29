import express from 'express'
import request from 'supertest'
import { AppError } from '../../../src/core/errors'
import { errorHandler } from '../../../src/middleware/errorHandler'

/* ------------------------------------------------------------------ */
/*  Mocks (hoisted by ts-jest above the imports)                      */
/* ------------------------------------------------------------------ */

// --- customerService ------------------------------------------------
const createCustomerMock = jest.fn()
const getCustomerMock = jest.fn()
const listCustomersMock = jest.fn()
const updateCustomerMock = jest.fn()
const deleteCustomerMock = jest.fn()

jest.mock('../services/customerService', () => ({
  createCustomer: createCustomerMock,
  getCustomer: getCustomerMock,
  listCustomers: listCustomersMock,
  updateCustomer: updateCustomerMock,
  deleteCustomer: deleteCustomerMock,
}))

// --- salesOrderService ----------------------------------------------
const listSalesOrdersMock = jest.fn()
const getSalesOrderMock = jest.fn()
const createSalesOrderMock = jest.fn()
const updateSalesOrderMock = jest.fn()
const confirmSalesOrderMock = jest.fn()
const fulfillSalesOrderMock = jest.fn()
const cancelSalesOrderMock = jest.fn()
const createSalesInvoiceFromOrderMock = jest.fn()

jest.mock('../services/salesOrderService', () => ({
  listSalesOrders: listSalesOrdersMock,
  getSalesOrder: getSalesOrderMock,
  createSalesOrder: createSalesOrderMock,
  updateSalesOrder: updateSalesOrderMock,
  confirmSalesOrder: confirmSalesOrderMock,
  fulfillSalesOrder: fulfillSalesOrderMock,
  cancelSalesOrder: cancelSalesOrderMock,
  createSalesInvoiceFromOrder: createSalesInvoiceFromOrderMock,
}))

// --- salesInvoiceService --------------------------------------------
const listSalesInvoicesMock = jest.fn()
const getSalesInvoiceMock = jest.fn()
const createSalesInvoiceMock = jest.fn()
const issueSalesInvoiceMock = jest.fn()
const cancelSalesInvoiceMock = jest.fn()
const applySalesInvoicePaymentMock = jest.fn()
const createCreditNoteMock = jest.fn()

jest.mock('../services/salesInvoiceService', () => ({
  listSalesInvoices: listSalesInvoicesMock,
  getSalesInvoice: getSalesInvoiceMock,
  createSalesInvoice: createSalesInvoiceMock,
  issueSalesInvoice: issueSalesInvoiceMock,
  cancelSalesInvoice: cancelSalesInvoiceMock,
  applySalesInvoicePayment: applySalesInvoicePaymentMock,
  createCreditNote: createCreditNoteMock,
  createSalesInvoiceFromOrder: createSalesInvoiceFromOrderMock,
}))

// --- salesInvoicePaymentRepository ----------------------------------
const listSalesInvoicePaymentsMock = jest.fn()
const updateSalesInvoicePaymentMock = jest.fn()
const deleteSalesInvoicePaymentMock = jest.fn()

jest.mock('../repositories/salesInvoicePaymentRepository', () => ({
  listSalesInvoicePayments: listSalesInvoicePaymentsMock,
  updateSalesInvoicePayment: updateSalesInvoicePaymentMock,
  deleteSalesInvoicePayment: deleteSalesInvoicePaymentMock,
}))

// --- salesOrderRepository (order update is repo-level in this module) --
const updateSalesOrderRepoMock = jest.fn()
jest.mock('../repositories/salesOrderRepository', () => ({
  updateSalesOrder: updateSalesOrderRepoMock,
}))

// --- auth / rbac (bypassed in route tests) --------------------------
jest.mock('../../../src/middleware/auth', () => ({
  authenticate: (_req: unknown, _res: unknown, next: () => void) => next(),
}))
jest.mock('../../../src/middleware/rbac', () => ({
  requireRoles: (..._roles: unknown[]) => (_req: unknown, _res: unknown, next: () => void) => next(),
}))

/* ------------------------------------------------------------------ */
/*  App under test                                                    */
/* ------------------------------------------------------------------ */

import { router } from '../routes'

const app = express()
app.use(express.json({ limit: '1mb' }))
app.use('/api/v1/sales', router)
app.use(errorHandler)

const CUSTOMER_ID = 'cus000000000000000000000001'
const ORDER_ID = 'co000000000000000000000001'
const INVOICE_ID = 'ci000000000000000000000001'
const PAYMENT_ID = 'cc000000000000000000000001'

const resetAll = () => {
  createCustomerMock.mockReset()
  getCustomerMock.mockReset()
  listCustomersMock.mockReset()
  updateCustomerMock.mockReset()
  deleteCustomerMock.mockReset()
  listSalesOrdersMock.mockReset()
  updateSalesOrderRepoMock.mockReset()
  getSalesOrderMock.mockReset()
  createSalesOrderMock.mockReset()
  updateSalesOrderMock.mockReset()
  confirmSalesOrderMock.mockReset()
  fulfillSalesOrderMock.mockReset()
  cancelSalesOrderMock.mockReset()
  createSalesInvoiceFromOrderMock.mockReset()
  listSalesInvoicesMock.mockReset()
  getSalesInvoiceMock.mockReset()
  createSalesInvoiceMock.mockReset()
  issueSalesInvoiceMock.mockReset()
  cancelSalesInvoiceMock.mockReset()
  applySalesInvoicePaymentMock.mockReset()
  createCreditNoteMock.mockReset()
  listSalesInvoicePaymentsMock.mockReset()
  updateSalesInvoicePaymentMock.mockReset()
  deleteSalesInvoicePaymentMock.mockReset()
}

beforeEach(() => {
  resetAll()

  listCustomersMock.mockResolvedValue({ data: [], total: 0, page: 1, pageSize: 50, totalPages: 0 })
  getCustomerMock.mockResolvedValue({ id: CUSTOMER_ID, customerName: 'Acme' })
  createCustomerMock.mockResolvedValue({ id: CUSTOMER_ID, customerName: 'Acme' })
  updateCustomerMock.mockResolvedValue({ id: CUSTOMER_ID, customerName: 'Acme' })
  deleteCustomerMock.mockResolvedValue({ id: CUSTOMER_ID, deletedAt: new Date() })

  listSalesOrdersMock.mockResolvedValue({ data: [], total: 0, page: 1, pageSize: 50, totalPages: 0 })
  getSalesOrderMock.mockResolvedValue({ id: ORDER_ID, customerId: CUSTOMER_ID, status: 'DRAFT' })
  createSalesOrderMock.mockResolvedValue({ id: ORDER_ID, customerId: CUSTOMER_ID, status: 'DRAFT' })
  updateSalesOrderRepoMock.mockResolvedValue({ id: ORDER_ID, status: 'CONFIRMED' })
  confirmSalesOrderMock.mockResolvedValue({ id: ORDER_ID, status: 'CONFIRMED' })
  fulfillSalesOrderMock.mockResolvedValue({ id: ORDER_ID, status: 'FULFILLED' })
  cancelSalesOrderMock.mockResolvedValue({ id: ORDER_ID, status: 'CANCELLED' })
  createSalesInvoiceFromOrderMock.mockResolvedValue({ id: INVOICE_ID, invoiceNumber: 'INV-2026-00001' })

  listSalesInvoicesMock.mockResolvedValue({ data: [], total: 0, page: 1, pageSize: 50, totalPages: 0 })
  getSalesInvoiceMock.mockResolvedValue({
    id: INVOICE_ID,
    invoiceNumber: 'INV-2026-00001',
    customerId: CUSTOMER_ID,
    invoiceStatus: 'DRAFT',
    paymentStatus: 'UNPAID',
  })
  createSalesInvoiceMock.mockResolvedValue({ id: INVOICE_ID, invoiceNumber: 'INV-2026-00001' })
  issueSalesInvoiceMock.mockResolvedValue({ id: INVOICE_ID, invoiceStatus: 'ISSUED' })
  cancelSalesInvoiceMock.mockResolvedValue({ id: INVOICE_ID, invoiceStatus: 'CANCELLED' })
  applySalesInvoicePaymentMock.mockResolvedValue({
    id: INVOICE_ID,
    paidAmount: 150,
    dueAmount: 350,
    paymentStatus: 'PARTIAL',
  })
  createCreditNoteMock.mockResolvedValue({
    creditNote: { invoiceId: INVOICE_ID, amount: 100, reason: 'Damaged goods', createdBy: undefined },
    invoice: { id: INVOICE_ID },
  })

  listSalesInvoicePaymentsMock.mockResolvedValue([])
  updateSalesInvoicePaymentMock.mockResolvedValue({ id: PAYMENT_ID, invoiceId: INVOICE_ID, amount: 200 })
  deleteSalesInvoicePaymentMock.mockResolvedValue({ id: INVOICE_ID, paidAmount: 0, dueAmount: 500, paymentStatus: 'UNPAID' })
})

describe('customers', () => {
  test('GET /customers lists customers with pagination and search', async () => {
    listCustomersMock.mockResolvedValue({
      data: [{ id: CUSTOMER_ID, customerName: 'Acme' }],
      total: 1,
      page: 2,
      pageSize: 10,
      totalPages: 1,
    })

    const res = await request(app).get('/api/v1/sales/customers?page=2&pageSize=10&search=acme')

    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      data: [{ id: CUSTOMER_ID, customerName: 'Acme' }],
      total: 1,
      page: 2,
      pageSize: 10,
      totalPages: 1,
    })
    expect(listCustomersMock).toHaveBeenCalledWith({ page: 2, pageSize: 10, search: 'acme' })
  })

  test('GET /customers/:id returns the customer', async () => {
    const res = await request(app).get(`/api/v1/sales/customers/${CUSTOMER_ID}`)

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ id: CUSTOMER_ID, customerName: 'Acme' })
    expect(getCustomerMock).toHaveBeenCalledWith(CUSTOMER_ID)
  })

  test('GET /customers/:id returns 404 when the customer is missing', async () => {
    getCustomerMock.mockRejectedValueOnce(new AppError(404, 'NOT_FOUND', 'Customer not found'))

    const res = await request(app).get(`/api/v1/sales/customers/${CUSTOMER_ID}`)

    expect(res.status).toBe(404)
    expect(res.body).toEqual({ error: { code: 'NOT_FOUND', message: 'Customer not found' } })
  })

  test('GET /customers/:id rejects a non-cuid id', async () => {
    const res = await request(app).get('/api/v1/sales/customers/not-a-cuid')

    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
    expect(getCustomerMock).not.toHaveBeenCalled()
  })

  test('POST /customers creates a customer (201)', async () => {
    createCustomerMock.mockResolvedValueOnce({
      id: CUSTOMER_ID,
      customerName: 'Acme',
      customerNumber: 'CUS-001',
    })

    const res = await request(app)
      .post('/api/v1/sales/customers')
      .send({ customerName: 'Acme', customerNumber: 'CUS-001', openingBalance: 0 })

    expect(res.status).toBe(201)
    expect(res.body).toEqual({ id: CUSTOMER_ID, customerName: 'Acme', customerNumber: 'CUS-001' })
    expect(createCustomerMock).toHaveBeenCalledWith(
      { customerName: 'Acme', customerNumber: 'CUS-001', openingBalance: 0 },
      undefined
    )
  })

  test('POST /customers returns 400 for invalid input', async () => {
    const res = await request(app).post('/api/v1/sales/customers').send({})

    expect(res.status).toBe(400)
    expect(res.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } })
    expect(createCustomerMock).not.toHaveBeenCalled()
  })

  test('PUT /customers/:id updates the customer', async () => {
    updateCustomerMock.mockResolvedValueOnce({ id: CUSTOMER_ID, customerName: 'Acme Global' })

    const res = await request(app)
      .put(`/api/v1/sales/customers/${CUSTOMER_ID}`)
      .send({ customerName: '  Acme Global  ' })

    expect(res.status).toBe(200)
    expect(updateCustomerMock).toHaveBeenCalledWith(CUSTOMER_ID, { customerName: 'Acme Global' }, undefined)
  })

  test('DELETE /customers/:id soft-deletes and returns 204', async () => {
    const res = await request(app).delete(`/api/v1/sales/customers/${CUSTOMER_ID}`)

    expect(res.status).toBe(204)
    expect(deleteCustomerMock).toHaveBeenCalledWith(CUSTOMER_ID)
  })
})

describe('sales orders', () => {
  test('GET /sales-orders lists orders with filters and pagination', async () => {
    listSalesOrdersMock.mockResolvedValue({ data: [{ id: ORDER_ID }], total: 7, page: 1, pageSize: 20, totalPages: 1 })

    const res = await request(app).get(
      `/api/v1/sales/sales-orders?customerId=${CUSTOMER_ID}&status=CONFIRMED&page=1&pageSize=20`
    )

    expect(res.status).toBe(200)
    expect(listSalesOrdersMock).toHaveBeenCalledWith({
      page: 1,
      pageSize: 20,
      customerId: CUSTOMER_ID,
      status: 'CONFIRMED',
    })
  })

  test('GET /sales-orders/:id returns the order', async () => {
    const res = await request(app).get(`/api/v1/sales/sales-orders/${ORDER_ID}`)

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ id: ORDER_ID, customerId: CUSTOMER_ID, status: 'DRAFT' })
    expect(getSalesOrderMock).toHaveBeenCalledWith(ORDER_ID)
  })

  test('POST /sales-orders creates an order (201)', async () => {
    createSalesOrderMock.mockResolvedValueOnce({ id: ORDER_ID, grandTotal: 198 })

    const res = await request(app)
      .post('/api/v1/sales/sales-orders')
      .send({
        customerId: CUSTOMER_ID,
        notes: 'Web order',
        items: [
          { productId: 'cpr000000000000000000000001', quantity: 1, unitPrice: '100', discountAmount: 5, taxAmount: 9 },
        ],
      })

    expect(res.status).toBe(201)
    expect(createSalesOrderMock).toHaveBeenCalledWith(
      expect.objectContaining({
        customerId: CUSTOMER_ID,
        notes: 'Web order',
        items: expect.arrayContaining([expect.objectContaining({ productId: 'cpr000000000000000000000001', quantity: 1, unitPrice: 100 })]),
      }),
      undefined
    )
  })

  test('POST /sales-orders rejects missing items', async () => {
    const res = await request(app)
      .post('/api/v1/sales/sales-orders')
      .send({ customerId: CUSTOMER_ID, items: [] })

    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
    expect(createSalesOrderMock).not.toHaveBeenCalled()
  })

  test('PATCH /sales-orders/:id updates the order', async () => {
    updateSalesOrderRepoMock.mockResolvedValueOnce({ id: ORDER_ID, status: 'CONFIRMED' })

    const res = await request(app)
      .patch(`/api/v1/sales/sales-orders/${ORDER_ID}`)
      .send({ status: 'CONFIRMED' })

    expect(res.status).toBe(200)
    expect(updateSalesOrderRepoMock).toHaveBeenCalledWith(ORDER_ID, { status: 'CONFIRMED' })
  })

  test('POST /sales-orders/:id/confirm confirms the order', async () => {
    const res = await request(app).post(`/api/v1/sales/sales-orders/${ORDER_ID}/confirm`)

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ id: ORDER_ID, status: 'CONFIRMED' })
    expect(confirmSalesOrderMock).toHaveBeenCalledWith(ORDER_ID, undefined)
  })

  test('POST /sales-orders/:id/fulfill fulfills the order', async () => {
    const res = await request(app).post(`/api/v1/sales/sales-orders/${ORDER_ID}/fulfill`)

    expect(res.status).toBe(200)
    expect(fulfillSalesOrderMock).toHaveBeenCalledWith(ORDER_ID, undefined)
  })

  test('POST /sales-orders/:id/cancel cancels with a reason', async () => {
    cancelSalesOrderMock.mockResolvedValueOnce({ id: ORDER_ID, status: 'CANCELLED' })

    const res = await request(app)
      .post(`/api/v1/sales/sales-orders/${ORDER_ID}/cancel`)
      .send({ reason: 'Customer cancelled' })

    expect(res.status).toBe(200)
    expect(cancelSalesOrderMock).toHaveBeenCalledWith(ORDER_ID, 'Customer cancelled', undefined)
  })

  test('POST /sales-orders/:id/cancel rejects a missing reason', async () => {
    const res = await request(app).post(`/api/v1/sales/sales-orders/${ORDER_ID}/cancel`).send({})

    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
    expect(cancelSalesOrderMock).not.toHaveBeenCalled()
  })

  test('POST /sales-orders/:id/invoice creates an invoice from the order (201)', async () => {
    const res = await request(app)
      .post(`/api/v1/sales/sales-orders/${ORDER_ID}/invoice`)
      .send({ invoiceDate: '2026-06-12T00:00:00.000Z', dueDate: '2026-07-12T00:00:00.000Z' })

    expect(res.status).toBe(201)
    expect(createSalesInvoiceFromOrderMock).toHaveBeenCalledWith(
      ORDER_ID,
      { invoiceDate: '2026-06-12T00:00:00.000Z', dueDate: '2026-07-12T00:00:00.000Z' },
      undefined
    )
  })
})

describe('sales invoices', () => {
  test('GET /sales-invoices lists invoices with pagination', async () => {
    listSalesInvoicesMock.mockResolvedValue({
      data: [{ id: INVOICE_ID }],
      total: 45,
      page: 1,
      pageSize: 20,
      totalPages: 3,
    })

    const res = await request(app).get(`/api/v1/sales/sales-invoices?customerId=${CUSTOMER_ID}&page=1&pageSize=20`)

    expect(res.status).toBe(200)
    expect(listSalesInvoicesMock).toHaveBeenCalledWith({ page: 1, pageSize: 20, customerId: CUSTOMER_ID })
  })

  test('GET /sales-invoices/:id returns the invoice', async () => {
    const res = await request(app).get(`/api/v1/sales/sales-invoices/${INVOICE_ID}`)

    expect(res.status).toBe(200)
    expect(res.body.invoiceNumber).toBe('INV-2026-00001')
    expect(getSalesInvoiceMock).toHaveBeenCalledWith(INVOICE_ID)
  })

  test('POST /sales-invoices creates an invoice (201)', async () => {
    createSalesInvoiceMock.mockResolvedValueOnce({ id: INVOICE_ID, invoiceNumber: 'INV-2026-00002' })

    const res = await request(app)
      .post('/api/v1/sales/sales-invoices')
      .send({
        customerId: CUSTOMER_ID,
        dueDate: '2026-07-12T00:00:00.000Z',
        items: [{ productId: 'cpr000000000000000000000001', quantity: 2, unitPrice: '100', taxAmount: 26 }],
      })

    expect(res.status).toBe(201)
    expect(createSalesInvoiceMock).toHaveBeenCalledWith(
      expect.objectContaining({ customerId: CUSTOMER_ID, dueDate: '2026-07-12T00:00:00.000Z' }),
      undefined
    )
  })

  test('POST /sales-invoices/:id/issue issues the invoice', async () => {
    const res = await request(app).post(`/api/v1/sales/sales-invoices/${INVOICE_ID}/issue`)

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ id: INVOICE_ID, invoiceStatus: 'ISSUED' })
    expect(issueSalesInvoiceMock).toHaveBeenCalledWith(INVOICE_ID, undefined)
  })

  test('POST /sales-invoices/:id/cancel cancels the invoice', async () => {
    const res = await request(app)
      .post(`/api/v1/sales/sales-invoices/${INVOICE_ID}/cancel`)
      .send({ reason: 'Duplicate' })

    expect(res.status).toBe(200)
    expect(cancelSalesInvoiceMock).toHaveBeenCalledWith(INVOICE_ID, 'Duplicate', undefined)
  })

  test('POST /sales-invoices/:id/payments applies a payment (201)', async () => {
    applySalesInvoicePaymentMock.mockResolvedValueOnce({
      id: INVOICE_ID,
      paidAmount: 300,
      dueAmount: 200,
      paymentStatus: 'PARTIAL',
    })

    const res = await request(app)
      .post(`/api/v1/sales/sales-invoices/${INVOICE_ID}/payments`)
      .send({ invoiceId: INVOICE_ID, amount: 150, paymentMethod: 'bank', note: 'Part payment' })

    expect(res.status).toBe(201)
    expect(applySalesInvoicePaymentMock).toHaveBeenCalledWith(
      INVOICE_ID,
      { invoiceId: INVOICE_ID, amount: 150, paymentMethod: 'bank', note: 'Part payment' },
      undefined
    )
  })

  test('POST /sales-invoices/:id/payments propagates PAYMENT_EXCEEDS_DUE', async () => {
    const err = new AppError(400, 'PAYMENT_EXCEEDS_DUE', 'Payment amount exceeds the remaining due amount')
    applySalesInvoicePaymentMock.mockRejectedValueOnce(err)

    const res = await request(app)
      .post(`/api/v1/sales/sales-invoices/${INVOICE_ID}/payments`)
      .send({ invoiceId: INVOICE_ID, amount: 900, paymentMethod: 'cash' })

    expect(res.status).toBe(400)
    expect(res.body).toEqual({ error: { code: 'PAYMENT_EXCEEDS_DUE', message: err.message } })
  })

  test('POST /sales-invoices/:id/credit-notes creates a credit note (201)', async () => {
    const res = await request(app)
      .post(`/api/v1/sales/sales-invoices/${INVOICE_ID}/credit-notes`)
      .send({ amount: 100, reason: 'Damaged goods' })

    expect(res.status).toBe(201)
    expect(res.body).toEqual({
      creditNote: { invoiceId: INVOICE_ID, amount: 100, reason: 'Damaged goods', createdBy: undefined },
      invoice: { id: INVOICE_ID },
    })
    expect(createCreditNoteMock).toHaveBeenCalledWith(
      { invoiceId: INVOICE_ID, amount: 100, reason: 'Damaged goods' },
      undefined
    )
  })

  test('POST /sales-invoices/:id/credit-notes rejects a non-positive amount', async () => {
    const res = await request(app)
      .post(`/api/v1/sales/sales-invoices/${INVOICE_ID}/credit-notes`)
      .send({ amount: 0, reason: 'x' })

    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
    expect(createCreditNoteMock).not.toHaveBeenCalled()
  })

  test('GET /sales-invoices/:id returns 404 when missing', async () => {
    getSalesInvoiceMock.mockRejectedValueOnce(new AppError(404, 'NOT_FOUND', 'Sales invoice not found'))

    const res = await request(app).get(`/api/v1/sales/sales-invoices/${INVOICE_ID}`)

    expect(res.status).toBe(404)
    expect(res.body).toEqual({ error: { code: 'NOT_FOUND', message: 'Sales invoice not found' } })
  })
})

describe('sales invoice payments', () => {
  test('GET /sales-invoices/:invoiceId/payments lists payments', async () => {
    listSalesInvoicePaymentsMock.mockResolvedValueOnce([{ id: PAYMENT_ID, amount: 200 }])

    const res = await request(app).get(`/api/v1/sales/sales-invoices/${INVOICE_ID}/payments`)

    expect(res.status).toBe(200)
    expect(res.body).toEqual([{ id: PAYMENT_ID, amount: 200 }])
    expect(listSalesInvoicePaymentsMock).toHaveBeenCalledWith(INVOICE_ID)
  })

  test('PATCH /sales-invoices/:invoiceId/payments/:paymentId updates the payment', async () => {
    const res = await request(app)
      .patch(`/api/v1/sales/sales-invoices/${INVOICE_ID}/payments/${PAYMENT_ID}`)
      .send({ amount: 200, paymentMethod: 'cash' })

    expect(res.status).toBe(200)
    expect(updateSalesInvoicePaymentMock).toHaveBeenCalledWith(
      INVOICE_ID,
      PAYMENT_ID,
      { amount: 200, paymentMethod: 'cash' },
      undefined
    )
  })

  test('DELETE /sales-invoices/:invoiceId/payments/:paymentId deletes and returns 204', async () => {
    const res = await request(app).delete(
      `/api/v1/sales/sales-invoices/${INVOICE_ID}/payments/${PAYMENT_ID}`
    )

    expect(res.status).toBe(204)
    expect(deleteSalesInvoicePaymentMock).toHaveBeenCalledWith(INVOICE_ID, PAYMENT_ID)
  })
})
