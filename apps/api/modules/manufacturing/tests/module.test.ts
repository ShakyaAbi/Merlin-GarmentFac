import express from 'express'
import { ModuleRegistry } from '../../../src/core/moduleRegistry'

const registerRoutesMock = jest.fn()
const registerDomainEventSubscribersMock = jest.fn()

jest.mock('../routes', () => ({ registerRoutes: registerRoutesMock }))
jest.mock('../events', () => ({ registerDomainEventSubscribers: registerDomainEventSubscribersMock }))

import { manufacturingModule, registerManufacturingModule } from '../module'
import { moduleRegistry } from '../../../src/core/moduleRegistry'

describe('manufacturing module registration', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    registerRoutesMock.mockImplementation((_app: unknown) => undefined)
    registerDomainEventSubscribersMock.mockImplementation(() => undefined)
  })

  test('defines the manufacturing module with name and registerRoutes', () => {
    expect(manufacturingModule.name).toBe('manufacturing')
    expect(typeof manufacturingModule.registerRoutes).toBe('function')
  })

  test('registerRoutes mounts the router on the express app', () => {
    const app = express()
    manufacturingModule.registerRoutes(app)
    expect(registerRoutesMock).toHaveBeenCalledWith(app)
  })

  test('registerManufacturingModule registers with ModuleRegistry and is idempotent', () => {
    const reg = new ModuleRegistry()
    reg.register(manufacturingModule)
    expect(reg.isRegistered('manufacturing')).toBe(true)
    expect(reg.list()).toContain('manufacturing')

    const app = express()
    reg.mountAll(app)
    expect(registerRoutesMock).toHaveBeenCalledWith(app)

    // registerManufacturingModule is idempotent (guarded against duplicate registration)
    expect(() => registerManufacturingModule()).not.toThrow()
    expect(() => registerManufacturingModule()).not.toThrow()
    expect(registerDomainEventSubscribersMock).toHaveBeenCalledTimes(2)
  })

  test('rejects registration when a dependency is missing', () => {
    const reg = new ModuleRegistry()
    expect(() =>
      reg.register({
        name: 'manufacturing-child',
        dependencies: ['missing-module'],
        registerRoutes: () => {},
      })
    ).toThrow(/depends on unregistered module/)
  })
})
