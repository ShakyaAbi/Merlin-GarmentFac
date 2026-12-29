import express from 'express'
import { moduleRegistry } from '../../../src/core/moduleRegistry'

/* ------------------------------------------------------------------ */
/*  Mocks (hoisted by ts-jest above the imports)                      */
/*                                                                     */
/*  The finance module loads the route file, which pulls in the       */
/*  service and middleware layer. Mock the boundary modules so the    */
/*  registration test exercises only the router wiring.               */
/* ------------------------------------------------------------------ */

const noopNext = () => undefined

jest.mock('../../../src/middleware/auth', () => ({
  authenticate: (_req: unknown, _res: unknown, next: typeof noopNext) => next(),
}))
jest.mock('../../../src/middleware/rbac', () => ({
  requireRoles: (..._roles: unknown[]) => (_req: unknown, _res: unknown, next: typeof noopNext) => next(),
}))
jest.mock('../../../src/middleware/validate', () => ({
  validate: () => (_req: unknown, _res: unknown, next: typeof noopNext) => next(),
}))
jest.mock('../../../src/utils/asyncHandler', () => ({
  asyncHandler: (fn: unknown) => fn,
}))
jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn(),
  Role: { ADMIN: 'ADMIN', MANAGER: 'MANAGER', DATA_ENTRY: 'DATA_ENTRY' },
}))
jest.mock('../services/financeService', () => ({
  createExpense: jest.fn(),
  getExpense: jest.fn(),
  listExpenses: jest.fn(),
  countExpenses: jest.fn(),
  updateExpense: jest.fn(),
  voidExpense: jest.fn(),
  createOrganizationBankAccount: jest.fn(),
  getOrganizationBankAccount: jest.fn(),
  listActiveOrganizationBankAccounts: jest.fn(),
  listOrganizationBankAccounts: jest.fn(),
  updateOrganizationBankAccount: jest.fn(),
  deactivateOrganizationBankAccount: jest.fn(),
  allocateManufacturingOverhead: jest.fn(),
  createManufacturingCostLedgerEntry: jest.fn(),
  getManufacturingCostLedgerEntry: jest.fn(),
  listManufacturingCostLedgerEntries: jest.fn(),
  countManufacturingCostLedgerEntries: jest.fn(),
  updateManufacturingCostLedgerEntry: jest.fn(),
}))

import { financeModule } from '../module'
import { moduleRegistry as registry } from '../../../src/core/moduleRegistry'

describe('finance module registration', () => {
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

  beforeEach(() => {
    jest.clearAllMocks()
  })

  test('defines the finance module with name and registerRoutes', () => {
    expect(financeModule.name).toBe('finance')
    expect(typeof financeModule.registerRoutes).toBe('function')
  })

  test('registers the finance module with moduleRegistry on import', () => {
    expect(registry.isRegistered('finance')).toBe(true)

    const definition = registry.get('finance')
    expect(definition).toMatchObject({
      name: 'finance',
      registerRoutes: expect.any(Function),
    })
    expect(definition?.dependencies).toBeUndefined()
  })

  test('registerRoutes mounts the finance router under /api/v1/finance', () => {
    const app = express()
    financeModule.registerRoutes(app)

    const layers = (app as unknown as { _router: { stack: unknown[] } })._router.stack
    const mount = mountedRouterLayer(layers)
    expect(mount).toBeDefined()

    const paths = routerLayerPaths(mount)
    expect(paths).toEqual(expect.arrayContaining([expect.stringContaining('expenses')]))
    expect(paths).toEqual(expect.arrayContaining([expect.stringContaining('bank-accounts')]))
    expect(paths).toEqual(expect.arrayContaining([expect.stringContaining('cost-ledger-entries')]))
  })

  test('mountAll mounts the finance routes through the topological sorter', () => {
    const app = express()
    registry.mountAll(app)

    const layers = (app as unknown as { _router: { stack: unknown[] } })._router.stack
    const mount = mountedRouterLayer(layers)
    expect(mount).toBeDefined()
    expect(routerLayerPaths(mount).some((p: string) => p.includes('expenses'))).toBe(true)
    expect(routerLayerPaths(mount).some((p: string) => p.includes('bank-accounts'))).toBe(true)
    expect(routerLayerPaths(mount).some((p: string) => p.includes('cost-ledger-entries'))).toBe(true)
  })

  test('registering the finance module again throws', () => {
    expect(() => registry.register(financeModule)).toThrow('Module already registered: finance')
  })

  test('rejects a module that depends on an unregistered module', () => {
    expect(() =>
      registry.register({
        name: 'finance-dependency-check',
        registerRoutes: () => undefined,
        dependencies: ['does-not-exist'],
      })
    ).toThrow('depends on unregistered module')
  })
})
