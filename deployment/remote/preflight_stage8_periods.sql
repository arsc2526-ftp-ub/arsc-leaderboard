-- Read-only. Every row must say PASS before stage8_periods.sql is applied.
SELECT check_name, CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END AS status, detail
FROM (
  SELECT 'stage 7 applied', to_regclass('public.leaderboard_case_messages') IS NOT NULL, ''
  UNION ALL
  SELECT 'stage 8 not applied yet', to_regclass('public.leaderboard_periods') IS NULL, ''
  UNION ALL
  SELECT 'rapor tables present',
    to_regclass('public.rapor_releases') IS NOT NULL AND to_regclass('public.rapor_members') IS NOT NULL
      AND to_regclass('public.rapor_payloads') IS NOT NULL, ''
  UNION ALL
  SELECT 'function names are free', count(*) = 0, COALESCE(string_agg(proname, ', '), '')
  FROM pg_proc
  WHERE pronamespace = 'public'::regnamespace AND proname IN (
    'leaderboard_name_key', 'leaderboard_period_guard', 'leaderboard_people', 'leaderboard_build_standings',
    'get_leaderboard_standings', 'leaderboard_require_admin', 'leaderboard_require_open_period',
    'leaderboard_admin_overview', 'leaderboard_admin_members', 'leaderboard_save_period', 'leaderboard_start_period',
    'leaderboard_archive_period', 'leaderboard_reopen_period', 'leaderboard_add_members', 'leaderboard_set_member_hidden',
    'leaderboard_add_award', 'leaderboard_delete_award', 'leaderboard_admin_accounts', 'leaderboard_set_admin'
  )
  UNION ALL
  SELECT 'account linking is the known version',
    pg_get_functiondef('public.link_arsc_account_from_reference(uuid,text,text,text,text,text)'::regprocedure) LIKE '%ELSE NULL%'
      AND pg_get_functiondef('public.protect_verified_leaderboard_identity_fields()'::regprocedure) LIKE '%ELSE NEW.bidang_biro%', ''
  UNION ALL
  SELECT 'one published and active Rapor release', count(*) >= 1, COALESCE(string_agg(release_code, ', '), 'none')
  FROM public.rapor_releases WHERE status = 'published' AND is_active
  UNION ALL
  SELECT 'rows that will be assigned to 2025-2026', true,
    (SELECT count(*) FROM public.participation_logs) || ' submissions, '
      || (SELECT count(*) FROM public.leaderboard_competition_proposals) || ' proposals'
) AS checks(check_name, ok, detail);
