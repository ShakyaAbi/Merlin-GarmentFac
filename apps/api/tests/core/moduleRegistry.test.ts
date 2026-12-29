import { describe, it, expect } from '@jest/globals';
import { moduleRegistry, type ModuleDefinition } from '../../src/core/moduleRegistry';
import { Router } from 'express';

function makeModule(name: string, deps: string[] = []): ModuleDefinition {
  const router = Router();
  router.get('/health', (_req, res) => res.json({ module: name, status: 'ok' }));
  return {
    name,
    dependencies: deps,
    registerRoutes: (app: any) => {
      app.use(`/api/${name}`, router);
    },
  };
}

describe('ModuleRegistry', () => {
  beforeEach(() => {
    // Clear registry by creating a fresh instance via module re-load is complex;
    // instead we test with unique names and verify behavior.
  });

  it('registers and lists modules', () => {
    const mod = makeModule('inventory');
    moduleRegistry.register(mod);
    expect(moduleRegistry.list()).toContain('inventory');
    expect(moduleRegistry.isRegistered('inventory')).toBe(true);
    expect(moduleRegistry.isRegistered('sales')).toBe(false);
  });

  it('rejects duplicate registration', () => {
    moduleRegistry.register(makeModule('duplicate-test'));
    expect(() => moduleRegistry.register(makeModule('duplicate-test'))).toThrow(/already registered/);
  });

  it('validates dependencies exist', () => {
    expect(() =>
      moduleRegistry.register(makeModule('child', ['nonexistent-parent']))
    ).toThrow(/depends on unregistered module/);
  });

  it('allows registration after dependency is registered', () => {
    moduleRegistry.register(makeModule('parent'));
    moduleRegistry.register(makeModule('child', ['parent']));
    expect(moduleRegistry.isRegistered('child')).toBe(true);
  });

  it('topological sort respects dependencies', () => {
    const reg = new (require('../../src/core/moduleRegistry').ModuleRegistry)();
    reg.register({ name: 'a', dependencies: [], registerRoutes: () => {} });
    reg.register({ name: 'b', dependencies: ['a'], registerRoutes: () => {} });
    reg.register({ name: 'c', dependencies: ['a', 'b'], registerRoutes: () => {} });
    const order = (reg as any).topologicalSort();
    const aIdx = order.indexOf('a');
    const bIdx = order.indexOf('b');
    const cIdx = order.indexOf('c');
    expect(aIdx).toBeLessThan(bIdx);
    expect(bIdx).toBeLessThan(cIdx);
  });
});
