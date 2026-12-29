import './inventory/module';
import './manufacturing/module';
import './sales/module';
import './finance/module';

import { moduleRegistry } from '../src/core/moduleRegistry';

export function registerModules(app: any): void {
  moduleRegistry.mountAll(app);
}
