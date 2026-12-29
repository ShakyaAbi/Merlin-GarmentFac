import express from 'express'
import { ModuleRegistry } from '../../../src/core/moduleRegistry'

const registerRoutesMock = jest.fn()
const registerDomainEventSubscribersMock = jest.fn()

jest.mock('../routes', () => ({ registerRoutes: registerRoutesMock }))
jest.mock('../events', () => ({ registerDomainEventSubscribers: registerDomainEventSubscribersMock }))

import { inventoryModule, registerInventoryModule } from '../module'
import { moduleRegistry } from '../../../src/core/moduleRegistry'

describe('inventory module registration', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    registerRoutesMock.mockImplementation((_app: unknown) => undefined)
    registerDomainEventSubscribersMock.mockImplementation(() => undefined)
  })

  test('defines the inventory module with name and registerRoutes', () => {
    expect(inventoryModule.name).toBe('inventory')
    expect(typeof inventoryModule.registerRoutes).toBe('function')
  })

  test('registerRoutes mounts the router on the express app', () => {
    const app = express()
    inventoryModule.registerRoutes(app)
    expect(registerRoutesMock).toHaveBeenCalledWith(app)
  })

  test('registerInventoryModule registers with ModuleRegistry and is idempotent', () => {
    const reg = new ModuleRegistry()
    reg.register(inventoryModule)
    expect(reg.isRegistered('inventory')).toBe(true)
    expect(reg.list()).toContain('inventory')

    const app = express()
    reg.mountAll(app)
    expect(registerRoutesMock).toHaveBeenCalledWith(app)

    // registerInventoryModule is idempotent (guarded against duplicate registration)
    expect(() => registerInventoryModule()).not.toThrow()
    expect(() => registerInventoryModule()).not.toThrow()
    expect(registerDomainEventSubscribersMock).toHaveBeenCalledTimes(2)
  })

  test('rejects registration when a dependency is missing', () => {
    const reg = new ModuleRegistry()
    expect(() =>
      reg.register({ name: 'inventory-child', dependencies: ['missing-module'], registerRoutes: () => {} })
    ).toThrow(/depends on unregistered module/)
  })
})
