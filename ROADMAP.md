# Merlin Lite — Roadmap

## Completed (Phase 1–6)

- **Core infrastructure**: Zod-validated config, Prisma db client, in-memory event bus, BullMQ job queue, module registry with topological mount ordering, Docker Compose (Postgres, Redis, API, Web, Worker)
- **Shared types package** (`@merlin/shared`): Zod schemas + inferred TS types for inventory, manufacturing, sales, org, currency, pagination — imported by both API and web
- **Inventory module**: RawMaterial CRUD, append-only StockLedger (double-entry), Supplier + SupplierLedgerEntry, Purchase + PurchaseItem + PurchasePayment (transactional), low-stock alerts, BullMQ low-stock-check job
- **Manufacturing module**: BillOfMaterials (+lines), WorkOrder lifecycle (DRAFT→MATERIAL_ISSUED→IN_PROGRESS→COMPLETED→CANCELLED with timestamps), ProductionIssue (stock deduction), ProductionCompletion, MRP net requirements job
- **Sales module**: Customer + double-entry CustomerLedgerEntry, SalesOrder state machine, SalesInvoice with fiscal-year numbering, payment application with due validation, credit notes, overdue-invoice detection job
- **Finance module**: Expense CRUD with double-entry ledger, OrganizationBankAccount, ManufacturingCostLedgerEntry (overhead absorption: fullyAbsorbedCost = baseCost + allocatedOverhead)
- **Frontend overhaul**: @merlin/shared types, shared UI kit (Button, Input, Table, Dialog, StatCard), module-based pages, Lingui i18n (en/np), TanStack Query server state, React Hook Form + Zod forms, App.tsx rewired to module pages

## In Progress / Next

- **Central module wiring**: wire all module registrations into `apps/api/src/main.ts` via `moduleRegistry.mountAll(app)`
- **Prisma migrations**: generate and run migrations for new models (StockLedger, BOM, WorkOrder, etc.)
- **Auth middleware**: JWT + RBAC integration across all module routes
- **Frontend pages for manufacturing/finance modules** (BOM list/create, work order list, expense list done; remaining detail pages)

## Near Term (Next 2-4 weeks)

- **OpenAPI/Swagger regeneration** for all new module routes
- **API integration tests** (supertest against real test DB) for critical paths: purchase→stock ledger, work order→production issue/completion, invoice→payment
- **Docker Compose end-to-end**: `docker compose up` brings up full stack, health checks pass
- **Worker process**: separate BullMQ worker container running jobs
- **CI pipeline**: GitHub Actions running tests on push/PR

## Medium Term (1-3 months)

- **GraphQL or typed SDK** layer (optional, REST+Zod contracts are primary)
- **Real-time updates** (SSE or WebSocket) for low-stock alerts and production status
- **Multi-org support**: organization-scoped data isolation across all modules
- **Reporting dashboard**: inventory valuation, production efficiency, sales aging
- **Mobile-responsive** all pages

## Long Term

- **Plugin/extension system** for custom garment workflows (cutting, embroidery, washing)
- **ML integration**: demand forecasting, anomaly detection (existing `apps/ml/` service)
- **Cloud deployment**: Helm charts, managed Postgres/Redis

## Non-Goals (YAGNI)

- Multi-region deployment
- Native mobile app
- GraphQL as primary API (REST + typed Zod contracts sufficient)
