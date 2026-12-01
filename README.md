# pharmahub-api

REST API for **PharmaHub**, an online pharmacy for consumers (B2C) and businesses (B2B).

## Requirements

- Node.js 22 or newer
- pnpm (`npm install -g pnpm`, or `corepack enable pnpm`)

## Getting started

```bash
pnpm install
cp .env.example .env   # optional; PORT defaults to 3000
pnpm dev
```

Check it's running: `curl http://localhost:3000/health` returns `{"status":"ok"}`.

## Scripts

| Script              | Description                                           |
| ------------------- | ----------------------------------------------------- |
| `pnpm dev`          | Start the API and reload on file changes              |
| `pnpm typecheck`    | Type-check with the TypeScript compiler               |
| `pnpm lint`         | Lint with ESLint (`pnpm lint:fix` to auto-fix)        |
| `pnpm test`         | Run the tests once with Vitest                        |
| `pnpm format:check` | Check formatting with Prettier (`pnpm format` to fix) |
| `pnpm build`        | Compile to `dist/`                                    |
| `pnpm start`        | Run the compiled build                                |

## Contributing

Read [CLAUDE.md](CLAUDE.md) for conventions. In short: branch from `develop` as
`<type>/PHARM-<id>-<short-name>`, open a PR into `develop`, and wait for CI and review.

## Docs

- [Scope](docs/scope.md)
- [Backlog](docs/backlog.md)
- [Sprint 1](docs/sprints/sprint-1.md)
