# Merlin Lite — Implementation Plan (TDD)

**Date:** 2026-12-29  
**Design:** docs/plans/2026-12-29-merlin-overhaul-design.md  
**Mode:** TDD mandatory — write failing test → implement → green → commit

---

## Phase 1 — Infrastructure

### Task 1.1: Create packages/shared with Zod schemas
**Files:** packages/shared/src/index.ts, packages/shared/src/schemas/inventory.ts, packages/shared/src/schemas/sales.ts, packages/shared/src/schemas/manufacturing.ts, packages/shared/src/schemas/org.ts, package.json, tsconfig.json  
**Test:** packages/shared/tests/schemas.test.ts — validate that all schemas parse valid input and reject invalid input  
**Verify:** `cd packages/shared && npm test` — all schema tests pass

### Task 1.2: Setup apps/api/core — db, config, errors, events, queue
**Files:** apps/api/src/core/db.ts, apps/api/src/core/config.ts, apps/api/src/core/errors.ts, apps/api/src/core/events.ts, apps/api/src/core/queue.ts, apps/api/src/main.ts  
**Test:** apps/api/tests/core/db.test.ts (connect + disconnect), apps/api/tests/core/events.test.ts (publish + subscribe), apps/api/tests/core/queue.test.ts (add + process job)  
**Verify:** `cd apps/api && npm test -- --testPathPattern="core"` — all core tests pass

### Task 1.3: Module registration system
**Files:** apps/api/src/core/moduleRegistry.ts, apps/api/src/modules/registry.ts  
**Test:** apps/api/tests/core/moduleRegistry.test.ts — register module, mount routes, list modules  
**Verify:** `cd apps/api && npm test -- --testPathPattern="moduleRegistry"` — passes

### Task 1.4: Docker Compose orchestration
**Files:** docker-compose.yml, apps/api/Dockerfile, apps/web/Dockerfile, apps/worker/Dockerfile, .env.example  
**Verify:** `docker compose config` — valid YAML, all services defined

---

## Phase 2 — Inventory Module

### Task 2.1: RawMaterial service + repository + routes
**Files:** apps/api/modules/inventory/service.ts, apps/api/modules/inventory/repository.ts, apps/api/modules/inventory/routes.ts, apps/api/modules/inventory/types.ts  
**Test:** apps/api/modules/inventory/tests/service.test.ts (create, list, get, update, soft-delete), apps/api/modules/inventory/tests/repository.test.ts  
**Verify:** `cd apps/api && npm test -- --testPathPattern="inventory/service"` — passes

### Task 2.2: StockLedger (append-only double-entry)
**Files:** apps/api/modules/inventory/stockLedger.ts (service), migration for StockLedger table  
**Test:** apps/api/modules/inventory/tests/stockLedger.test.ts (post IN, post OUT, compute balance, reject negative balance)  
**Verify:** `cd apps/api && npm test -- --testPathPattern="stockLedger"` — passes

### Task 2.3: Supplier + SupplierLedgerEntry
**Files:** apps/api/modules/inventory/supplierService.ts, apps/api/modules/inventory/supplierRepository.ts, apps/api/modules/inventory/routes.ts (supplier endpoints)  
**Test:** apps/api/modules/inventory/tests/supplier.test.ts (CRUD, ledger entries, balance computation)  
**Verify:** `cd apps/api && npm test -- --testPathPattern="inventory/supplier"` — passes

### Task 2.4: Purchase + PurchaseItem + PurchasePayment (transactional)
**Files:** apps/api/modules/inventory/purchaseService.ts, apps/api/modules/inventory/purchaseRepository.ts  
**Test:** apps/api/modules/inventory/tests/purchase.test.ts (create purchase + items + stock ledger in transaction, record payment, update due amount)  
**Verify:** `cd apps/api && npm test -- --testPathPattern="inventory/purchase"` — passes

### Task 2.5: Low stock alerts + job
**Files:** apps/api/modules/inventory/alerts.ts, apps/api/modules/inventory/jobs.ts (lowStockCheck job)  
**Test:** apps/api/modules/inventory/tests/alerts.test.ts (create alert, acknowledge, list unacknowledged), apps/api/modules/inventory/tests/jobs.test.ts (low stock check runs and creates alerts)  
**Verify:** `cd apps/api && npm test -- --testPathPattern="inventory/(alerts|jobs)"` — passes

---

## Phase 3 — Manufacturing Module

### Task 3.1: BillOfMaterials (header + lines)
**Files:** apps/api/modules/manufacturing/bomService.ts, apps/api/modules/manufacturing/bomRepository.ts, apps/api/modules/manufacturing/routes.ts, migration for BOM tables  
**Test:** apps/api/modules/manufacturing/tests/bom.test.ts (create BOM with lines, validate consumption > 0, get BOM with lines)  
**Verify:** `cd apps/api && npm test -- --testPathPattern="manufacturing/bom"` — passes

### Task 3.2: WorkOrder + WorkOrderOperation
**Files:** apps/api/modules/manufacturing/workOrderService.ts, apps/api/modules/manufacturing/workOrderRepository.ts, migration  
**Test:** apps/api/modules/manufacturing/tests/workOrder.test.ts (create work order, transition status DRAFT→MATERIAL_ISSUED→IN_PROGRESS→COMPLETED, reject invalid transitions)  
**Verify:** `cd apps/api && npm test -- --testPathPattern="manufacturing/workOrder"` — passes

### Task 3.3: ProductionIssue + ProductionCompletion
**Files:** apps/api/modules/manufacturing/productionService.ts  
**Test:** apps/api/modules/manufacturing/tests/production.test.ts (issue raw material to work order, record completion, update stock ledger)  
**Verify:** `cd apps/api && npm test -- --testPathPattern="manufacturing/production"` — passes

### Task 3.4: MRP job (net requirements)
**Files:** apps/api/modules/manufacturing/jobs.ts (mrp job)  
**Test:** apps/api/modules/manufacturing/tests/jobs.test.ts (MRP computes net raw material requirements from open work orders)  
**Verify:** `cd apps/api && npm test -- --testPathPattern="manufacturing/jobs"` — passes

---

## Phase 4 — Sales Module

### Task 4.1: Customer + CustomerLedgerEntry (double-entry)
**Files:** apps/api/modules/sales/customerService.ts, apps/api/modules/sales/customerRepository.ts, routes  
**Test:** apps/api/modules/sales/tests/customer.test.ts (CRUD, ledger entries, balance)  
**Verify:** `cd apps/api && npm test -- --testPathPattern="sales/customer"` — passes

### Task 4.2: SalesOrder workflow (state machine)
**Files:** apps/api/modules/sales/salesOrderService.ts, routes  
**Test:** apps/api/modules/sales/tests/salesOrder.test.ts (DRAFT→CONFIRMED→FULFILLED→CANCELLED, reject invalid transitions, items + totals)  
**Verify:** `cd apps/api && npm test -- --testPathPattern="sales/salesOrder"` — passes

### Task 4.3: SalesInvoice + payments + credit notes
**Files:** apps/api/modules/sales/invoiceService.ts, routes  
**Test:** apps/api/modules/sales/tests/invoice.test.ts (create invoice from order, apply partial payment, compute due, credit note)  
**Verify:** `cd apps/api && npm test -- --testPathPattern="sales/invoice"` — passes

### Task 4.4: Overdue invoice job + reminders
**Files:** apps/api/modules/sales/jobs.ts (overdue check)  
**Test:** apps/api/modules/sales/tests/jobs.test.ts (mark overdue, generate reminder events)  
**Verify:** `cd apps/api && npm test -- --testPathPattern="sales/jobs"` — passes

---

## Phase 5 — Finance Module

### Task 5.1: OrganizationBankAccount + Expense (double-entry ledger)
**Files:** apps/api/modules/finance/expenseService.ts, apps/api/modules/finance/bankAccountService.ts, routes  
**Test:** apps/api/modules/finance/tests/expense.test.ts (create expense, ledger entry, approve/pay/void workflow)  
**Verify:** `cd apps/api && npm test -- --testPathPattern="finance/expense"` — passes

### Task 5.2: ManufacturingCostLedgerEntry (overhead absorption)
**Files:** apps/api/modules/finance/costLedgerService.ts  
**Test:** apps/api/modules/finance/tests/costLedger.test.ts (allocate overhead to production orders, compute fully absorbed cost)  
**Verify:** `cd apps/api && npm test -- --testPathPattern="finance/costLedger"` — passes

---

## Phase 6 — Frontend Overhaul

### Task 6.1: Connect web to @merlin/shared types
**Files:** apps/web/src/lib/api.ts (generated client from shared types), apps/web/src/hooks/  
**Test:** apps/web/tests/shared-types.test.ts — verify types compile from @merlin/shared  
**Verify:** `cd apps/web && npx tsc --noEmit` — no type errors

### Task 6.2: Shared UI kit (Button, Input, Table, Dialog, StatCard)
**Files:** apps/web/src/components/shared/  
**Verify:** Storybook or visual check — components render without errors

### Task 6.3: Module-based pages (Inventory, Sales, Manufacturing, Finance)
**Files:** apps/web/src/modules/inventory/, apps/web/src/modules/sales/, apps/web/src/modules/manufacturing/, apps/web/src/modules/finance/  
**Verify:** `cd apps/web && npm run build` — builds successfully

### Task 6.4: i18n with Lingui
**Files:** apps/web/src/i18n/, locale messages  
**Verify:** `cd apps/web && npm run i18n:extract` — extracts messages

---

## Phase 7 — Verification & Finishing

### Task 7.1: Full test suite
**Verify:** `cd apps/api && npm test` — all tests pass  
**Verify:** `cd apps/web && npm test` — all tests pass

### Task 7.2: Docker Compose up
**Verify:** `docker compose up -d` — all services healthy, `docker compose logs` no errors

### Task 7.3: SKILLS.md + CONTRIBUTING.md
**Files:** SKILLS.md, CONTRIBUTING.md, ROADMAP.md

### Task 7.4: Commit all changes
**Verify:** `git status` clean, `git log --oneline -5` shows feature commits
