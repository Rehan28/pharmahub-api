# pharmahub-api

REST API for **PharmaHub**, an online pharmacy for consumers (B2C) and businesses (B2B).

## Requirements

- Node.js 22 or newer
- pnpm (`npm install -g pnpm`, or `corepack enable pnpm`)
- Docker Desktop (runs Postgres, Redis and Adminer locally)

## Run locally

1. **Install dependencies.** This also runs `prisma generate` to build the typed database client.

   ```bash
   pnpm install
   ```

2. **Create your `.env`.** It's gitignored; never commit it.

   ```bash
   cp .env.example .env
   ```

   Then set your own `SEED_SUPER_ADMIN_PASSWORD` (12+ characters). The seed refuses the example
   value, because it's public, and only seeds a database on this machine unless you set
   `SEED_ALLOW_REMOTE=true`. If port 5432 or 8080 is already
   in use on your machine (for example by a locally installed Postgres), change `POSTGRES_PORT` /
   `ADMINER_PORT`, and use the same Postgres port in `DATABASE_URL`.

3. **Start Postgres, Redis and Adminer.** Waits until Postgres and Redis are healthy.

   ```bash
   pnpm db:up
   ```

4. **Create the tables** by applying the migrations in `prisma/migrations`.

   ```bash
   pnpm db:migrate
   ```

5. **Create the super admin** from the `SEED_SUPER_ADMIN_*` values in `.env`. Safe to run again.

   ```bash
   pnpm db:seed
   ```

6. **Start the API.**

   ```bash
   pnpm dev
   ```

   Check it: `curl http://localhost:3000/health` returns `{"status":"ok"}` (the process is alive), and
   `curl http://localhost:3000/ready` returns `{"status":"ready"}`, or 503 `{"status":"unavailable"}`
   while the database can't be reached. If `DATABASE_URL` is
   missing or Postgres isn't reachable, the API stops at startup with a one-line error saying why.

### Look at the data

- **Adminer:** open <http://localhost:8080> (or your `ADMINER_PORT`). System **PostgreSQL**, server
  **postgres**, and the user, password and database from your `.env` (`POSTGRES_*`).
- **Prisma Studio:** `pnpm db:studio`, then open <http://localhost:5555>.

### Stop or reset

| Command                  | What happens                                                       |
| ------------------------ | ------------------------------------------------------------------ |
| `pnpm db:down`           | Stops and removes the containers. **Your data is kept** (volumes). |
| `docker compose down -v` | Also deletes the volumes: **all local data is gone**.              |

The data lives in two Docker volumes, `pharmahub_pgdata` (Postgres) and `pharmahub_redisdata`
(Redis): Compose prefixes them with the project name `pharmahub`. `docker volume ls` shows them,
and these are exactly what `down -v` deletes. After `down -v`, run `pnpm db:up`, `pnpm db:migrate`
and `pnpm db:seed` again.

### Changing the database schema

Edit `prisma/schema.prisma`, then run `pnpm db:migrate --name <what-changed>`. Commit the new folder in
`prisma/migrations`. Never edit a migration that has already been merged: add a new one instead.
Outside your laptop, migrations are applied with `pnpm db:deploy`; see "Releases and migrations" in
[CLAUDE.md](CLAUDE.md).

## Scripts

| Script              | Description                                           |
| ------------------- | ----------------------------------------------------- |
| `pnpm dev`          | Start the API and reload on file changes              |
| `pnpm typecheck`    | Type-check with the TypeScript compiler               |
| `pnpm lint`         | Lint with ESLint (`pnpm lint:fix` to auto-fix)        |
| `pnpm test`         | Run the tests once with Vitest                        |
| `pnpm format:check` | Check formatting with Prettier (`pnpm format` to fix) |
| `pnpm db:up`        | Start Postgres, Redis and Adminer in Docker           |
| `pnpm db:down`      | Stop the Docker services (data is kept)               |
| `pnpm db:migrate`   | Create/apply Prisma migrations (development)          |
| `pnpm db:deploy`    | Apply committed migrations only (CI and releases)     |
| `pnpm db:seed`      | Create or update the local super admin                |
| `pnpm db:studio`    | Open Prisma Studio to browse the data                 |
| `pnpm build`        | Compile to `dist/`                                    |
| `pnpm start`        | Run the compiled build                                |

## Contributing

Read [CLAUDE.md](CLAUDE.md) for conventions. In short: branch from `develop` as
`<type>/PHARM-<id>-<short-name>`, open a PR into `develop`, and wait for CI and review.

## Docs

- [Scope](docs/scope.md)
- [Backlog](docs/backlog.md)
- [Sprint 1](docs/sprints/sprint-1.md)
