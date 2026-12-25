-- Removes Stage 8. Members, recorded achievements, and archives kept by Stage 8 are lost, so back up first.
-- Submissions, proposals, competitions, and accounts stay.
BEGIN;
DROP TRIGGER IF EXISTS leaderboard_period_guard ON public.participation_logs;
DROP TRIGGER IF EXISTS leaderboard_period_guard ON public.leaderboard_competition_proposals;
DROP FUNCTION IF EXISTS
  public.leaderboard_period_guard(), public.get_leaderboard_standings(text), public.leaderboard_build_standings(text),
  public.leaderboard_people(text), public.leaderboard_admin_overview(), public.leaderboard_admin_members(text),
  public.leaderboard_save_period(text, text, text), public.leaderboard_start_period(text, text, boolean),
  public.leaderboard_archive_period(text), public.leaderboard_reopen_period(text), public.leaderboard_add_members(text, jsonb),
  public.leaderboard_set_member_hidden(text, text, boolean),
  public.leaderboard_add_award(text, text, text, text, integer, date, text), public.leaderboard_delete_award(uuid),
  public.leaderboard_admin_accounts(), public.leaderboard_set_admin(uuid, boolean),
  public.leaderboard_require_open_period(text), public.leaderboard_require_admin();
ALTER TABLE public.participation_logs DROP COLUMN IF EXISTS period_code;
ALTER TABLE public.leaderboard_competition_proposals DROP COLUMN IF EXISTS period_code;
DROP TABLE IF EXISTS public.leaderboard_awards, public.leaderboard_roster, public.leaderboard_periods;
DROP FUNCTION IF EXISTS public.leaderboard_name_key(text);
-- Kept on purpose: free unit names in account linking, and the "Rapor ARSC" scoring preset, which competitions may use.
COMMIT;
