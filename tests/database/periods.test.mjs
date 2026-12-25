// Stage 8: periods, members, and standings read live from Rapor.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { createDatabase, run, STAGES } from './local-db.mjs';

const ADMIN = '10000000-0000-4000-8000-000000000001';
const MEMBER = '10000000-0000-4000-8000-000000000002';
const P = '2025-2026';
let db;

/** Runs SQL the way the API does: as a database role, with the user from the session token. */
async function as(user, sql, params = []) {
  const role = user === 'service' ? 'service_role' : user ? 'authenticated' : 'anon';
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(user && user !== 'service' ? { sub: user, role } : { role })]);
    await tx.exec(`set local role ${role}`);
    return (await tx.query(sql, params)).rows;
  });
}
const call = async (user, fn, ...args) =>
  (await as(user, `select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(', ')}) as value`, args)).map((r) => r.value);
const standings = async (period = null) => (await call(null, 'get_leaderboard_standings', period))[0];
const person = async (name) => (await call(ADMIN, 'leaderboard_admin_members', P)).find((m) => m.full_name === name);
const board = async (period) => (await standings(period)).members.map((m) => `${m.rank} ${m.name} ${m.points}`);
const release = (code, members) =>
  db.exec(`
    insert into rapor_releases(release_code, title, period, status, is_active) values('${code}', '${code}', 'x', 'published', true);
    ${members
      .map(([name, unit, competitions], i) => `
        insert into rapor_members(member_code, release_code, name, unit, jabatan, status_penilaian) values('${code}_${i}', '${code}', '${name}', '${unit}', 'Staf Ahli', 'Dinilai');
        insert into rapor_payloads(member_code, release_code, payload) values('${code}_${i}', '${code}', '${JSON.stringify({ competitions })}');`)
      .join('')}`);

before(async () => {
  db = await createDatabase();
  for (const stage of STAGES) if (stage.sql) await run(db, stage.sql);
  await db.exec(`
    create table rapor_payloads(member_code text primary key, release_code text not null, payload jsonb not null);
    delete from rapor_releases;
    insert into auth.users(id, email) values('${ADMIN}', 'admin@example.test'), ('${MEMBER}', 'anggota@example.test');
    insert into user_roles(user_id, role) values('${ADMIN}', 'admin');`);
  await release('RTP_2026', [['Citra Sintetis', 'ADKEU', []], ['Budi Sintetis', 'INFOKOM', []], ['Dewi Sintetis', 'RISTEK', []]]);
  await as('service', "select link_arsc_account_from_reference($1, 'RTP_2026_1', 'RTP_2026', 'Budi Sintetis', 'INFOKOM', 'Staf Ahli')", [MEMBER]);
  // A competition with an approved submission from before Stage 8.
  await db.exec(`
    insert into competitions(id, title, date, category) values('20000000-0000-4000-8000-000000000001', 'Lomba Lama 2026', '2026-05-01', 'Nasional');
    insert into leaderboard_competition_tracks(id, competition_id, name) values('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'Umum');
    insert into leaderboard_competition_scoring_rules(id, competition_id, label, points) values('40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'Juara 1', 110);`);
  await run(db, 'deployment/remote/preflight_stage8_periods.sql');
  await run(db, 'deployment/remote/stage8_periods.sql');
  await run(db, 'deployment/remote/verify_stage8_periods.sql');
});

test('the current period follows the published Rapor release', async () => {
  const now = await standings();
  assert.deepEqual(now.period, { code: P, name: 'Cakra Prakasa', is_active: true, archived_at: null });
  assert.equal(now.total_members, 3);
  assert.deepEqual(now.members, []);

  await release('SUKSESI_2026', [
    ['Citra  Sintetis', 'ADKEU', [{ name: 'AGREETION 2026', achievement: 'Juara 1', points: 110 }]],
    ['Budi Sintetis', 'INFOKOM', [
      { name: 'Lomba Lama 2026', achievement: 'Juara 3', points: 80 },
      { name: 'Dari Leaderboard', achievement: 'Juara 1', points: 110, source: 'leaderboard' },
      { name: 'ASIC 2026', achievement: 'Lolos Seleksi / Finalis', points: 50 },
    ]],
    ['Dewi Sintetis', 'RISTEK', []],
  ]);
  assert.deepEqual(await board(), [], 'a new release is only used after an admin picks it');
  await call(ADMIN, 'leaderboard_save_period', P, 'Cakra Prakasa', 'SUKSESI_2026');
  // Budi: 80 + 50. The entry that came from this app is not counted a second time.
  assert.deepEqual(await board(), ['1 Budi Sintetis 130', '2 Citra  Sintetis 110']);
});

test('an approved submission replaces the same competition from Rapor', async () => {
  const [{ log_id }] = await call(MEMBER, 'submit_participation_v3', '20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'https://example.test/bukti');
  assert.deepEqual(await board(), ['1 Budi Sintetis 130', '2 Citra  Sintetis 110'], 'pending does not count');
  await assert.rejects(call(ADMIN, 'leaderboard_archive_period', P), /Masih ada 1 pengajuan/);
  await call(ADMIN, 'review_participation_v3', log_id, 'approved', '40000000-0000-4000-8000-000000000001', '');
  assert.deepEqual(await board(), ['1 Budi Sintetis 160', '2 Citra  Sintetis 110']);
  const text = JSON.stringify(await standings());
  assert.ok(!text.includes('example.test'), 'evidence links stay private');
  assert.ok(!text.includes(MEMBER) && !text.includes('SUKSESI_2026_1'), 'no account or Rapor identifiers in public data');
});

test('admins add, take out, and bring back members, and record achievements', async () => {
  assert.deepEqual(await call(ADMIN, 'leaderboard_add_members', P, JSON.stringify([
    { name: ' Eka   Sintetis ', unit: 'Satgas', position: 'Anggota' }, { name: 'eka sintetis', unit: 'Satgas' }, { name: 'Fajar Sintetis' },
  ])), [2]);
  assert.equal((await standings()).total_members, 5);
  await call(ADMIN, 'leaderboard_add_award', P, 'Eka Sintetis', 'Lomba X', 'Juara 1', 110, '2026-08-01', null);
  await assert.rejects(call(ADMIN, 'leaderboard_add_award', P, 'Eka Sintetis', 'lomba x', 'juara 1', 110, null, null), /sudah tercatat/);
  await assert.rejects(call(ADMIN, 'leaderboard_add_award', P, 'Orang Lain', 'Lomba X', 'Juara 1', 110, null, null), /tidak ada di periode/);
  assert.deepEqual(await board(), ['1 Budi Sintetis 160', '2 Citra  Sintetis 110', '2 Eka Sintetis 110'], 'the same points share a rank');

  assert.deepEqual(await call(ADMIN, 'leaderboard_set_member_hidden', P, 'Fajar Sintetis', true), ['deleted']);
  assert.equal(await person('Fajar Sintetis'), undefined);
  assert.deepEqual(await call(ADMIN, 'leaderboard_set_member_hidden', P, 'Citra Sintetis', true), ['hidden']);
  assert.deepEqual(await board(), ['1 Budi Sintetis 160', '2 Eka Sintetis 110']);
  assert.deepEqual(await call(ADMIN, 'leaderboard_set_member_hidden', P, 'Citra Sintetis', false), ['restored']);
  assert.equal((await board()).length, 3);

  const award = (await person('Eka Sintetis')).entries[0];
  assert.equal(award.source, 'admin');
  await call(ADMIN, 'leaderboard_delete_award', award.id);
  assert.equal((await board()).length, 2);
  await call(ADMIN, 'leaderboard_add_award', P, 'Eka Sintetis', 'Lomba X', 'Juara 1', 110, null, null);
});

test('only admins can manage periods, and tables are closed to everyone else', async () => {
  for (const user of [null, MEMBER]) {
    for (const [fn, ...args] of [
      ['leaderboard_admin_overview'], ['leaderboard_admin_members', P], ['leaderboard_admin_accounts'],
      ['leaderboard_save_period', P, 'x', null], ['leaderboard_archive_period', P], ['leaderboard_reopen_period', P],
      ['leaderboard_start_period', '2026-2027', 'x', true], ['leaderboard_add_members', P, '[{"name":"Penyusup"}]'],
      ['leaderboard_set_member_hidden', P, 'Budi Sintetis', true], ['leaderboard_set_admin', MEMBER, true],
      ['leaderboard_add_award', P, 'Budi Sintetis', 'Lomba', 'Juara 1', 1000, null, null],
    ]) {
      await assert.rejects(call(user, fn, ...args), /Hanya admin|permission denied/, `${fn} as ${user ?? 'visitor'}`);
    }
    for (const fn of ['leaderboard_people', 'leaderboard_build_standings']) {
      await assert.rejects(call(user, fn, P), /permission denied/, fn);
    }
    for (const table of ['leaderboard_periods', 'leaderboard_roster', 'leaderboard_awards']) {
      await assert.rejects(as(user, `select * from ${table}`), /permission denied/, table);
    }
  }
  await assert.rejects(call(ADMIN, 'leaderboard_set_admin', ADMIN, false), /akses Anda sendiri/);
  await call(ADMIN, 'leaderboard_set_admin', MEMBER, true);
  assert.equal((await call(MEMBER, 'leaderboard_admin_accounts')).filter((a) => a.is_admin).length, 2);
  await call(ADMIN, 'leaderboard_set_admin', MEMBER, false);
});

test('an archived period keeps its standings while everything around it changes', async () => {
  const { members, total_members } = await standings();
  await assert.rejects(call(ADMIN, 'leaderboard_start_period', '2026-2027', 'Kabinet Baru', true), /masih berjalan/);
  await call(ADMIN, 'leaderboard_archive_period', P);

  // Between periods visitors keep seeing the last one, and submissions wait.
  const between = await standings();
  assert.equal(between.period.is_active, false);
  assert.deepEqual([between.members, between.total_members], [members, total_members]);
  await db.exec("insert into leaderboard_competition_tracks(id, competition_id, name) values('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', 'Poster')");
  const submit = () => call(MEMBER, 'submit_participation_v3', '20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000001', 'https://example.test/bukti');
  await assert.rejects(submit(), /Belum ada periode yang berjalan/);
  await assert.rejects(call(ADMIN, 'leaderboard_add_members', P, '[{"name":"Susulan"}]'), /sudah diarsipkan/);

  await assert.rejects(call(ADMIN, 'leaderboard_start_period', '2026-2028', '', true), /2026-2027/);
  await call(ADMIN, 'leaderboard_start_period', '2026-2027', 'Kabinet Baru', false);
  await db.exec("update rapor_payloads set payload = '{\"competitions\": []}'; update members set canonical_name = 'Nama Diganti'");
  assert.deepEqual((await standings(P)).members, members);
  const fresh = await standings();
  assert.deepEqual([fresh.period.code, fresh.total_members, fresh.members], ['2026-2027', 0, []]);
  await submit();
  assert.deepEqual((await as('service', "select period_code from participation_logs where status = 'pending'")), [{ period_code: '2026-2027' }]);
  await assert.rejects(call(ADMIN, 'leaderboard_reopen_period', P), /Hanya satu periode/);
  await assert.rejects(as('service', "update participation_logs set status = 'rejected' where period_code = '2025-2026'"), /sudah diarsipkan/);
});

test('a cabinet with new unit names can still link accounts', async () => {
  const user = '10000000-0000-4000-8000-000000000003';
  await db.query('insert into auth.users(id, email) values($1, $2)', [user, 'baru@example.test']);
  await as('service', "select link_arsc_account_from_reference($1, 'BARU_1', 'BARU', 'Gita Sintetis', 'Departemen Media', 'Staf')", [user]);
  const [profile] = await as('service', 'select bidang_biro, link_status from profiles where user_id = $1', [user]);
  assert.deepEqual(profile, { bidang_biro: 'DEPARTEMEN MEDIA', link_status: 'linked_exact' });
});

test('the rollback leaves Stage 7 working', async () => {
  await run(db, 'deployment/remote/operational_rollback_stage8.sql');
  assert.equal((await as(null, 'select * from get_public_leaderboard_v2()')).length > 0, true);
  await assert.rejects(standings(), /does not exist/);
});
