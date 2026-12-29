import type { Express } from 'express'
import { moduleRegistry } from '../../src/core/moduleRegistry'
import { registerRoutes as inventoryRegisterRoutes } from './routes'
import { registerDomainEventSubscribers } from './events'

export const inventoryModule = {
  name: 'inventory',
  registerRoutes: (app: Express) => {
    inventoryRegisterRoutes(app)
  },
}

/**
 * Registers the inventory module with the module registry and bridges its
 * service events to domain events. Safe to call multiple times; duplicate
 * registration is ignored.
 */
export function registerInventoryModule() {
  if (!moduleRegistry.isRegistered('inventory')) {
    moduleRegistry.register(inventoryModule)
  }
  registerDomainEventSubscribers()
}

// Self-register on import so `moduleRegistry.mountAll(app)` picks it up.
registerInventoryModule()
