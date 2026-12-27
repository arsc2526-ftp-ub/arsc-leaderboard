# Decision Log (Architecture Decision Records)

### [DEC-001] Adoption of Modular Logging Protocol
- **Date**: 2026-09-16
- **Status**: Accepted
- **Context**: Standardizing change tracking, observability, and auditability across all managed projects for AI agents and human contributors.
- **Decision**: Mandate `logs/ACTIVITY_LOG.md`, `logs/DECISION_LOG.md`, and `logs/CHANGELOG.md` updates across all repositories.
- **Consequences**: Consistent history, reduced context loss during multi-agent handoffs.

### [DEC-002] Patched security floor for Next.js and sharp
- **Date**: 2026-09-16
- **Status**: Accepted
- **Context**: CI run `35085130024` blocked on critical Next.js RCE advisories (fixed in 16.3.3) and a high sharp/libheif advisory (fixed in 0.35.4).
- **Decision**: Declare `next: ^16.3.3` and keep the `sharp` override at `^0.35.4` so the manifest itself cannot resolve a vulnerable version. Type `syncRaporMembers` with an explicit discriminated result union because Next.js 16.3 now type-checks the full tsconfig program during `next build`.
- **Alternatives rejected**: `npm audit fix --force`, raising the audit level, or excluding `tests/` from `tsconfig.json` to hide the newly surfaced type errors.
- **Consequences**: Audit gate stays at `high`; test files are type-checked as part of the production build.

### [DEC-003] Serve Leaderboard under `/app/leaderboard` on the shared ARSC domain (Multi-Zones)
- **Date**: 2026-09-28
- **Status**: Accepted (not implemented; gated by Stage 7R)
- **Context**: The owner wants one domain for all ARSC apps. The new `arsc-home` company-profile repo is the main zone and rewrites `/app/<name>/*` to each app's Vercel deployment.
- **Decision**:
  - Set `basePath: "/app/leaderboard"` from a single `BASE_PATH` constant.
  - Use `withBase()` for `next/image` string sources, the favicon, and the signup redirect URL.
  - Add an "ARSC" back link.
  - Redirect the old host with a 308 once the rewrite is proven.
  - SSO with Halo through the shared same-origin Supabase cookie was accepted by the owner.
- **Gate**: Do not merge or auto-deploy onto `main` before Stage 7 SQL is applied and verified remotely. Alternatively, branch from the live commit.
- **Consequences**: The Supabase Auth redirect allow-list must include the new URL, and logout is shared with Halo. Spec: `docs/MULTI_ZONE_MIGRATION.md`.

### [DEC-004] basePath is env-driven (off by default)
- **Date**: 2026-09-28
- **Status**: Accepted
- **Context**: DEC-003 approved serving Leaderboard under `/app/leaderboard`. A hard-coded basePath would move production on merge and break the current URL and auth redirect URLs before arsc-home and the Supabase allow-list are ready.
- **Decision**:
  - `basePath` comes from `NEXT_PUBLIC_BASE_PATH`. It is empty by default and validated. `withBase()` prefixes image and metadata URLs, and the signup redirect includes the base path.
  - Activation is an env change on the deployment, done by the owner following the arsc-home runbook.
  - The back link appears only under the zone.
- **Consequences**:
  - Rollback is reversible: unset the env var and redeploy.
  - Under the shared domain, SSO with Halo happens through the same-origin Supabase cookie, as approved.
  - Analytics are recorded by the arsc-home project, because `@vercel/analytics` always uses `/_vercel/insights` at the domain root.

### [DEC-005] Standings are read live from Rapor and frozen when a period is archived
- **Date**: 2026-12-25
- **Status**: Accepted in code, not released
- **Context**: The owner wants the Leaderboard to reflect Rapor, live if possible, in both directions, with periods that can be archived and members that can be added or taken out.
- **Decision**:
  - A period points at one published Rapor release. `get_leaderboard_standings` reads its members and achievements directly, so there is no copy to keep in sync.
  - Approved submissions and achievements recorded by admins are added on top. The same competition counts once per member, with the highest points.
  - Archiving stores the finished standings as JSON. Later changes to Rapor, scoring, or members do not reach an archive.
  - Taking a member out hides them. Nothing is deleted.
  - Leaderboard to Rapor goes through a CSV, because the Rapor score comes from an Excel master that officers must be able to check. Rapor marks those items with `source: "leaderboard"`.
- **Alternatives rejected**: a scheduled copy of Rapor data (can go stale), and letting the Leaderboard write to Rapor tables (breaks the ownership boundary).
- **Consequences**: Stage 8 SQL must be applied before the new frontend. The old frontend keeps working with Stage 8 in place.

### [DEC-006] Tests run on an in-memory Postgres (PGlite), and Vercel installs with npm
- **Date**: 2026-12-25
- **Status**: Accepted
- **Context**: The database tests needed Docker, so they were skipped. Vercel used `bun install` with a lockfile from January while CI used npm.
- **Decision**: Add `@electric-sql/pglite` as a development dependency for `test:db` and for the browser simulation. Remove `bun.lockb`; `vercel.json` uses `npm ci`.
- **Consequences**: CI and Vercel install the same versions. PGlite does not cover Supabase Auth or Storage, so `arsc-test` is still needed before production.

### [DEC-007] Logo and icon are copies of the arsc-home files
- **Date**: 2026-12-25
- **Status**: Accepted
- **Context**: Every ARSC site had its own crop of the logo and its own icon.
- **Decision**: The five sites ship the same logo and icon files, with arsc-home as the reference. The logo has a white outline, so one file works in light and dark mode.
- **Alternatives**: Loading the logo from arsc-home would make this site depend on another one.
- **Affected**: `public/`, `app/layout.tsx`.

### [DEC-008] Sign out locally and run next to the database
- **Date**: 2026-12-25
- **Status**: Accepted, released 25 December 2026
- **Context**: All ARSC sites share one Supabase Auth, and the database is in Singapore while the Vercel functions ran in the United States.
- **Decision**: Sign out with scope `local`, and set the function region to `sin1`.
- **Consequences**: Signing out everywhere now means signing out of each site, or changing the password.
- **Affected**: `src/hooks/useAuth.tsx`, `vercel.json`.

### [DEC-009] Page measurements follow arsc-home
- **Date**: 2026-12-27
- **Status**: Accepted
- **Context**: The content width, header height, and title sizes differed between ARSC sites.
- **Decision**: Pages use one `PageHeader`, a 1280 px container with 16 px margins on phones and 32 px from 768 px, a 64 px top bar, and titles from 36 to 60 px.
- **Alternatives**: A shared component package. Each repository is released on its own, so the package would add a release step for a few measurements.
- **Affected**: `src/components/layout/`, `app/globals.css`, `tailwind.config.ts`.
