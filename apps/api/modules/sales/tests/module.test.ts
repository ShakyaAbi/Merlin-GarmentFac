import express from 'express'
import { moduleRegistry } from '../../../src/core/moduleRegistry'

/* ------------------------------------------------------------------ */
/*  Mocks (hoisted by ts-jest above the imports)                      */
/*                                                                     */
/*  The sales module loads the route file, which pulls in the service   */
/*  and repository layer. Those touch `@prisma/client` and (via auth)   */
/*  `src/config/env`, which requires env vars that are not set in the   */
/*  test environment. Mock the boundary modules so the registration     */
/*  test exercises only the router wiring.                              */
/* ------------------------------------------------------------------ */

const noopNext = () => undefined

jest.mock('../../../src/middleware/auth', () => ({
  authenticate: (_req: unknown, _res: unknown, next: typeof noopNext) => next(),
}))
jest.mock('../../../src/middleware/rbac', () => ({
  requireRoles: (..._roles: unknown[]) => (_req: unknown, _res: unknown, next: typeof noopNext) => next(),
}))

jest.mock('../services/customerService', () => ({
  createCustomer: jest.fn(),
  getCustomer: jest.fn(),
  listCustomers: jest.fn(),
  updateCustomer: jest.fn(),
  deleteCustomer: jest.fn(),
}))
jest.mock('../services/salesOrderService', () => ({
  listSalesOrders: jest.fn(),
  getSalesOrder: jest.fn(),
  createSalesOrder: jest.fn(),
  updateSalesOrder: jest.fn(),
  confirmSalesOrder: jest.fn(),
  fulfillSalesOrder: jest.fn(),
  cancelSalesOrder: jest.fn(),
  createSalesInvoiceFromOrder: jest.fn(),
}))
jest.mock('../services/salesInvoiceService', () => ({
  listSalesInvoices: jest.fn(),
  getSalesInvoice: jest.fn(),
  createSalesInvoice: jest.fn(),
  issueSalesInvoice: jest.fn(),
  cancelSalesInvoice: jest.fn(),
  applySalesInvoicePayment: jest.fn(),
  createCreditNote: jest.fn(),
  createSalesInvoiceFromOrder: jest.fn(),
}))
jest.mock('../repositories/salesOrderRepository', () => ({
  updateSalesOrder: jest.fn(),
}))
jest.mock('../repositories/salesInvoicePaymentRepository', () => ({
  listSalesInvoicePayments: jest.fn(),
  updateSalesInvoicePayment: jest.fn(),
  deleteSalesInvoicePayment: jest.fn(),
}))

import { salesModule } from '../module'

describe('sales module registration', () => {
  const mountedRouterLayer = (layers: unknown[]) =>
    layers.find(
      (layer: unknown) =>
        (layer as { handle?: { name?: string; stack?: unknown[] } }).handle?.name === 'router'
    )

  const routerLayerPaths = (layer: unknown) =>
    ((
      layer as { handle?: { stack?: unknown[] } }
    ).handle?.stack as unknown[]
  ).map((sub: unknown) => (sub as { regexp?: { source: string } }).regexp?.source ?? '')

  test('registers the sales module with moduleRegistry on import', () => {
    expect(moduleRegistry.isRegistered('sales')).toBe(true)

    const definition = moduleRegistry.get('sales')
    expect(definition).toMatchObject({
      name: 'sales',
      registerRoutes: expect.any(Function),
    })
    expect(definition?.dependencies).toBeUndefined()
  })

  test('registerRoutes mounts the sales router under /api/v1/sales', () => {
    const app = express()
    salesModule.registerRoutes(app)

    const layers = (app as unknown as { _router: { stack: unknown[] } })._router.stack
    const mount = mountedRouterLayer(layers)
    expect(mount).toBeDefined()

    const paths = routerLayerPaths(mount)
    expect(paths).toEqual(expect.arrayContaining([expect.stringContaining('customers')]))
    expect(paths).toEqual(expect.arrayContaining([expect.stringContaining('sales-orders')]))
    expect(paths).toEqual(expect.arrayContaining([expect.stringContaining('sales-invoices')]))
    expect(paths.some((p: string) => p.includes('payments'))).toBe(true)
  })

  test('mountAll mounts the sales routes through the topological sorter', () => {
    const app = express()
    moduleRegistry.mountAll(app)

    const layers = (app as unknown as { _router: { stack: unknown[] } })._router.stack
    const mount = mountedRouterLayer(layers)
    expect(mount).toBeDefined()
    expect(routerLayerPaths(mount).some((p: string) => p.includes('customers'))).toBe(true)
  })

  test('registering the sales module again throws', () => {
    expect(() => moduleRegistry.register(salesModule)).toThrow('Module already registered: sales')
  })

  test('rejects a module that depends on an unregistered module', () => {
    expect(() =>
      moduleRegistry.register({
        name: 'sales-dependency-check',
        registerRoutes: () => undefined,
        dependencies: ['does-not-exist'],
      })
    ).toThrow('depends on unregistered module')
  })
})
