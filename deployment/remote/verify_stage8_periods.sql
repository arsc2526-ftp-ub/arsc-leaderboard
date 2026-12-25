-- Read-only. Every row must say PASS after stage8_periods.sql is applied.
SELECT check_name, CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END AS status, detail
FROM (
  SELECT 'one active period', count(*) FILTER (WHERE is_active) = 1, string_agg(code || ' <- ' || COALESCE(rapor_release_code, '-'), ', ')
  FROM public.leaderboard_periods
  UNION ALL
  SELECT 'every submission has a period', count(*) = 0, count(*)::text FROM public.participation_logs WHERE period_code IS NULL
  UNION ALL
  SELECT 'every proposal has a period', count(*) = 0, count(*)::text FROM public.leaderboard_competition_proposals WHERE period_code IS NULL
  UNION ALL
  SELECT 'tables are closed to visitors and members', NOT bool_or(
      has_table_privilege('anon', t, 'SELECT, INSERT, UPDATE, DELETE') OR has_table_privilege('authenticated', t, 'SELECT, INSERT, UPDATE, DELETE')), ''
  FROM unnest(ARRAY['public.leaderboard_periods', 'public.leaderboard_roster', 'public.leaderboard_awards']) t
  UNION ALL
  SELECT 'visitors can only call the standings', bool_and(has_function_privilege('anon', p.oid, 'EXECUTE') = (p.proname = 'get_leaderboard_standings')), ''
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace AND (p.proname IN (
      'get_leaderboard_standings', 'leaderboard_people', 'leaderboard_build_standings', 'leaderboard_name_key',
      'leaderboard_save_period', 'leaderboard_start_period', 'leaderboard_archive_period', 'leaderboard_reopen_period',
      'leaderboard_add_members', 'leaderboard_set_member_hidden', 'leaderboard_add_award', 'leaderboard_delete_award',
      'leaderboard_set_admin') OR p.proname LIKE 'leaderboard_admin_%' OR p.proname LIKE 'leaderboard_require_%')
  UNION ALL
  SELECT 'definer functions have a fixed search path', bool_and('search_path=""' = ANY (p.proconfig)), ''
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace AND p.prosecdef AND p.proname LIKE 'leaderboard\_%'
  UNION ALL
  SELECT 'standings can be read', (s ->> 'total_members')::integer > 0,
    (s ->> 'total_members') || ' members, ' || jsonb_array_length(s -> 'members') || ' with achievements'
  FROM public.get_leaderboard_standings() s
  UNION ALL
  SELECT 'older reads still work', count(*) >= 0, count(*) || ' accounts' FROM public.get_public_leaderboard_v2()
) AS checks(check_name, ok, detail);
