# Contributing to Merlin Lite

Merlin Lite is a garment manufacturing platform (inventory, production, sales, finance). We welcome contributions that follow the project's architecture and testing standards.

## Getting Started

1. Clone the repo: `git clone git@github.com:ShakyaAbi/Merlin-GarmentFac.git`
2. Copy `.env.example` to `.env` and fill in values (DATABASE_URL, JWT_SECRET, etc.)
3. Start infrastructure: `docker compose up -d db redis`
4. Install dependencies: `npm install` (root workspaces install api, web, shared)
5. Generate Prisma client: `cd apps/api && npx prisma generate`
6. Run migrations: `cd apps/api && npx prisma migrate dev`
7. Start dev: `npm run dev` (runs API + web concurrently)

## How to Contribute

### 1. Pick an issue
Look for issues labeled `good first issue` or check the [ROADMAP.md](ROADMAP.md).

### 2. Create a branch
```bash
git checkout -b feature/<your-feature-name>
```

### 3. Follow TDD
Write a failing test first, then implement to make it pass, then refactor. Tests live in:
- API: `apps/api/modules/<module>/tests/`
- Web: `apps/web/tests/`

### 4. Follow module conventions
Each backend module has: `repositories/`, `services/`, `routes.ts`, `events.ts`, `jobs.ts`, `module.ts`, `tests/`. New modules should mirror this structure.

### 5. Run tests before submitting
```bash
# API modules
cd apps/api && npx jest modules/ --no-coverage

# Web
cd apps/web && npx vitest run

# TypeScript
cd apps/web && npx tsc --noEmit
cd apps/api && npx tsc --noEmit
```

### 6. Commit and push
```bash
git add .
git commit -m "feat: <module>: <description>"
git push origin feature/<your-feature-name>
```
Open a pull request against `main`.

## Code Style

- TypeScript strict mode, no `any` where avoidable
- Zod schemas for all input validation (shared in `packages/shared/`)
- `AppError` + `ERROR_CODES` for error handling
- Domain events via `eventBus.emit()` from service layer
- BullMQ for background jobs (no node-cron)
- Prettier formatting (run `npx prettier --write` before committing)

## Community

- Discuss on GitHub Discussions
- Report bugs via GitHub Issues
- Feature requests welcome with a design proposal

## License

See LICENSE file.
