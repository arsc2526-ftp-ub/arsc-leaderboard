// Stands in for Supabase in the browser tests: the real deployment SQL on an in-memory Postgres, with synthetic people.
// ponytail: runs functions and plain one-table reads (eq filters). Nested reads return an empty list.
import { createServer } from 'node:http';
import { createDatabase, run, STAGES } from '../database/local-db.mjs';
import { ADMIN, MEMBER, SIM_PORT } from './accounts.mjs';

const db = await createDatabase();
for (const stage of STAGES) if (stage.sql) await run(db, stage.sql);
await db.exec(`
  CREATE TABLE rapor_payloads(member_code text PRIMARY KEY, release_code text NOT NULL, payload jsonb NOT NULL);
  DELETE FROM rapor_releases;`);

const UNITS = ['ADKEU', 'PSDM', 'PENKOM', 'RISTEK', 'INFOKOM'];
const FIRST = ['Ayu', 'Bagas', 'Citra', 'Damar', 'Elok', 'Fajar', 'Gita', 'Hana', 'Indra', 'Jati'];
const LAST = ['Pratama Sintetis', 'Lestari Sintetis', 'Wijaya Sintetis'];
const RESULTS = [['Juara 1', 110], ['Juara 2', 90], ['Juara 3', 80], ['Lolos Seleksi / Finalis', 50], ['Daftar + Submit', 20]];
const people = LAST.flatMap((last, l) => FIRST.map((first, f) => ({ name: `${first} ${last}`, unit: UNITS[(l + f) % 5], n: l * 10 + f })));
for (const [release, title] of [['RTP_2026', 'Rapor Tengah Periode'], ['SUKSESI_2026', 'Rapor Suksesi']]) {
  await db.query("INSERT INTO rapor_releases(release_code, title, period, status, is_active, created_at) VALUES ($1, $2, '2025-2026', 'published', $3, $4)",
    [release, title, release === 'RTP_2026', release === 'RTP_2026' ? '2026-07-01' : '2026-12-20']);
  for (const p of people) {
    const count = release === 'RTP_2026' ? (p.n < 14 ? 1 + (p.n % 2) : 0) : p.n < 24 ? 1 + (p.n % 3) : 0;
    const competitions = Array.from({ length: count }, (_, i) => {
      const [achievement, points] = RESULTS[(p.n + i * 2) % 5];
      return { name: `Lomba Karya Tulis Sintetis ${i + 1}`, achievement, points };
    });
    const code = `${release}_${String(p.n).padStart(3, '0')}`;
    await db.query("INSERT INTO rapor_members(member_code, release_code, name, unit, jabatan, status_penilaian) VALUES ($1, $2, $3, $4, 'Staf Ahli', 'Dinilai')", [code, release, p.name, p.unit]);
    await db.query('INSERT INTO rapor_payloads VALUES ($1, $2, $3)', [code, release, { competitions }]);
  }
}
for (const user of [ADMIN, MEMBER]) await db.query('INSERT INTO auth.users(id, email) VALUES ($1, $2)', [user.id, user.email]);
await db.query("INSERT INTO user_roles(user_id, role) VALUES ($1, 'admin')", [ADMIN.id]);
await db.query("SELECT link_arsc_account_from_reference($1, 'RTP_2026_000', 'RTP_2026', $2, $3, 'Staf Ahli')", [MEMBER.id, people[0].name, people[0].unit]);
await run(db, 'deployment/remote/stage8_periods.sql');

const session = (user) => {
  const expires_at = Math.floor(Date.now() / 1000) + 36_000;
  const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const access_token = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: user.id, email: user.email, role: 'authenticated', aud: 'authenticated', exp: expires_at })}.c2ltdWxhc2k`;
  return { access_token, token_type: 'bearer', expires_in: 36_000, expires_at, refresh_token: user.id, user: authUser(user) };
};
const authUser = (user) => ({ id: user.id, email: user.email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' });
const ident = (name) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error(`not simulated: ${name}`);
  return `"${name}"`;
};

async function rest(url, method, body, sub) {
  const [, , , first, fn] = url.pathname.split('/');
  const role = sub ? 'authenticated' : 'anon';
  return db.transaction(async (tx) => {
    await tx.query("SELECT set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub, role })]);
    await tx.exec(`SET LOCAL ROLE ${role}`);
    if (first === 'rpc') {
      const args = Object.entries(body ?? {});
      const list = args.map(([name], i) => `${ident(name)} => $${i + 1}`).join(', ');
      const { rows } = await tx.query(`SELECT f AS value, (SELECT proretset FROM pg_proc WHERE proname = '${fn}' LIMIT 1) AS many FROM public.${ident(fn)}(${list}) f`,
        args.map(([, value]) => (value && typeof value === 'object' ? JSON.stringify(value) : value)));
      return rows[0]?.many ? rows.map((row) => row.value) : rows[0]?.value ?? null;
    }
    if (method !== 'GET' || url.searchParams.get('select')?.includes('(')) return [];
    const filters = [...url.searchParams].filter(([, value]) => value.startsWith('eq.'));
    const where = filters.map(([name], i) => `${ident(name)}::text = $${i + 1}`).join(' AND ');
    return (await tx.query(`SELECT * FROM public.${ident(first)}${where && ` WHERE ${where}`}`, filters.map(([, value]) => value.slice(3)))).rows;
  });
}

createServer(async (request, response) => {
  const send = (status, value) => response
    .writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' })
    .end(value === undefined ? '' : JSON.stringify(value));
  if (request.method === 'OPTIONS') return send(204);
  const url = new URL(request.url, 'http://sim');
  let text = '';
  for await (const chunk of request) text += chunk;
  const body = text ? JSON.parse(text) : null;
  let sub;
  try { sub = JSON.parse(Buffer.from(request.headers.authorization.split('.')[1], 'base64url')).sub; } catch { /* visitor */ }
  const user = [ADMIN, MEMBER].find((x) => x.id === sub || x.id === body?.refresh_token || (x.email === body?.email && x.password === body?.password));
  try {
    if (url.pathname === '/auth/v1/token') return user ? send(200, session(user)) : send(400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
    if (url.pathname === '/auth/v1/user') return user ? send(200, authUser(user)) : send(401, { msg: 'no session' });
    if (url.pathname === '/auth/v1/logout') return send(204);
    if (!url.pathname.startsWith('/rest/v1/')) return send(404, {});
    const rows = await rest(url, request.method, body, sub);
    if (!request.headers.accept?.includes('vnd.pgrst.object')) return send(200, rows);
    return rows.length === 1 ? send(200, rows[0]) : send(406, { code: 'PGRST116', details: `The result contains ${rows.length} rows`, message: 'no single row' });
  } catch (error) {
    return send(error.code === '42501' ? 403 : 400, { message: error.message, code: error.code });
  }
}).listen(SIM_PORT, '127.0.0.1', () => console.log(`Supabase simulation on ${SIM_PORT}`));
