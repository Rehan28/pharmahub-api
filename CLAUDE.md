# CLAUDE.md: pharmahub-api

Rules and conventions for the PharmaHub API. Read this before changing anything. If a rule here
conflicts with a request, say so instead of silently breaking it.

## What this is

Backend for **PharmaHub**, an online pharmacy: B2C retail plus B2B wholesale. PharmaHub is the only
seller. See `docs/scope.md` for what's in and out of scope and `docs/backlog.md` for user stories.

- **Team:** Rakibul (backend, junior), Nadia (senior backend, owns API reviews), Sadia (PM, owns scope and backlog).
- **Tickets:** `PHARM-<n>` issues on the PharmaHub GitHub Project board. All tickets, including frontend ones, live as issues in this repo.

## Stack

- Node.js 22, TypeScript 6 (strict), Express 5, ES modules (`"type": "module"`)
- pnpm (version pinned in `package.json` → `packageManager`)
- PostgreSQL + Prisma (from PHARM-102), Docker for local services
- ESLint 10 (typescript-eslint, type-aware) + Prettier

## Commands

| Command                             | Does                                                              |
| ----------------------------------- | ----------------------------------------------------------------- |
| `pnpm install`                      | Install dependencies. CI uses `--frozen-lockfile`.                |
| `pnpm dev`                          | Run `src/index.ts` with reload on save. Loads `.env` if present.  |
| `pnpm typecheck`                    | `tsc --noEmit`. Must pass before every commit.                    |
| `pnpm lint` / `pnpm lint:fix`       | ESLint. Must pass before every commit.                            |
| `pnpm test`                         | Vitest + Supertest, once (`vitest run`). CI runs it.              |
| `pnpm format` / `pnpm format:check` | Prettier. CI runs the check.                                      |
| `pnpm build` / `pnpm start`         | Compile to `dist/` and run it.                                    |
| `pnpm db:up` / `pnpm db:down`       | Start / stop Postgres, Redis, Adminer in Docker (data is kept).   |
| `pnpm db:migrate`                   | `prisma migrate dev`: create and apply migrations locally.        |
| `pnpm db:deploy`                    | `prisma migrate deploy`: apply committed migrations, never reset. |
| `pnpm db:seed`                      | Upsert the local super admin from `SEED_SUPER_ADMIN_*`.           |
| `pnpm db:studio`                    | Prisma Studio.                                                    |

Before saying work is done, run `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test` and report the result.

## Layout

```
src/        application code (app.ts builds the app, index.ts starts it, config/env.ts loads and validates env)
src/lib/    shared helpers: prisma.ts (the single PrismaClient), password.ts (bcrypt), email.ts (normalizeEmail)
src/generated/  Prisma client, built by `prisma generate` on install. Gitignored: never edit or commit
scripts/    plain-JS tooling scripts (postinstall.mjs runs prisma generate, skipped in production installs)
prisma/     schema.prisma, migrations/ (committed), seed.ts; config in prisma.config.ts at the root
tests/      automated tests: Vitest + Supertest (runner added in PHARM-101; RBAC tests in PHARM-106)
docs/       scope, backlog, sprint plans, ERD
.github/    CI workflow, PR and issue templates, CODEOWNERS
```

The detailed module structure arrives with PHARM-104. Update this section when it does.

## Code conventions

- **Imports:** relative imports end in `.js` (`import { createApp } from './app.js'`). This is required by NodeNext ESM. Use `import type` for type-only imports.
- **No `any`.** Use `unknown` and narrow it. Don't disable lint rules inline without a comment explaining why.
- **Validate every request** body, query and params at the edge before using them.
- **Errors:** never leak stack traces, SQL or internal ids in responses. Return a consistent JSON error shape (defined in PHARM-104).
- **Config** comes from environment variables, read and validated in one place: `src/config/env.ts` (`loadEnv()`). Pass the validated values down (e.g. `initPrisma(config.databaseUrl)`); library code never reads `process.env`. Two deliberate exceptions, both outside the running app: `prisma.config.ts` (the Prisma CLI loads it on its own and reads only `DATABASE_URL`) and `prisma/seed-config.ts` (the seed's own `SEED_*` variables). Every new variable goes in `.env.example`.
- **Money** is stored as integers in the smallest currency unit, never floats.
- **Dates** are stored in UTC (`@db.Timestamptz(3)` in Prisma).
- **Database:** startup calls `initPrisma(databaseUrl)` once; everything else uses `getPrisma()` from `src/lib/prisma.ts`. Never create another `PrismaClient`. Prisma names are camelCase, Postgres names snake_case (`@map` / `@@map`). Never edit a merged migration: add a new one.
- **Prisma version:** keep `prisma` and `@prisma/client` on the same version. Prisma's npm `latest` tag can point to a release candidate, so pin versions explicitly.
- Logging: `console.info` / `console.warn` / `console.error` only (until a logger is added). Never log passwords, tokens, prescription files or full personal data.

## Releases and migrations

- **`db:migrate` (`migrate dev`) is for laptops only.** It can offer to reset the database when it
  detects drift. Never run it against CI, staging or production.
- **`db:deploy` (`migrate deploy`) is the release command.** It applies committed migrations in order
  and never resets. CI runs it against a fresh Postgres on every PR.
- **Run it once per release, as its own step** (a release job or init container), before the new app
  version starts. Never on app startup: replicas starting together would race.
- **The Prisma CLI is a devDependency,** so the release step runs from the build image (or a small
  migrate image), not the runtime image. A production-only install (`pnpm install --prod`) skips
  `prisma generate`: the compiled client is already in `dist/generated/prisma`.
- **Rollback = redeploy the previous app version on the new schema.** Prisma has no down migrations.
  So every migration must work with the app version still running: expand (add the new column or
  table) → migrate the code and data → contract (drop the old column) in a later release.

## Security rules (non-negotiable)

- Never commit secrets, `.env` files, tokens or real customer data.
- Hash passwords with a slow hash (argon2 or bcrypt). Never store or log them in plain text.
- Check authorization on every endpoint: a user may only read or change their own data unless their role allows more. Treat "user A can read user B's order by changing the id" (IDOR) as a blocker.
- Prescription files and trade licence documents are private: never served from a public URL.
- Database changes that must succeed or fail together (stock reservation, order + payment) run in a transaction.

## Git workflow

- `main` = released code. `develop` = integration. Both are protected: no direct pushes, PR required, the `ci` check must pass, conversations must be resolved.
- Branch from `develop`: `<type>/PHARM-<id>-<short-name>`, e.g. `feat/PHARM-105-auth-refresh`. Types: `feat`, `fix`, `chore`, `docs`, `test`, `refactor`, `ci`.
- Commits use Conventional Commits: `feat(auth): add refresh token rotation (PHARM-105)`.
- PRs target `develop` and fill in the PR template. `develop` → `main` is a release PR.
- Never force-push to `main` or `develop`. Never rewrite history that's already pushed to a shared branch.
- CI job id is `ci`. It's the required check, so don't rename it without updating branch protection.

## Definition of done

1. Every acceptance criterion on the ticket is met and demonstrated in the PR.
2. `typecheck`, `lint`, `format:check` and tests pass in CI.
3. New behaviour has tests (from PHARM-106 on).
4. Docs, `.env.example` and this file are updated if behaviour or conventions changed.
5. Reviewed and approved, conversations resolved, merged into `develop`, ticket moved to QA.

## Board

Status columns: **Backlog → To do → In progress → In review → QA → Done**.
Labels: `backend`, `frontend`, `devops`, `test` (plus `stretch` for sprint stretch goals).
Move your ticket to **In review** when the PR is opened and to **QA** when it's merged into `develop`.
