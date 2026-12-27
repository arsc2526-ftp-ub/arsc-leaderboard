# Changelog

All notable changes to this project will be documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

## [Unreleased]
### Added
- Standings read live from the chosen Rapor release, with details per achievement, unit and period filters, and archived periods.
- Admin panel tabs for members, periods, and admin access. Members can be pasted from Excel.
- CSV of achievements for Rapor.
- Officer guide in `MULAI_DI_SINI/BACA_DULU.md`.

### Changed
- Page width, headers, top bar, footer, and logo size follow arsc-home.
- New HD ARSC logo and a browser icon shared by all ARSC sites. The icon link was broken before.
- Design, fonts, colours, and logo follow arsc-home. Wording rewritten in plain Indonesian.
- `npm run test:db` and `npm run test:e2e` no longer need Docker or a Supabase project.
- Sign-in and sign-up errors are in Indonesian and stay on the form; the button shows its progress.
- Signing out only signs out of this site. Server functions run in Singapore, next to the database.

### Security
- Next.js 16.5.3, sharp 0.35.6, and cross-spawn 7.1.2.
- The image optimiser no longer fetches images from other websites.
- Basic security headers; the site can no longer be framed by other sites.

### Added
- Optional Multi-Zones support: set `NEXT_PUBLIC_BASE_PATH=/app/leaderboard` to serve under the shared ARSC domain (off by default). `← ARSC` back link when active.
- Planned-change spec `docs/MULTI_ZONE_MIGRATION.md` for serving Leaderboard at `/app/leaderboard` on the shared ARSC domain (documentation only).
- Modular logging protocol (`logs/` directory with activity, decision, and changelog files).
- Mandatory `AGENTS.md` guidelines for AI agents and contributors.

### Fixed
- `next build` type-check failures surfaced by Next.js 16.3 in Rapor test imports and the `syncRaporMembers` result type.

### Security
- Upgraded `next` to >=16.3.3 (GHSA-p293-qw3h-jr36, GHSA-2xp9-vwfh-vxw4), `sharp` to >=0.35.4 (GHSA-rgj7-g3m4-5g8c), and `js-yaml` to 4.3.2 (GHSA-2883-xcg3-v3hh).
