// An in-memory Postgres with the roles, auth, Rapor, and Halo objects that the deployment SQL expects.
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const DEPLOY = 'deployment/remote';
const TESTS = 'tests/database';

/** Every deployed stage in order. `check` runs with the stage only when the tests ask for it. */
export const STAGES = [
  { sql: `${TESTS}/mock_rapor_tables.sql` },
  { sql: `${TESTS}/mock_halo_identity.sql` },
  { sql: `${TESTS}/setup_stage2c_rpc.sql` },
  { check: `${TESTS}/capture_pre_stage3.sql` },
  { sql: `${DEPLOY}/stage3_restricted_write.sql`, check: `${TESTS}/test_stage3.sql` },
  { check: `${DEPLOY}/preflight_stage4_identity_single_result.sql` },
  { sql: `${DEPLOY}/stage4_identity_and_public_reads.sql`, check: `${TESTS}/test_stage4_identity.sql` },
  { check: `${DEPLOY}/verify_stage4_identity.sql` },
  { check: `${DEPLOY}/preflight_stage5_scoring.sql` },
  { sql: `${DEPLOY}/stage5_configurable_scoring.sql`, check: `${TESTS}/test_stage5_scoring.sql` },
  { check: `${DEPLOY}/verify_stage5_scoring.sql` },
  { check: `${DEPLOY}/preflight_stage6_competition_proposals.sql` },
  { sql: `${DEPLOY}/stage6_competition_proposals.sql`, check: `${TESTS}/test_stage6_competition_proposals.sql` },
  { check: `${DEPLOY}/verify_stage6_competition_proposals.sql` },
  { check: `${DEPLOY}/preflight_stage7_operations.sql` },
  { sql: `${DEPLOY}/stage7_operations.sql`, check: `${TESTS}/test_stage7_operations.sql` },
  { check: `${DEPLOY}/verify_stage7_operations.sql` },
];

export async function createDatabase() {
  const db = await PGlite.create();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS; CREATE ROLE supabase_admin;
    CREATE SCHEMA auth;
    GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
    CREATE TABLE auth.users (
      instance_id uuid, id uuid PRIMARY KEY DEFAULT gen_random_uuid(), aud text, role text, email text UNIQUE,
      encrypted_password text, email_confirmed_at timestamptz, invited_at timestamptz, last_sign_in_at timestamptz,
      raw_app_meta_data jsonb, raw_user_meta_data jsonb, is_super_admin boolean, phone text,
      confirmation_token text, recovery_token text, email_change text, email_change_token_new text,
      created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
    );
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS
      $$ SELECT coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''), auth.jwt() ->> 'sub')::uuid $$;
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS
      $$ SELECT coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), auth.jwt() ->> 'role') $$;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;
    CREATE PUBLICATION supabase_realtime;`);
  // The last migration is an early copy of Stage 3, which production received from deployment/remote instead.
  for (const file of readdirSync('supabase/migrations').sort().filter((name) => !name.includes('stage3'))) {
    await run(db, `supabase/migrations/${file}`);
  }
  return db;
}

export async function run(db, file) {
  try {
    await db.exec(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`${file}: ${error.message}${error.where ? `\n${error.where}` : ''}`, { cause: error });
  }
}
