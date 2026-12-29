import type { Express } from 'express'
import { moduleRegistry } from '../../src/core/moduleRegistry'
import { router } from './routes'

/**
 * Merlin Lite sales module.
 *
 * Registers the sales HTTP routes (customers, sales orders, sales invoices,
 * sales invoice payments, credit notes) with the module registry under the
 * name `sales`. The module has no dependencies, so it can be mounted in any
 * order via `moduleRegistry.mountAll(app)`; routes are mounted at `/api/v1/sales`.
 */
export const salesModule = {
  name: 'sales',
  registerRoutes: (app: Express): void => {
    app.use('/api/v1/sales', router)
  },
}

moduleRegistry.register(salesModule)
