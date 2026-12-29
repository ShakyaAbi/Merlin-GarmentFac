import type { Express } from 'express';

export interface ModuleDefinition {
  name: string;
  registerRoutes: (app: Express) => void;
  dependencies?: string[];
}

class ModuleRegistry {
  private modules = new Map<string, ModuleDefinition>();
  private mounted = new Set<string>();

  register(module: ModuleDefinition): void {
    if (this.modules.has(module.name)) {
      throw new Error(`Module already registered: ${module.name}`);
    }
    // Validate dependencies are registered
    for (const dep of module.dependencies ?? []) {
      if (!this.modules.has(dep)) {
        throw new Error(`Module ${module.name} depends on unregistered module: ${dep}`);
      }
    }
    this.modules.set(module.name, module);
  }

  get(name: string): ModuleDefinition | undefined {
    return this.modules.get(name);
  }

  list(): string[] {
    return Array.from(this.modules.keys());
  }

  isRegistered(name: string): boolean {
    return this.modules.has(name);
  }

  isMounted(name: string): boolean {
    return this.mounted.has(name);
  }

  mountAll(app: Express): void {
    // Topological sort to respect dependencies
    const ordered = this.topologicalSort();
    for (const name of ordered) {
      const mod = this.modules.get(name)!;
      mod.registerRoutes(app);
      this.mounted.add(name);
    }
  }

  private topologicalSort(): string[] {
    const visited = new Set<string>();
    const result: string[] = [];
    const visiting = new Set<string>();

    const visit = (name: string) => {
      if (visited.has(name)) return;
      if (visiting.has(name)) {
        throw new Error(`Circular dependency detected at module: ${name}`);
      }
      visiting.add(name);
      const mod = this.modules.get(name);
      for (const dep of mod?.dependencies ?? []) {
        visit(dep);
      }
      visiting.delete(name);
      visited.add(name);
      result.push(name);
    };

    for (const name of this.modules.keys()) {
      visit(name);
    }

    return result;
  }
}

export { ModuleRegistry };
export const moduleRegistry = new ModuleRegistry();
