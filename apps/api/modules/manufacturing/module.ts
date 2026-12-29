import type { Express } from 'express'
import { moduleRegistry } from '../../src/core/moduleRegistry'
import { registerRoutes as manufacturingRegisterRoutes } from './routes'
import { registerDomainEventSubscribers } from './events'

export const manufacturingModule = {
  name: 'manufacturing',
  registerRoutes: (app: Express) => {
    manufacturingRegisterRoutes(app)
  },
}

/**
 * Registers the manufacturing module with the module registry and bridges its
 * service events to domain events. Safe to call multiple times; duplicate
 * registration is ignored.
 */
export function registerManufacturingModule() {
  if (!moduleRegistry.isRegistered('manufacturing')) {
    moduleRegistry.register(manufacturingModule)
  }
  registerDomainEventSubscribers()
}

// Self-register on import so `moduleRegistry.mountAll(app)` picks it up.
registerManufacturingModule()
