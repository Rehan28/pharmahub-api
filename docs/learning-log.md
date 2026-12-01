# Learning log

One entry per day: what I learned, one thing that confused me, and the day's interview question with my answer.

## 2026-12-01 (Day 1, PHARM-101)

- **Learned:** A test you've never seen fail proves nothing. Writing tests for odd PORT values (`3e3`, `0x1F90`, `" 3000 "`) found a real bug that typecheck and lint missed, because `Number()` accepts them all. Keeping `createApp()` in `app.ts`, separate from `listen()` in `index.ts`, lets Supertest test the API in memory without opening a port.
- **Confused by:** Why "Closes #1" didn't close PHARM-101. GitHub only acts on closing keywords when a PR merges into the default branch (`main`), and our feature PRs go into `develop`. So the ticket has to be moved by hand, or closed by the release PR into `main`.
- **Interview question:** "Explain your Git branching strategy. Why is main protected, and how does code get there?" **My answer:** We use `main` for released code and `develop` for integration. I branch from `develop` for each ticket, open a PR back into `develop`, and when a set of features is tested we open a release PR from `develop` into `main`. Both branches are protected: no direct pushes, even for admins, and a PR can only merge when the `ci` check (typecheck, lint, format, tests, build) passes on an up-to-date branch and all review conversations are resolved. That way nothing reaches `main` without passing CI and going through a PR. The gap today is that required approvals are 0, because I'm the only collaborator. Once Nadia joins, I'd require 1 approval from a code owner.
