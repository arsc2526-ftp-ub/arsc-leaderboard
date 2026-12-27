# Activity Log

### [2026-12-27 23:44] [Claude Code / Layout and logo follow arsc-home]
- **Goal**: The owner noticed that arsc-home, Printing, and Leaderboard did not line up, and asked for arsc-home to be the reference.
- **Actions**:
  - Content width, page margins, title sizes, page headers, top bar, and footer now match arsc-home (DEC-009).
  - The logo uses the same sizes as arsc-home.
  - The Halo position `STAF` is shown as "Staf". Members promoted at the midterm meeting are no longer called "Anggota Muda"; their data changes through `ARSC/misc/sql-produksi/16-staf.sql`, applied on 28 December 2026 with the owner's approval.
  - Four achievements missing from the standings were added through `ARSC/misc/sql-produksi/14-prestasi-leaderboard.sql` on the same day.
- **Files**: `app/`, `src/components/layout/`, `src/lib/sharedProfile.ts`, `tailwind.config.ts`, `logs/*`.
- **Verification**: Unit, database, and 14 browser tests, tsc, ESLint, and `next build` pass. Checked at 390, 768, and 1280 px. Both SQL files reported PASS in `arsc-test`, then in `arsc`. The live standings show 78 achievements from 37 members.

### [2026-12-25 18:04] [Claude Code / Rapor link variable connected again]
- **Goal**: Restore linking an account to its Rapor data.
- **Actions**: `RAPOR_ACCESS_CODE_PEPPER` is a Vercel team variable and did not move with the project. With the owner's approval it was linked to this project, and the same commit was redeployed. The variable's value was corrected at 18:41 and the site was redeployed once more.
- **Files**: `logs/ACTIVITY_LOG.md`.
- **Verification**: Public pages open normally. Linking an account was not tried, because it needs a signed-in member and a real code.

### [2026-12-25 17:06] [Claude Code / Clear sign-in feedback, Singapore region, security headers]
- **Goal**: Make every ARSC sign-in show what it is doing, as part of the security review of all five sites.
- **Actions**:
  - Sign-in and sign-up errors are now in Indonesian and stay on the form. The button stays busy until the next page opens.
  - Signing out only ends the session on this site. It used to sign the account out of every ARSC site.
  - Server functions run in Singapore (`sin1`), next to the database. They ran in the United States before.
  - Basic security headers; other sites can no longer frame this one.
  - Reviewed the functions visitors can call: each one checks the signed-in user itself, so nothing changed there.
- **Files**: `app/auth/page.tsx`, `src/hooks/useAuth.tsx`, `next.config.ts`, `vercel.json`, `logs/*`.
- **Verification**: tsc and ESLint without errors, unit 42/42, sync 5/5, database 30/30, Rapor contract passed, build passes, Playwright 14/14. Released on 25 December 2026 after the owner approved.

### [2026-12-25 11:29] [Claude Code / New logo and shared browser icon]
- **Goal**: Use the HD ARSC logo and the same browser icon as every other ARSC site.
- **Actions**: Replaced `arsc-logo.png`, `favicon.ico`, and `ikon-apple.png`. The icon link pointed to `/favico.ico`, which does not exist; it now points to the real files. This site does not name the faculty, so no text changed.
- **Files**: `public/*`, `app/layout.tsx`, `logs/*`.
- **Verification**: Unit, sync, and Rapor contract tests pass, the production build succeeds, and Playwright passes 14/14. The home page was checked at 375 and 1280 px.

### [2026-12-25 10:53] [Claude Code / Release of Stage 8]
- **Goal**: Release the periods, member roster, and live Rapor standings after the owner applied the SQL.
- **Actions**: The owner ran the preflight and Stage 8 SQL in the production SQL Editor and reported every row as PASS (111 members in the standings). Then committed and pushed the frontend.
- **Verification**: Before the push: tsc and ESLint clean, unit 42/42, sync 5/5, database 30/30, contract passed. Playwright 14/14 passed on the same code.
- **Files**: `logs/ACTIVITY_LOG.md`.

### [2026-12-25 10:20] [Claude Code / Stage 8 rehearsed and applied to arsc-test]
- **Goal**: Prove the Stage 8 SQL fits the real schema before asking to run it on production.
- **Actions**: Ran preflight, apply, and verify on a RAM-only restore of the 24 December production backup, then on `arsc-test` after an encrypted backup of it.
- **Verification**: Preflight 7/7 PASS and verify 8/8 PASS on both, with 111 members in the standings. Nothing was changed in `arsc`.
- **Files**: `logs/ACTIVITY_LOG.md`.

### [2026-12-25 06:50] [Claude Code / Periods, members, live Rapor standings, and arsc-home design]
- **Goal**: Make the standings follow Rapor live, let officers run a whole period without a programmer, and match the arsc-home design (owner request, priority 2).
- **Actions**:
  - Stage 8 SQL with preflight, verification, rollback, and runbook: periods with frozen archives, a member roster on top of Rapor, achievements recorded by admins, admin access, and one public function for the standings.
  - New public pages and a new admin panel with six tabs: Pengajuan, Usulan, Anggota, Kompetisi, Periode, Akses. Members can be pasted from Excel, and achievements are downloaded as a CSV for Rapor.
  - The contract now covers the standings and the CSV, and is checked in both repos.
  - `test:db` runs every stage on an in-memory Postgres instead of Docker. The browser tests run against a Supabase simulation with the real SQL and synthetic people.
  - Upgraded Next.js to 16.5.3 because 16.3.5 has critical advisories, and removed 26 unused packages, 28 unused UI files, the inactive `src/proxy.ts`, and superseded loose scripts.
  - Vercel now installs with npm. It used a bun lockfile from January that no longer matched `package.json`.
  - Removed the setting that let the image optimiser fetch from any website.
  - Officer guide in `MULAI_DI_SINI/BACA_DULU.md`, new README, and updated maintainer guide.
- **Verification**: lint 0 errors, unit 42/42, sync 5/5, contract passed in both repos, database 30/30, browser 14/14, production build passed, `npm audit` 0 findings. Screenshots reviewed at 375 and 1280 px. The Rapor pipeline test confirms that an achievement from the Leaderboard CSV is marked and not counted twice.
- **Not done**: Stage 8 SQL has not been run on `arsc-test` or production, and nothing has been released. Real accounts, real phones, and the npm install on Vercel are untested.

### [2026-12-06] [Vero + Kael / Stage 7R Production Closeout & Multi-Zones Merge]
- **Goal**: Close out Stage 7R on production Supabase `arsc` (`jyznguhencjwtzupxjjk`) and merge `feat/multi-zone-basepath` into `main`.
- **Actions**:
  - Owner executed `deployment/remote/stage7_operations.sql` manually in Supabase SQL Editor on `arsc`.
  - Kael completed read-only post-verification (`verify_stage7_operations.sql`): `35` checks, `18 PASS`, `17 OBSERVED`, `0 FAIL`; both new Stage 7 tables (`leaderboard_case_messages` with 3 backfilled rows, `leaderboard_notifications` with 0 rows) have RLS enabled, 7 functions locked with `search_path=""`, 2 triggers active, FKs set to `ON DELETE RESTRICT`, and all 8 protected table fingerprints + 7 identity functions + 2 `auth.users` triggers 100% intact.
  - Merged `origin/feat/multi-zone-basepath` into `main` cleanly (resolved `logs/ACTIVITY_LOG.md` only).
- **Verification**: `npm run test:ci`, `npx tsc --noEmit`, `npx next build --webpack` post-merge.

### [2026-12-06] [Vero + Reno / Align Rapor link policy & arsc-test Stage 7R]
- **Goal**: Align Leaderboard Rapor linking policy with Halo PSDM (`published` & `is_active = true` only) and verify full Stage 7R cycle on 1:1 `arsc-test` staging.
- **Actions**:
  - Updated `src/lib/actions/raporIdentity.ts`, `contracts/rapor-leaderboard.v1.json`, `scripts/verify-rapor-contract.mjs`, and `tests/actions/rapor_link.test.ts` to require active published Rapor releases (`requiresActiveRelease: true`).
  - Verified full Stage 7R lifecycle (`preflight` -> `apply` -> `verify` -> `rollback` -> `re-apply` -> `verify`: 35 checks, 0 FAIL) and `get_leaderboard_reference_members()` (111 `RTP_2026` members) on `arsc-test`.
- **Verification**: `npm run test:ci` (36/36 unit + 5/5 sync + contract), `tsc --noEmit`, `next build --webpack` (7/7 pages).

### [2026-09-28] [Claude Code / Multi-Zones basePath]
- **Goal**: Make Leaderboard servable at `/app/leaderboard` on the shared ARSC domain **without changing current production**.
- **Actions**:
  - Added `src/lib/base-path.ts`. `BASE_PATH` comes from `NEXT_PUBLIC_BASE_PATH`, is empty by default, and is validated.
  - Wired `basePath` in `next.config.ts`.
  - Routed the 4x `next/image` `/arsc-logo.png` sources and the favicon metadata through `withBase()`.
  - The signup `emailRedirectTo` now includes `BASE_PATH`.
  - Added a `← ARSC` back link in the Header, shown only when `BASE_PATH` is set.
  - Added `tests/actions/base_path.test.ts` to `test:unit`.
- **Files**: src/lib/base-path.ts, tests/actions/base_path.test.ts, next.config.ts, app/{layout,auth/page}.tsx, src/components/{layout/Header,modals/AboutModal}.tsx, src/hooks/useAuth.tsx, package.json, docs/MULTI_ZONE_MIGRATION.md, logs/*.
- **Verification**:
  - `npm run lint`: 0 errors (8 pre-existing warnings).
  - `npm run test:ci`: unit 38/38, sync 5/5, and the Rapor-Leaderboard contract passed.
  - Standalone build (CI placeholder Supabase env): `/`, `/auth`, `/leaderboard`, the favicon, the logo, and `/_next/image` all return 200, with no back link.
  - Zone build (`NEXT_PUBLIC_BASE_PATH=/app/leaderboard`) served through arsc-home with `ZONE_LEADERBOARD_URL`:
    - All of the pages and assets above return 200 under `/app/leaderboard`.
    - In the browser, the Layanan card opens `/app/leaderboard`, `_next` assets load from the zone, and `← ARSC` returns to `/id`.
    - The only errors were refused connections to the placeholder Supabase, as expected.
- **Gate**: Stage 7R still applies to any deploy of `main`. This PR adds no runtime change while the env var is unset.

### [2026-09-28] [Claude Code / Planning + Documentation]
- **Goal**: Document the approved plan to serve Leaderboard at `/app/leaderboard` under one ARSC domain (Next.js Multi-Zones, main zone = new repo `arsc-home`), for handoff.
- **Actions**: Read-only basePath readiness audit at `298c8b8`, covering `next/image` string sources, favicon metadata, `emailRedirectTo`, and the proxy location. Wrote the migration spec with an explicit Stage 7R release gate. Added a planned-change section to the maintainer guide. Recorded DEC-003. Replaced the literal `\n` artifacts at the end of `AGENTS.md` and `logs/README.md` with real newlines.
- **Finding (not fixed)**: `src/proxy.ts` sits beside `src/` while `app/` is at the root, so Next probably never runs it. Documented in `docs/MULTI_ZONE_MIGRATION.md` for a separate change.
- **Files Modified**: `docs/MULTI_ZONE_MIGRATION.md` (new), `docs/MAINTAINER_GUIDE.md`, `AGENTS.md` (EOF artifact only), `logs/*`.
- **Verification**: Documentation only, no code changed. Every referenced path and line was re-grepped at this commit.
### [2026-09-16 18:05] [Claude / Staff DevOps]
- **Goal**: Restore the `Quality gate` workflow without weakening the audit, lint, test, or build steps.
- **Diagnosis**: Run `35085130024` (`quality` job) failed at `npm audit --audit-level=high` (Security & Dependency Audit): `next@16.2.12` (critical GHSA-p293-qw3h-jr36, GHSA-2xp9-vwfh-vxw4), `sharp@0.35.3` (high GHSA-rgj7-g3m4-5g8c), `js-yaml@4.3.1` (high GHSA-2883-xcg3-v3hh, via `eslint`).
- **Root causes & actions**:
  - Raised the `next` floor to `^16.3.3` (lock resolves 16.3.5) and the existing `sharp` override to `^0.35.4`; refreshed `js-yaml` to 4.3.2 inside its semver range. No `--force`, no major bumps.
  - Next.js 16.3 type-checks through the TypeScript CLI by default (vercel/next.js#96497), which surfaced latent errors that a standalone `tsc --noEmit` also reports: TS5097 `.ts` extensions in four test imports (aligned with the extensionless imports every sibling test already uses) and TS2339 on `syncRaporMembers` results, whose inferred return type widened `success` to `boolean`. Declared an explicit `SyncRaporResult` discriminated union at the source; no test assertion changed.
- **Files Modified**: `package.json`, `package-lock.json`, `src/lib/actions/syncRapor.ts`, `tests/actions/rapor_identity.test.ts`, `tests/actions/rapor_link.test.ts`, `tests/actions/shared_profile.test.ts`, `tests/actions/syncRapor.test.ts`, `logs/*`.
- **Verification**: `npm ci`; `npm audit --audit-level=high` → 0 vulnerabilities; `npm run lint` → 0 errors (8 pre-existing warnings); `npm run test:ci` → 40/40 pass; `npx tsc --noEmit` → exit 0; `npm run build` → exit 0; `npm run test:e2e` → 5/5 pass.

### [2026-09-16 17:25] [Antigravity]
- **Goal**: Initialize modular logging system and mandatory agent protocols.
- **Actions**: Created `logs/` directory and established `AGENTS.md`.
- **Files Modified**: `AGENTS.md`, `logs/README.md`, `logs/ACTIVITY_LOG.md`, `logs/DECISION_LOG.md`, `logs/CHANGELOG.md`.
- **Verification**: Git status verified.
