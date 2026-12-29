import type { Express } from 'express'
import { moduleRegistry } from '../../src/core/moduleRegistry'
import { router } from './routes'

/**
 * Merlin Lite finance module.
 *
 * Registers the finance HTTP routes (expenses, organization bank accounts,
 * manufacturing cost ledger entries) with the module registry under the name
 * `finance`. Routes are mounted at `/api/v1/finance`. The module has no
 * dependencies, so it can be mounted in any order via
 * `moduleRegistry.mountAll(app)`.
 */
export const financeModule = {
  name: 'finance',
  registerRoutes: (app: Express): void => {
    app.use('/api/v1/finance', router)
  },
}

moduleRegistry.register(financeModule)
