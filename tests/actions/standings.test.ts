import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NEXT_PUBLIC_SUPABASE_URL ??= 'http://127.0.0.1:54321';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??= 'test';
const { parseMembers, raporCsv, RAPOR_SCALE } = await import('../../src/lib/standings');

test('members can be pasted from Excel or typed by hand', () => {
  assert.deepEqual(
    parseMembers('Nama\tBidang\tJabatan\r\nAni Sintetis\tPSDM\tStaf Ahli\r\n\r\n Budi Sintetis ; RISTEK\nCitra Sintetis, INFOKOM, Kepala Bidang\nDewi Sintetis'),
    [
      { name: 'Ani Sintetis', unit: 'PSDM', position: 'Staf Ahli' },
      { name: 'Budi Sintetis', unit: 'RISTEK', position: '' },
      { name: 'Citra Sintetis', unit: 'INFOKOM', position: 'Kepala Bidang' },
      { name: 'Dewi Sintetis', unit: '', position: '' },
    ],
  );
});

test('the Rapor file leaves out what Rapor already has and what an admin hid', () => {
  const entry = { id: '1', track: null, category: null, points: 110, date: '2026-05-01', evidence_url: 'https://example.test/a' };
  const member = { unit: 'PSDM', position: '', avatar_url: null, in_rapor: true, has_account: true, is_added: false, is_hidden: false };
  const csv = raporCsv([
    { ...member, full_name: 'Ani Sintetis', entries: [
      { ...entry, source: 'leaderboard', competition: 'Lomba "A", Nasional', achievement: 'Juara 1' },
      { ...entry, source: 'rapor', competition: 'Lomba B', achievement: 'Juara 1' },
    ] },
    { ...member, full_name: 'Budi Sintetis', is_hidden: true, entries: [{ ...entry, source: 'admin', competition: 'Lomba C', achievement: 'Juara 2' }] },
    { ...member, full_name: 'Citra Sintetis', entries: [{ ...entry, source: 'admin', competition: '=1+1', achievement: 'Juara 3', date: null, evidence_url: null }] },
  ]);
  assert.equal(csv, [
    'nama,unit,kompetisi,capaian,tanggal,bukti',
    'Ani Sintetis,PSDM,"Lomba ""A"", Nasional",Juara 1,2026-05-01,https://example.test/a',
    "Citra Sintetis,PSDM,'=1+1,Juara 3,,",
  ].join('\r\n'));
});

test('the points offered to admins match the preset in the database', async () => {
  const { readFileSync } = await import('node:fs');
  const sql = readFileSync('deployment/remote/stage8_periods.sql', 'utf8');
  for (const rule of RAPOR_SCALE) assert.ok(sql.includes(`('${rule.label}', ${rule.points},`), rule.label);
});
