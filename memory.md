- [API Implementation](api-implementation.md) — Implemented Express + Prisma + Zod API server in apps/api/src/ (health endpoint verified)
- [Phase 2 Plan](phase-2-plan.md) — Main Visual: OrbitControls, clickable hotspots, stage-synced camera, component highlight. DONE — pnpm typecheck + pnpm build pass clean.
- [Session Recap](session-2026-11-30-recap.md) — Phase 2 completed and verified; tsconfig path mapping fix for OrbitControls types.
- [Phase 3 Recap](phase-3-recap.md) — Component Config: frontend catalog wired to real /api/v1/products endpoint (replacing demo CATALOG). All catalog consumers async; pnpm typecheck + pnpm build clean.
- [Phase 3 Complete](phase-3-complete.md) — PostgreSQL running (Docker `rigverse-postgres` on localhost:5432), DB migrated + seeded (15 tables, 3 sellers, 8 products), API + web verified end-to-end. Phase 3 FULLY COMPLETE.

# Quick Start
Type `Time to grind buddy` at the beginning of a session to resume where we left off.

# Quicksave
Type `pack the batch` at any time to save current session progress to memory files (session recap + MEMORY.md index update) before wrapping up.

Running services:
- PostgreSQL: Docker container `rigverse-postgres` on localhost:5432 (DATABASE_URL: postgresql://rigverse:rigverse@localhost:5432/rigverse?schema=public)
- API: port 4000 (started via `cd apps/api && pnpm run dev`, running in background)

Working dirs: `C:\Users\user\GOOFEDMIND\apps\web` (frontend), `C:\Users\user\GOOFEDMIND\apps\api` (backend)
