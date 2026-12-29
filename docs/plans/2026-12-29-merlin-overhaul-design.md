# Merlin Lite — System Overhaul Design

**Date:** 2026-12-29  
**Status:** Approved (proceeding without user gate per instruction)  
**Goal:** Overhaul Merlin Lite into a proper, enterprise-grade garment manufacturing platform taking reference from twenty (infra), Medusa (module architecture), ERPNext/Odoo (domain model: BOM, work orders, stock movements), InvoiceNinja (invoicing/payments).

---

## 1. Current State Assessment

Merlin Lite (`ShakyaAbi/Merlin-GarmentFac`) is a solo-built monorepo:
- **Backend:** Express + TypeScript + Prisma (MySQL), hardcoded routes/controllers/services/repositories, node-cron jobs, JWT auth + RBAC, Swagger docs, CSV import/export.
- **Frontend:** React 19 + Vite + TypeScript, hardcoded pages per entity, manual API calls with `any` types, no shared types, no i18n.
- **Gaps:** No module system, no job queue (node-cron is primitive), no shared types between FE/BE, no GraphQL/typed SDK, no i18n, no docker-compose orchestration, no event system, no SKILLS.md/contributing docs, primitive stock computation (aggregate per material on every list call).

---

## 2. Reference Mapping

| Source | What we take | Where applied |
|---|---|---|
| **MedusaJS** | Module architecture — each domain is a module with service, routes, types, subscribers | `apps/api/modules/*` |
| **twentyhq/twenty** | BullMQ + Redis job queue, Nx monorepo tooling, shared types/SDK, i18n (Lingui), SKILLS.md, contributing docs | `apps/api/modules/*/jobs`, `packages/shared`, `docker-compose.yml`, `SKILLS.md` |
| **ERPNext** | Garment domain model: Bill of Materials, work orders, stock ledger, production routing, material consumption | `apps/api/modules/manufacturing`, `apps/api/modules/inventory` |
| **Odoo** | Double-entry ledger, org-level multi-tenancy, invoice/payment workflows | `apps/api/modules/finance`, `apps/api/modules/sales` |
| **InvoiceNinja** | Invoice states, payment application, credit notes, recurring invoices | `apps/api/modules/sales` |

---

## 3. Target Architecture

### 3.1 Monorepo Structure

```
Merlin-GarmentFac/
├── apps/
│   ├── api/              # NestJS-lite Express module-based backend
│   │   ├── modules/      # Domain modules (inventory, sales, purchases, manufacturing, finance, org)
│   │   │   ├── inventory/
│   │   │   │   ├── service.ts
│   │   │   │   ├── repository.ts
│   │   │   │   ├── routes.ts
│   │   │   │   ├── types.ts   # Zod schemas
│   │   │   │   ├── events.ts  # Domain events
│   │   │   │   └── jobs.ts    # BullMQ job definitions
│   │   │   ├── sales/
│   │   │   ├── purchases/
│   │   │   ├── manufacturing/
│   │   │   ├── finance/
│   │   │   └── org/
│   │   ├── core/           # Shared infra (db, auth, events, queue, config, errors)
│   │   ├── schema.prisma
│   │   └── main.ts
│   ├── web/                # React + Vite frontend
│   │   ├── src/
│   │   │   ├── modules/    # Feature modules mirroring backend
│   │   │   ├── shared/     # Shared UI kit + types (imported from @merlin/shared)
│   │   │   └── i18n/
│   │   └── package.json
│   └── worker/             # BullMQ worker (separate process for jobs)
├── packages/
│   └── shared/             # @merlin/shared — Zod schemas, TypeScript types, constants (imported by both api and web)
├── docker-compose.yml      # Postgres, Redis, API, Web, Worker
├── package.json            # Root workspace
├── SKILLS.md               # Agent skills documentation
├── CONTRIBUTING.md
└── ROADMAP.md
```

### 3.2 Module Pattern (per domain)

Each module exports:
- `registerRoutes(app)` — Express routes
- `service` — business logic (no Express dependencies)
- `repository` — Prisma data access
- `types` — Zod input/output schemas (shared with frontend via `@merlin/shared`)
- `events` — Domain event publishers/subscribers
- `jobs` — BullMQ job definitions

### 3.3 Core Services

| Service | Responsibility |
|---|---|
| `db` | Prisma client singleton, transaction helper |
| `auth` | JWT, session, RBAC middleware |
| `events` | In-memory pub/sub (Redis adapter in production) |
| `queue` | BullMQ queue + worker bootstrap |
| `config` | Validated env (Zod) |
| `errors` | AppError, error handler middleware |

### 3.4 Database (Prisma/MySQL)

Keep existing schema but add:
- `StockLedger` — append-only double-entry stock ledger (replaces per-material aggregate)
- `WorkOrder` — garment production routing (replaces simple ProductionOrder)
- `BillOfMaterials` — BOM header + lines with consumption rates, yield %, scrap %
- `Operation` — production operations (cutting, sewing, finishing, QC)
- `WorkOrderOperation` — operation execution tracking
- `Invoice` — already exists, enhance with credit notes, recurring
- `PaymentApplication` — apply payments to invoices (double-entry)

### 3.5 Job Queue (BullMQ + Redis)

Replace node-cron:
- `inventory:low-stock-check` — daily, publish low-stock alerts
- `manufacturing:material-requirements-planning` — compute BOM consumption for open work orders
- `sales:invoice-overdue` — daily, mark overdue invoices, send reminders
- `finance:ledger-close` — monthly close
- `notifications:send-email` — async email dispatch

### 3.6 Frontend

- Shared UI component library in `apps/web/src/shared/`
- Types imported from `@merlin/shared` (Zod inference → TypeScript types)
- React Query / TanStack Query for server state
- i18n with Lingui
- TanStack Table for data grids
- Form handling with React Hook Form + Zod resolver

---

## 4. Domain Model Overhaul (Garment Manufacturing Focus)

### Inventory Module
- RawMaterial with SKU, unit, conversions, reorder level
- StockLedger (append-only: IN from purchases, OUT from production issues, ADJUSTMENT)
- Supplier, SupplierLedgerEntry (double-entry)
- Purchase, PurchaseItem, PurchasePayment
- LowStockAlert with acknowledgment workflow

### Manufacturing Module
- BillOfMaterials (header: finished good, version, yield%; lines: raw material, consumption, unit, scrap rate)
- WorkOrder (finished good, quantity planned, status: DRAFT → MATERIAL_ISSUED → IN_PROGRESS → COMPLETED → CANCELLED)
- WorkOrderOperation (operation type, planned/actual hours, operator, status)
- ProductionIssue (raw material issued to work order)
- ProductionCompletion (finished good received from work order)
- MRP job: compute net requirements from open work orders + sales forecasts

### Sales Module
- Customer, CustomerLedgerEntry (double-entry)
- SalesOrder (DRAFT → CONFIRMED → FULFILLED → CANCELLED)
- SalesInvoice (DRAFT → PENDING_APPROVAL → ISSUED → CANCELLED; credit notes)
- SalesInvoicePayment (apply payment to invoice, partial payments)
- Overdue invoice detection + reminder job

### Finance Module
- OrganizationBankAccount
- Expense (category, vendor, double-entry ledger)
- ManufacturingCostLedgerEntry (absorb overhead into production orders)

### Org Module
- Organization, User, Role, Invitation, AuditLog

---

## 5. Implementation Phases

### Phase 1 — Infrastructure (Days 1-2)
- `packages/shared` with Zod schemas + inferred TS types
- `apps/api/core/` — db, auth, events, queue, config, errors
- BullMQ + Redis replacing node-cron
- Root `docker-compose.yml` (Postgres, Redis, API, Web, Worker)
- Module registration system

### Phase 2 — Core Domain Modules (Days 3-5)
- `inventory` module (materials, suppliers, stock ledger, purchases)
- `manufacturing` module (BOM, work orders, operations)
- `sales` module (customers, orders, invoices, payments)
- `finance` module (expenses, bank accounts, ledger)
- `org` module (users, orgs, auth, audit)

### Phase 3 — Frontend Overhaul (Days 6-8)
- Shared UI kit
- TanStack Query + React Hook Form + Zod
- i18n
- Module-based pages mirroring backend
- Data grids (TanStack Table)

### Phase 4 — Verification (Days 9-10)
- TDD: unit tests for services/repositories, integration tests for routes
- Load test critical paths
- Verify docker-compose brings up full stack
- Run all tests, fix failures

---

## 6. Non-Goals (YAGNI)
- GraphQL (REST + typed Zod contracts is sufficient for this scale)
- Multi-region deployment
- Real-time WebSocket (use polling + SSE if needed later)
- Mobile app

---

## 7. Success Criteria
- All existing API endpoints preserved (backward compatible) or explicitly migrated
- Stock computation uses append-only ledger (O(1) read, not O(N) aggregate)
- Background jobs run via BullMQ with retries and visibility
- Frontend imports types from `@merlin/shared` (no `any` API responses)
- `docker-compose up` brings up API + Web + Worker + Postgres + Redis
- All tests pass (TDD green)
