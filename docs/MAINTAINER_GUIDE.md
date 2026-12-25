---
status: active
last_verified: 2026-12-25
audience: maintainers-operators-and-ai
sensitivity: internal
---

# ARSC Leaderboard Maintainer Guide

This guide corrects the operational interpretation of older README/marketing statements. Current source, contracts, SQL, and dated verification artifacts are authoritative.

## Last-known status

| Stage | Capability | Evidence boundary |
| --- | --- | --- |
| 3 | Restricted participation workflow | Remotely committed and verified in preserved closeout. |
| 4 | Shared identity and minimized public reads | Remotely verified. |
| 5 | Configurable scoring and snapshots | Remotely verified. |
| 6 | Competition proposals and tracks | Remotely verified. |
| 7 | Case messages, notifications, rejection reasons, guarded deletion, mobile routes | Live on production since 2026-12-06 (35 checks, 0 FAIL). |
| 8 | Periods with archives, member roster, recorded achievements, standings read live from Rapor | Local tests passed 2026-12-25. **SQL and frontend not released yet.** Runbook: `deployment/remote/stage8_periods_runbook.md`. |

Remote state can change after this date. Recheck it. In particular, never deploy the Stage 8 frontend against a database that lacks its Stage 8 objects.

## Product behavior

Members can link shared identity, inspect rankings and participation state, submit achievements/evidence, and propose missing competitions/tracks. Administrators manage competitions, configurable scoring, proposals, and participation review. Stage 7 locally adds member/admin conversations, internal notes, notifications, required visible rejection reasons, and narrowly guarded permanent deletion.

The current notification model refreshes when opened, on window focus, and periodically. Do not call it realtime unless a database subscription is actually present and verified. Do not restore the old “top 10” product description without checking current ranking behavior.

Since Stage 8 the standings come from one public function, `get_leaderboard_standings(period)`. It merges three sources per member and competition and keeps the highest points: the Rapor release chosen for the period, approved submissions, and achievements recorded by admins. Archiving a period stores the finished standings, so later changes do not reach it. Officers follow `MULAI_DI_SINI/BACA_DULU.md`.

## Critical boundaries

- Rapor owns private report data. Leaderboard consumes only versioned contract/RPC surfaces.
- Halo and Leaderboard share authentication/identity infrastructure but not unrestricted product data.
- Historical scores are snapshots; edits to rules must not rewrite awarded history unexpectedly.
- Permanent competition deletion is exceptional: archived state, exact-title confirmation, and no historical references are required.
- Evidence URLs, identity links, scores, proposals, messages, and internal notes are restricted according to role.

## Verification commands

```powershell
npm ci
npm run lint
npm run test:ci
npm run build
```

Additional suites:

- `npm run test:db`: every stage and its checks on an in-memory Postgres (PGlite). No Docker needed.
- `npm run test:e2e`: Playwright against `tests/e2e/supabase-sim.mjs`, which runs the real SQL with synthetic people. It never uses `.env.local`.

Do not point database or browser automation at production accounts. Build/unit success alone does not verify remote policies or stage deployment.

## Stage 7 remote release

Use `deployment/remote/stage7_operations_runbook.md`. Preserve these gates as separate operator actions:

1. Confirm project and frontend commit.
2. Back up/establish rollback.
3. Run enhanced read-only preflight.
4. Review protected fingerprints and zero unexpected drift.
5. Obtain explicit approval for Stage 7 SQL.
6. Apply only the Stage 7 script.
7. Run `verify_stage7_operations.sql` and database tests.
8. Release the compatible frontend.
9. Smoke member and admin roles with synthetic records.
10. Save a dated remote closeout.

Never use an undifferentiated `db push` for the shared production project.

## Definition of ready

A change is ready when lint, unit/sync/contract tests, build, relevant isolated DB/E2E tests, privacy review, and cross-consumer contract checks pass. A production stage additionally requires remote preflight, explicit approval, verification, role smoke evidence, and rollback readiness.

## Local verification note (2026-08-15)

Lint passed with 8 Fast Refresh warnings and no errors. All 35 unit/static tests, 5 Rapor synchronization tests, the Rapor-Leaderboard contract, and the production build passed. Local database and Playwright suites were not run; this result does not change Stage 7's recorded remote status.

## Planned deployment change: one ARSC domain (2026-09-28)

The owner approved serving Leaderboard at `https://<domain>/app/leaderboard` through Next.js Multi-Zones. The main zone is the new `adsurkasur/arsc-home` repo. **Not implemented yet.** Read `docs/MULTI_ZONE_MIGRATION.md` before changing `next.config.ts`, image and asset paths, or auth redirect URLs.

- **Release gate:** the basePath change must not reach production before Stage 7R is complete (see the Stage 7 remote release section above).
- After migration, Leaderboard and Halo share one origin, so their Supabase session cookie is shared (owner-approved SSO) and logout is shared too.
- `src/proxy.ts` was inactive because `app/` is at the repository root. It was removed on 2026-12-25; the browser client refreshes the session.
- Cross-system map: arsc-home `docs/ECOSYSTEM.md` and `docs/MULTI_ZONES_RUNBOOK.md`. Umbrella context: `ARSC_SYSTEM_HANDOFF_ADDENDUM_2026-09-28.md` in the managed ARSC workspace.
