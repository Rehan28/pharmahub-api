# Sprint 1 — PharmaHub API foundation

- **Repo:** pharmahub-api
- **Start:** 2026-11-29 (Day 1)
- **Length:** 6 working days
- **Capacity:** 6 days × 3 h = **18 hours** (planning assumption: 1 point ≈ 1 hour)

## Sprint goal

By the end of Sprint 1, pharmahub-api runs locally in Docker on a PostgreSQL schema designed for the whole platform, with a typed Express foundation and working register/login/refresh authentication.

## Committed tickets

| Ticket              | Title                                           | Points | Depends on    |
| ------------------- | ----------------------------------------------- | ------ | ------------- |
| PHARM-101           | Repos, team workflow and backlog setup          | 3      | —             |
| PHARM-102           | Docker, PostgreSQL & Prisma setup               | 2      | 101           |
| PHARM-103           | Database design (ERD) for the whole platform    | 5      | —             |
| PHARM-104           | Express + TypeScript architecture               | 3      | 101           |
| PHARM-105           | Authentication: register, login, refresh tokens | 5      | 102, 103, 104 |
| **Total committed** |                                                 | **18** |               |

## Stretch

| Ticket    | Title                                            | Points | Depends on |
| --------- | ------------------------------------------------ | ------ | ---------- |
| PHARM-106 | RBAC, first automated tests & CI — Week 1 review | 3      | 103, 105   |

Rule: if PHARM-106 hasn't started by Day 5, move it to Sprint 2.

**Total including stretch:** 21 points (3 over capacity).

## Suggested order

101 → (102 + 103 + 104 in parallel) → 105 → 106 (stretch)

## Risks

| Ticket    | Main risk                                                                                                                | Mitigation                                                                                         |
| --------- | ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| PHARM-101 | The backlog is thin: PHARM-102 to PHARM-106 don't exist as issues on the board yet.                                      | Create the issues and add them to the Pharmacy Project board early on Day 1.                       |
| PHARM-102 | Docker Desktop / WSL2 setup on Windows can eat a whole session. Writing Prisma models before the ERD means redoing them. | Get a bare Postgres container running first, and take the first migration from the ERD.            |
| PHARM-103 | Over-designing "the whole platform" (products, batches/expiry, inventory, suppliers, orders, prescriptions, users).      | Timebox it and model only the core entities this sprint. Trim scope here first if points run over. |
| PHARM-104 | Fiddling with tooling (folder layout, linting, path aliases, config) instead of shipping a minimal skeleton.             | Ship a minimal working skeleton first, then refine it.                                             |
| PHARM-105 | Security details: password hashing, refresh-token rotation and revocation, token storage, secrets in git.                | Keep secrets in `.env` (gitignored) and write down the token rotation approach before coding.      |
| PHARM-106 | Last in the chain, so it gets squeezed first. CI needs a Postgres service in GitHub Actions.                             | It's a stretch goal; the Day 5 cut-off decides whether it moves to Sprint 2.                       |
