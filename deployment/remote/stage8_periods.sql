-- Stage 8: periods, members, and standings read live from Rapor.
--
-- Additive. Older functions keep working, so the previous frontend is safe while this is being applied.
-- Run preflight_stage8_periods.sql first and verify_stage8_periods.sql afterwards.
--
--   leaderboard_periods   one row per cabinet period. An archived period keeps a frozen copy of its standings.
--   leaderboard_roster    members added by an admin, and members an admin took out of a period.
--   leaderboard_awards    achievements an admin recorded for somebody without an account.
--
-- People are matched by name inside a period, so nothing breaks when Rapor publishes a new release with new codes.

BEGIN;

DO $$
BEGIN
  IF to_regclass('public.leaderboard_case_messages') IS NULL THEN
    RAISE EXCEPTION 'Stage 7 must be applied first';
  END IF;
  IF to_regclass('public.rapor_payloads') IS NULL THEN
    RAISE EXCEPTION 'Rapor tables are missing';
  END IF;
  IF to_regclass('public.leaderboard_periods') IS NOT NULL THEN
    RAISE EXCEPTION 'Stage 8 is already applied';
  END IF;
END;
$$;

-- ---------------------------------------------------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------------------------------------------------

CREATE FUNCTION public.leaderboard_name_key(p_name text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$ SELECT lower(regexp_replace(btrim(p_name), '\s+', ' ', 'g')) $$;

CREATE TABLE public.leaderboard_periods (
  code text PRIMARY KEY CHECK (code ~ '^\d{4}-\d{4}$'),
  name text NOT NULL DEFAULT '' CHECK (length(name) <= 80),
  rapor_release_code text,
  is_active boolean NOT NULL DEFAULT true,
  standings jsonb,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT leaderboard_periods_archive_check
    CHECK (is_active = (archived_at IS NULL) AND is_active = (standings IS NULL))
);
CREATE UNIQUE INDEX leaderboard_periods_one_active ON public.leaderboard_periods ((true)) WHERE is_active;

CREATE TABLE public.leaderboard_roster (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_code text NOT NULL REFERENCES public.leaderboard_periods(code) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (length(btrim(full_name)) BETWEEN 2 AND 120),
  name_key text NOT NULL GENERATED ALWAYS AS (public.leaderboard_name_key(full_name)) STORED,
  unit text NOT NULL DEFAULT '' CHECK (length(unit) <= 80),
  "position" text NOT NULL DEFAULT '' CHECK (length("position") <= 80),
  is_added boolean NOT NULL DEFAULT false,
  is_hidden boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (period_code, name_key)
);

CREATE TABLE public.leaderboard_awards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  roster_id uuid NOT NULL REFERENCES public.leaderboard_roster(id) ON DELETE CASCADE,
  competition text NOT NULL CHECK (length(btrim(competition)) BETWEEN 2 AND 200),
  achievement text NOT NULL CHECK (length(btrim(achievement)) BETWEEN 1 AND 120),
  points integer NOT NULL CHECK (points BETWEEN 0 AND 1000),
  awarded_on date,
  evidence_url text CHECK (evidence_url ~* '^https://[^[:space:]]+$' AND length(evidence_url) <= 2048),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX leaderboard_awards_roster_idx ON public.leaderboard_awards (roster_id);

-- Only the functions below read and write these tables.
ALTER TABLE public.leaderboard_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leaderboard_roster ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leaderboard_awards ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.leaderboard_periods, public.leaderboard_roster, public.leaderboard_awards FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.leaderboard_periods, public.leaderboard_roster, public.leaderboard_awards TO service_role;

INSERT INTO public.leaderboard_periods (code, name, rapor_release_code)
VALUES (
  '2025-2026',
  'Cakra Prakasa',
  (SELECT release_code FROM public.rapor_releases WHERE status = 'published' AND is_active ORDER BY created_at DESC LIMIT 1)
);

ALTER TABLE public.participation_logs
  ADD COLUMN period_code text REFERENCES public.leaderboard_periods(code) ON DELETE RESTRICT;
ALTER TABLE public.leaderboard_competition_proposals
  ADD COLUMN period_code text REFERENCES public.leaderboard_periods(code) ON DELETE RESTRICT;

-- The backfill is not member activity, so it must not send notifications.
ALTER TABLE public.participation_logs DISABLE TRIGGER USER;
ALTER TABLE public.leaderboard_competition_proposals DISABLE TRIGGER USER;
UPDATE public.participation_logs SET period_code = '2025-2026';
UPDATE public.leaderboard_competition_proposals SET period_code = '2025-2026';
ALTER TABLE public.participation_logs ENABLE TRIGGER USER;
ALTER TABLE public.leaderboard_competition_proposals ENABLE TRIGGER USER;

ALTER TABLE public.participation_logs ALTER COLUMN period_code SET NOT NULL;
ALTER TABLE public.leaderboard_competition_proposals ALTER COLUMN period_code SET NOT NULL;
CREATE INDEX participation_logs_period_idx ON public.participation_logs (period_code, status);

-- ---------------------------------------------------------------------------------------------------------------------
-- Submissions belong to the active period, and an archived period no longer changes
-- ---------------------------------------------------------------------------------------------------------------------

CREATE FUNCTION public.leaderboard_period_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- A new or resubmitted entry always goes to the period that is running now.
  IF TG_OP = 'INSERT' OR (NEW.status = 'pending' AND OLD.status IS DISTINCT FROM 'pending') THEN
    SELECT code INTO NEW.period_code FROM public.leaderboard_periods WHERE is_active;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Belum ada periode yang berjalan. Pengajuan dibuka lagi setelah periode baru dimulai.';
    END IF;
  ELSIF NEW.status IS DISTINCT FROM OLD.status
    AND NOT (SELECT is_active FROM public.leaderboard_periods WHERE code = OLD.period_code)
  THEN
    RAISE EXCEPTION 'Periode % sudah diarsipkan, jadi pengajuannya tidak bisa diubah.', OLD.period_code;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER leaderboard_period_guard BEFORE INSERT OR UPDATE ON public.participation_logs
FOR EACH ROW EXECUTE FUNCTION public.leaderboard_period_guard();
CREATE TRIGGER leaderboard_period_guard BEFORE INSERT OR UPDATE ON public.leaderboard_competition_proposals
FOR EACH ROW EXECUTE FUNCTION public.leaderboard_period_guard();

-- ---------------------------------------------------------------------------------------------------------------------
-- Everyone in a period, with every achievement and where it came from. Internal: evidence links are included.
-- ---------------------------------------------------------------------------------------------------------------------

CREATE FUNCTION public.leaderboard_people(p_period text)
RETURNS TABLE (
  full_name text,
  unit text,
  "position" text,
  avatar_url text,
  in_rapor boolean,
  has_account boolean,
  is_added boolean,
  is_hidden boolean,
  entries jsonb
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH rapor AS (
    SELECT DISTINCT ON (public.leaderboard_name_key(m.name))
      public.leaderboard_name_key(m.name) AS name_key, m.name, m.unit, m.jabatan, y.payload -> 'competitions' AS competitions
    FROM public.leaderboard_periods period
    JOIN public.rapor_releases r ON r.release_code = period.rapor_release_code AND r.status = 'published'
    JOIN public.rapor_members m ON m.release_code = r.release_code
    LEFT JOIN public.rapor_payloads y ON y.member_code = m.member_code AND y.release_code = m.release_code
    WHERE period.code = p_period
    ORDER BY 1, m.member_code
  ),
  account AS (
    SELECT DISTINCT ON (public.leaderboard_name_key(p.full_name))
      public.leaderboard_name_key(p.full_name) AS name_key, p.id, p.full_name,
      COALESCE(substring(p.bidang_biro FROM '\(([^()]+)\)$'), p.bidang_biro) AS unit,
      COALESCE(u.avatar_url, p.avatar_url) AS avatar_url
    FROM public.profiles p
    JOIN public.arsc_identities i ON i.auth_user_id = p.user_id AND i.member_id = p.member_id
    LEFT JOIN public.users u ON u.id = p.user_id
    WHERE p.link_status IN ('linked_exact', 'manually_linked')
    ORDER BY 1, p.created_at
  ),
  roster AS (
    SELECT * FROM public.leaderboard_roster WHERE period_code = p_period
  ),
  submitted AS (
    SELECT account.name_key, competition.title, jsonb_build_object(
      'id', log.id, 'source', 'leaderboard', 'competition', competition.title,
      'track', NULLIF(track.name, 'Umum'), 'category', competition.category,
      'achievement', COALESCE(log.awarded_achievement, 'Berpartisipasi'), 'points', COALESCE(log.awarded_points, 0),
      'date', competition.date, 'evidence_url', log.evidence_url
    ) AS entry
    FROM public.participation_logs log
    JOIN account ON account.id = log.profile_id
    JOIN public.competitions competition ON competition.id = log.competition_id
    LEFT JOIN public.leaderboard_competition_tracks track ON track.id = log.competition_track_id
    WHERE log.period_code = p_period AND log.status = 'approved'
  ),
  recorded AS (
    SELECT roster.name_key, award.competition AS title, jsonb_build_object(
      'id', award.id, 'source', 'admin', 'competition', award.competition, 'track', NULL, 'category', NULL,
      'achievement', award.achievement, 'points', award.points, 'date', award.awarded_on, 'evidence_url', award.evidence_url
    ) AS entry
    FROM public.leaderboard_awards award
    JOIN roster ON roster.id = award.roster_id
  ),
  own AS (
    SELECT * FROM submitted UNION ALL SELECT * FROM recorded
  ),
  -- Rapor marks what it received from this app, and the same competition reported twice counts once.
  imported AS (
    SELECT rapor.name_key, item ->> 'name' AS title, jsonb_build_object(
      'id', NULL, 'source', 'rapor', 'competition', item ->> 'name', 'track', NULL, 'category', NULL,
      'achievement', item ->> 'achievement', 'points', COALESCE((item ->> 'points')::integer, 0),
      'date', NULL, 'evidence_url', NULL
    ) AS entry
    FROM rapor
    CROSS JOIN LATERAL jsonb_array_elements(
      CASE WHEN jsonb_typeof(rapor.competitions) = 'array' THEN rapor.competitions ELSE '[]' END
    ) AS item
    WHERE item ->> 'source' IS DISTINCT FROM 'leaderboard'
      AND NOT EXISTS (
        SELECT 1 FROM own
        WHERE own.name_key = rapor.name_key
          AND regexp_replace(lower(own.title), '[^a-z0-9]', '', 'g') = regexp_replace(lower(item ->> 'name'), '[^a-z0-9]', '', 'g')
      )
  ),
  entry AS (
    SELECT name_key, jsonb_agg(all_entries.entry ORDER BY (all_entries.entry ->> 'points')::integer DESC, title) AS entries
    FROM (SELECT * FROM own UNION ALL SELECT * FROM imported) all_entries
    GROUP BY name_key
  )
  SELECT
    COALESCE(rapor.name, roster.full_name, account.full_name),
    COALESCE(NULLIF(rapor.unit, ''), NULLIF(roster.unit, ''), account.unit, ''),
    COALESCE(NULLIF(rapor.jabatan, ''), roster."position", ''),
    account.avatar_url,
    rapor.name_key IS NOT NULL,
    account.name_key IS NOT NULL,
    COALESCE(roster.is_added, false),
    COALESCE(roster.is_hidden, false),
    COALESCE(entry.entries, '[]')
  FROM (
    SELECT name_key FROM rapor
    UNION SELECT name_key FROM roster
    UNION SELECT name_key FROM submitted
  ) person
  LEFT JOIN rapor USING (name_key)
  LEFT JOIN roster USING (name_key)
  LEFT JOIN account USING (name_key)
  LEFT JOIN entry USING (name_key)
$$;

-- What visitors see: only members with an achievement, and never an evidence link.
CREATE FUNCTION public.leaderboard_build_standings(p_period text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH person AS (
    SELECT p.*, (SELECT sum((e ->> 'points')::integer) FROM jsonb_array_elements(p.entries) e) AS points
    FROM public.leaderboard_people(p_period) p
    WHERE NOT p.is_hidden
  ),
  ranked AS (
    SELECT person.*, rank() OVER (ORDER BY points DESC) AS place FROM person WHERE jsonb_array_length(entries) > 0
  )
  SELECT jsonb_build_object(
    'total_members', (SELECT count(*) FROM person),
    'members', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'rank', place, 'name', full_name, 'unit', unit, 'position', "position", 'avatar_url', avatar_url, 'points', points,
        'achievements', (SELECT jsonb_agg(e - 'evidence_url' - 'id' - 'source') FROM jsonb_array_elements(entries) e)
      ) ORDER BY place, jsonb_array_length(entries) DESC, full_name)
      FROM ranked
    ), '[]')
  )
$$;

CREATE FUNCTION public.get_leaderboard_standings(p_period text DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  -- Without a period: the running one, or the latest archive while no period is running.
  SELECT jsonb_build_object(
    'period', jsonb_build_object('code', period.code, 'name', period.name, 'is_active', period.is_active, 'archived_at', period.archived_at),
    'periods', (
      SELECT jsonb_agg(jsonb_build_object('code', p.code, 'name', p.name, 'is_active', p.is_active) ORDER BY p.code DESC)
      FROM public.leaderboard_periods p
    )
  ) || COALESCE(period.standings, public.leaderboard_build_standings(period.code))
  FROM public.leaderboard_periods period
  WHERE p_period IS NULL OR period.code = p_period
  ORDER BY period.is_active DESC, period.code DESC
  LIMIT 1
$$;

-- ---------------------------------------------------------------------------------------------------------------------
-- Admin
-- ---------------------------------------------------------------------------------------------------------------------

CREATE FUNCTION public.leaderboard_require_admin()
RETURNS void
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.leaderboard_has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Hanya admin yang bisa melakukan ini.' USING ERRCODE = '42501';
  END IF;
END;
$$;

CREATE FUNCTION public.leaderboard_require_open_period(p_period text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.leaderboard_require_admin();
  PERFORM 1 FROM public.leaderboard_periods WHERE code = p_period AND is_active FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Periode % sudah diarsipkan atau tidak ada.', p_period;
  END IF;
END;
$$;

CREATE FUNCTION public.leaderboard_admin_overview()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.leaderboard_require_admin();
  RETURN jsonb_build_object(
    'periods', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'code', p.code, 'name', p.name, 'is_active', p.is_active, 'archived_at', p.archived_at,
        'rapor_release_code', p.rapor_release_code,
        'members', COALESCE((p.standings ->> 'total_members')::integer,
          (SELECT count(*) FROM public.leaderboard_people(p.code) x WHERE NOT x.is_hidden))
      ) ORDER BY p.code DESC), '[]')
      FROM public.leaderboard_periods p
    ),
    'releases', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'code', r.release_code, 'title', r.title, 'created_at', r.created_at,
        'members', (SELECT count(*) FROM public.rapor_members m WHERE m.release_code = r.release_code)
      ) ORDER BY r.created_at DESC), '[]')
      FROM public.rapor_releases r WHERE r.status = 'published'
    ),
    'pending_logs', (SELECT count(*) FROM public.participation_logs WHERE status = 'pending'),
    'pending_proposals', (
      SELECT count(*) FROM public.leaderboard_competition_proposals WHERE status IN ('pending', 'needs_info')
    )
  );
END;
$$;

CREATE FUNCTION public.leaderboard_admin_members(p_period text)
RETURNS SETOF jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.leaderboard_require_admin();
  RETURN QUERY SELECT to_jsonb(p) FROM public.leaderboard_people(p_period) p ORDER BY p.full_name;
END;
$$;

CREATE FUNCTION public.leaderboard_save_period(p_code text, p_name text, p_rapor_release_code text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.leaderboard_require_open_period(p_code);
  IF NULLIF(p_rapor_release_code, '') IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.rapor_releases WHERE release_code = p_rapor_release_code AND status = 'published'
  ) THEN
    RAISE EXCEPTION 'Rilis Rapor % belum dipublikasikan.', p_rapor_release_code;
  END IF;
  UPDATE public.leaderboard_periods
  SET name = btrim(COALESCE(p_name, '')), rapor_release_code = NULLIF(p_rapor_release_code, '')
  WHERE code = p_code;
END;
$$;

CREATE FUNCTION public.leaderboard_start_period(p_code text, p_name text, p_close_competitions boolean DEFAULT true)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_running text;
BEGIN
  PERFORM public.leaderboard_require_admin();
  LOCK TABLE public.leaderboard_periods IN SHARE ROW EXCLUSIVE MODE;
  SELECT code INTO v_running FROM public.leaderboard_periods WHERE is_active;
  IF FOUND THEN
    RAISE EXCEPTION 'Periode % masih berjalan. Arsipkan dulu.', v_running;
  END IF;
  IF p_code IS NULL OR p_code !~ '^\d{4}-\d{4}$' OR right(p_code, 4)::integer <> left(p_code, 4)::integer + 1 THEN
    RAISE EXCEPTION 'Tulis periode seperti 2026-2027.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.leaderboard_periods WHERE code = p_code) THEN
    RAISE EXCEPTION 'Periode % sudah ada di arsip.', p_code;
  END IF;
  INSERT INTO public.leaderboard_periods (code, name) VALUES (p_code, btrim(COALESCE(p_name, '')));
  IF p_close_competitions THEN
    UPDATE public.competitions SET is_active = false WHERE is_active;
  END IF;
END;
$$;

CREATE FUNCTION public.leaderboard_archive_period(p_code text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_waiting integer;
BEGIN
  PERFORM public.leaderboard_require_admin();
  PERFORM 1 FROM public.leaderboard_periods WHERE code = p_code AND is_active FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Periode % sudah diarsipkan atau tidak ada.', p_code;
  END IF;
  SELECT (SELECT count(*) FROM public.participation_logs WHERE status = 'pending' AND period_code = p_code)
       + (SELECT count(*) FROM public.leaderboard_competition_proposals WHERE status IN ('pending', 'needs_info') AND period_code = p_code)
  INTO v_waiting;
  IF v_waiting > 0 THEN
    RAISE EXCEPTION 'Masih ada % pengajuan yang belum diputuskan. Setujui atau tolak dulu.', v_waiting;
  END IF;
  UPDATE public.leaderboard_periods
  SET standings = public.leaderboard_build_standings(p_code), archived_at = now(), is_active = false
  WHERE code = p_code;
END;
$$;

CREATE FUNCTION public.leaderboard_reopen_period(p_code text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_running text;
BEGIN
  PERFORM public.leaderboard_require_admin();
  LOCK TABLE public.leaderboard_periods IN SHARE ROW EXCLUSIVE MODE;
  SELECT code INTO v_running FROM public.leaderboard_periods WHERE is_active;
  IF FOUND THEN
    RAISE EXCEPTION 'Periode % masih berjalan. Hanya satu periode yang bisa berjalan.', v_running;
  END IF;
  UPDATE public.leaderboard_periods SET standings = NULL, archived_at = NULL, is_active = true WHERE code = p_code;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Periode % tidak ada.', p_code;
  END IF;
END;
$$;

-- Adds or updates members. Rows: [{"name": "...", "unit": "...", "position": "..."}]
CREATE FUNCTION public.leaderboard_add_members(p_period text, p_rows jsonb)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_count integer;
BEGIN
  PERFORM public.leaderboard_require_open_period(p_period);
  IF jsonb_typeof(p_rows) IS DISTINCT FROM 'array' OR jsonb_array_length(p_rows) NOT BETWEEN 1 AND 1000 THEN
    RAISE EXCEPTION 'Isi 1 sampai 1000 anggota.';
  END IF;
  INSERT INTO public.leaderboard_roster (period_code, full_name, unit, "position", is_added)
  SELECT DISTINCT ON (public.leaderboard_name_key(row_data ->> 'name'))
    p_period, regexp_replace(btrim(row_data ->> 'name'), '\s+', ' ', 'g'),
    btrim(COALESCE(row_data ->> 'unit', '')), btrim(COALESCE(row_data ->> 'position', '')), true
  FROM jsonb_array_elements(p_rows) row_data
  ON CONFLICT (period_code, name_key) DO UPDATE
  SET unit = EXCLUDED.unit, "position" = EXCLUDED."position", is_added = true, is_hidden = false;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- Takes a member out of the period. Someone typed in by an admin without any achievement is deleted; everyone else
-- (from Rapor, or with achievements) is hidden and can be brought back.
CREATE FUNCTION public.leaderboard_set_member_hidden(p_period text, p_name text, p_hidden boolean)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_person record;
BEGIN
  PERFORM public.leaderboard_require_open_period(p_period);
  SELECT * INTO v_person FROM public.leaderboard_people(p_period) p
  WHERE public.leaderboard_name_key(p.full_name) = public.leaderboard_name_key(p_name);
  IF NOT FOUND THEN
    RAISE EXCEPTION '% tidak ada di periode %.', p_name, p_period;
  END IF;
  IF p_hidden AND NOT v_person.in_rapor AND v_person.entries = '[]' THEN
    DELETE FROM public.leaderboard_roster
    WHERE period_code = p_period AND name_key = public.leaderboard_name_key(p_name);
    RETURN 'deleted';
  END IF;
  INSERT INTO public.leaderboard_roster (period_code, full_name, unit, "position", is_hidden)
  VALUES (p_period, v_person.full_name, v_person.unit, v_person."position", p_hidden)
  ON CONFLICT (period_code, name_key) DO UPDATE SET is_hidden = EXCLUDED.is_hidden;
  RETURN CASE WHEN p_hidden THEN 'hidden' ELSE 'restored' END;
END;
$$;

CREATE FUNCTION public.leaderboard_add_award(
  p_period text,
  p_name text,
  p_competition text,
  p_achievement text,
  p_points integer,
  p_awarded_on date DEFAULT NULL,
  p_evidence_url text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_person record;
  v_roster_id uuid;
  v_award_id uuid;
BEGIN
  PERFORM public.leaderboard_require_open_period(p_period);
  SELECT * INTO v_person FROM public.leaderboard_people(p_period) p
  WHERE public.leaderboard_name_key(p.full_name) = public.leaderboard_name_key(p_name);
  IF NOT FOUND THEN
    RAISE EXCEPTION '% tidak ada di periode %. Tambahkan dulu sebagai anggota.', p_name, p_period;
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_person.entries) e
    WHERE e ->> 'source' <> 'rapor'
      AND public.leaderboard_name_key(e ->> 'competition') = public.leaderboard_name_key(p_competition)
      AND public.leaderboard_name_key(e ->> 'achievement') = public.leaderboard_name_key(p_achievement)
  ) THEN
    RAISE EXCEPTION 'Prestasi ini sudah tercatat untuk %.', v_person.full_name;
  END IF;
  INSERT INTO public.leaderboard_roster (period_code, full_name, unit, "position")
  VALUES (p_period, v_person.full_name, v_person.unit, v_person."position")
  ON CONFLICT (period_code, name_key) DO UPDATE SET full_name = EXCLUDED.full_name
  RETURNING id INTO v_roster_id;
  INSERT INTO public.leaderboard_awards (roster_id, competition, achievement, points, awarded_on, evidence_url, created_by)
  VALUES (v_roster_id, btrim(p_competition), btrim(p_achievement), p_points, p_awarded_on, NULLIF(btrim(p_evidence_url), ''), auth.uid())
  RETURNING id INTO v_award_id;
  RETURN v_award_id;
END;
$$;

CREATE FUNCTION public.leaderboard_delete_award(p_award_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_period text;
BEGIN
  PERFORM public.leaderboard_require_admin();
  SELECT roster.period_code INTO v_period
  FROM public.leaderboard_awards award JOIN public.leaderboard_roster roster ON roster.id = award.roster_id
  WHERE award.id = p_award_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Prestasi itu sudah tidak ada.';
  END IF;
  PERFORM public.leaderboard_require_open_period(v_period);
  DELETE FROM public.leaderboard_awards WHERE id = p_award_id;
END;
$$;

CREATE FUNCTION public.leaderboard_admin_accounts()
RETURNS SETOF jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.leaderboard_require_admin();
  RETURN QUERY
  SELECT jsonb_build_object(
    'user_id', account.id,
    'name', COALESCE(NULLIF(p.full_name, ''), u.name, account.email),
    'email', account.email,
    'is_linked', p.link_status IN ('linked_exact', 'manually_linked'),
    'is_admin', public.leaderboard_has_role(account.id, 'admin'),
    'is_me', account.id = auth.uid()
  )
  FROM auth.users account
  LEFT JOIN public.profiles p ON p.user_id = account.id
  LEFT JOIN public.users u ON u.id = account.id
  ORDER BY public.leaderboard_has_role(account.id, 'admin') DESC, 1;
END;
$$;

CREATE FUNCTION public.leaderboard_set_admin(p_user_id uuid, p_is_admin boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.leaderboard_require_admin();
  IF p_is_admin THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (p_user_id, 'admin') ON CONFLICT (user_id, role) DO NOTHING;
    RETURN;
  END IF;
  -- Admins can remove each other but not themselves, so there is always one left.
  IF p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Anda tidak bisa mencabut akses Anda sendiri. Minta admin lain melakukannya.';
  END IF;
  DELETE FROM public.user_roles WHERE user_id = p_user_id AND role = 'admin';
END;
$$;

-- ---------------------------------------------------------------------------------------------------------------------
-- The next cabinet may rename its units, so account linking accepts any unit name that Rapor uses.
-- ---------------------------------------------------------------------------------------------------------------------

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS valid_bidang_biro;

DO $$
DECLARE
  v_old text;
  v_new text;
BEGIN
  v_old := pg_get_functiondef('public.link_arsc_account_from_reference(uuid,text,text,text,text,text)'::regprocedure);
  v_new := replace(v_old, 'ELSE NULL', 'ELSE btrim(p_unit)');
  IF v_new = v_old THEN RAISE EXCEPTION 'link_arsc_account_from_reference is not the expected version'; END IF;
  EXECUTE v_new;
  v_old := pg_get_functiondef('public.protect_verified_leaderboard_identity_fields()'::regprocedure);
  v_new := replace(v_old, 'ELSE NEW.bidang_biro', 'ELSE COALESCE(v_unit, NEW.bidang_biro)');
  IF v_new = v_old THEN RAISE EXCEPTION 'protect_verified_leaderboard_identity_fields is not the expected version'; END IF;
  EXECUTE v_new;
END;
$$;

-- New competitions start with the same points Rapor uses, so both sources weigh the same.
INSERT INTO public.leaderboard_scoring_templates (id, code, name, description, suggested_category, is_system)
VALUES ('00000000-0000-4000-8000-000000000508', 'rapor-arsc', 'Rapor ARSC',
  'Poin yang sama dengan perhitungan kompetisi di Rapor.', 'Nasional', true);
INSERT INTO public.leaderboard_scoring_template_rules (template_id, label, points, sort_order)
SELECT '00000000-0000-4000-8000-000000000508', label, points, sort_order
FROM (VALUES ('Juara 1', 110, 10), ('Juara 2', 90, 20), ('Juara 3', 80, 30), ('Lolos Seleksi / Finalis', 50, 40),
  ('Publikasi Ilmiah', 50, 50), ('Daftar + Submit', 20, 60)) AS rule(label, points, sort_order);

-- ---------------------------------------------------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------------------------------------------------

DO $$
DECLARE
  v_function regprocedure;
BEGIN
  FOR v_function IN
    SELECT p.oid::regprocedure FROM pg_proc p
    WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN (
      'leaderboard_name_key', 'leaderboard_period_guard', 'leaderboard_people', 'leaderboard_build_standings',
      'get_leaderboard_standings', 'leaderboard_require_admin', 'leaderboard_require_open_period',
      'leaderboard_admin_overview', 'leaderboard_admin_members', 'leaderboard_save_period', 'leaderboard_start_period',
      'leaderboard_archive_period', 'leaderboard_reopen_period', 'leaderboard_add_members',
      'leaderboard_set_member_hidden', 'leaderboard_add_award', 'leaderboard_delete_award',
      'leaderboard_admin_accounts', 'leaderboard_set_admin'
    )
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', v_function);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', v_function);
  END LOOP;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_leaderboard_standings(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.leaderboard_admin_overview(),
  public.leaderboard_admin_members(text),
  public.leaderboard_save_period(text, text, text),
  public.leaderboard_start_period(text, text, boolean),
  public.leaderboard_archive_period(text),
  public.leaderboard_reopen_period(text),
  public.leaderboard_add_members(text, jsonb),
  public.leaderboard_set_member_hidden(text, text, boolean),
  public.leaderboard_add_award(text, text, text, text, integer, date, text),
  public.leaderboard_delete_award(uuid),
  public.leaderboard_admin_accounts(),
  public.leaderboard_set_admin(uuid, boolean)
TO authenticated;

COMMIT;
