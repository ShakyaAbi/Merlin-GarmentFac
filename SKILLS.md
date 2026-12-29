# Merlin Agent Skills — Merlin Lite

This document explains how AI coding agents should navigate, modify, and extend the Merlin Lite codebase. It is designed for use with Claude Code, Codex, Cursor, and any harness supported by the `skills` CLI.

## Repository Overview

Merlin Lite is a garment manufacturing platform (inventory, production, sales, finance) built as a TypeScript monorepo:

```
Merlin-GarmentFac/
├── apps/api/          # Express + TypeScript + Prisma/MySQL backend (module-based)
│   ├── modules/       # Domain modules: inventory, sales, manufacturing, finance
│   │   ├── <module>/
│   │   │   ├── repositories/   # Prisma data access
│   │   │   ├── services/       # Business logic (calls repository + eventBus.emit)
│   │   │   ├── routes.ts       # Express routes (authenticate/requireRoles/validate)
│   │   │   ├── events.ts       # Domain event publishers + subscribers
│   │   │   ├── jobs.ts         # BullMQ job definitions
│   │   │   ├── module.ts       # moduleRegistry registration
│   │   │   └── tests/          # Jest tests (TDD)
│   ├── src/core/      # Shared infra: errors, db, events, queue, config, moduleRegistry
│   ├── prisma/        # Prisma schema + migrations
│   └── tests/         # Core infra tests (errors, events, config, moduleRegistry)
├── apps/web/          # React 19 + Vite + TypeScript frontend
│   ├── modules/<module>/pages/   # Module-based pages
│   ├── components/ui/            # Shared UI kit (Button, Input, Table, Dialog, StatCard)
│   ├── lib/                      # API client, i18n, query client
│   ├── locale/                   # i18n message catalogs (en, np)
│   └── tests/                    # Vitest tests
├── packages/shared/   # @merlin/shared — Zod schemas + TS types (imported by api + web)
├── docker-compose.yml # Postgres, Redis, API, Web, Worker
├── SKILLS.md          # This file
├── CONTRIBUTING.md
└── ROADMAP.md
```

## Module Development Pattern

Each domain module follows the same structure:

1. **`types.ts`** (or Zod schemas in `@merlin/shared`) — input/output validation schemas
2. **`repositories/*.ts`** — Prisma data access, wrapped in `prisma.$transaction` where atomic
3. **`services/*.ts`** — business logic, calls repository + `eventBus.emit(domainEvent, payload)`
4. **`routes.ts`** — Express router, uses `authenticate`, `requireRoles`, `validate`, `asyncHandler`
5. **`events.ts`** — domain event publishers and `registerDomainEventSubscribers()`
6. **`jobs.ts`** — BullMQ job definitions via `addJob` / `createWorker`
7. **`module.ts`** — `moduleRegistry.register()` + `register<Module>Module()`
8. **`tests/*.test.ts`** — Jest tests, TDD (failing test → implement → green)

## Key Conventions

- **Prisma client**: use `require('@prisma/client')` (not static import) — the generated client is absent in this env; `jest.mock('@prisma/client')` intercepts it.
- **Errors**: `AppError` from `src/core/errors` with `ERROR_CODES` (NOT_FOUND, DUPLICATE_ENTRY, INSUFFICIENT_STOCK, INVALID_STATE_TRANSITION, etc.)
- **Events**: publish via `eventBus.emit('domain.action', payload)` from service layer
- **Jobs**: BullMQ via `core/queue.ts` `addJob(name, data, opts)` / `createWorker(name, processor)`
- **Module registration**: `moduleRegistry.register({ name, dependencies?, registerRoutes })`; `moduleRegistry.mountAll(app)` topologically sorts by dependencies
- **Tests**: Jest (api), Vitest (web); TDD mandatory — write failing test first
- **Shared types**: import Zod schemas + inferred TS types from `@merlin/shared` (vite aliased to `packages/shared/src`)

## Adding a New Module

1. Create `apps/api/modules/<name>/` with `repositories/`, `services/`, `routes.ts`, `events.ts`, `jobs.ts`, `module.ts`, `tests/`
2. Add Prisma models to `apps/api/prisma/schema.prisma`
3. Add shared Zod schemas to `packages/shared/src/index.ts`
4. Register routes in `routes.ts`, wire events in `events.ts`, define jobs in `jobs.ts`
5. Self-register in `module.ts` via `moduleRegistry.register()`
6. Write tests first (TDD), run `npx jest modules/<name>/` to confirm green
7. Add frontend pages under `apps/web/modules/<name>/pages/`

## Running Tests

```bash
# All API module tests
cd apps/api && npx jest modules/ --no-coverage

# Core infra tests
cd apps/api && npx jest tests/core --no-coverage

# Shared schemas
cd packages/shared && npx tsx tests/schemas.test.ts

# Frontend
cd apps/web && npx vitest run

# TypeScript check
cd apps/web && npx tsc --noEmit
cd apps/api && npx tsc --noEmit
```

## Adding Agent Skills

To expose this repo as installable agent skills (like twenty's `npx skills add`):

1. Create `skills/` directory with skill manifest files
2. Each skill describes: name, description, entry point, required files, example task
3. Reference this `SKILLS.md` from each skill manifest
