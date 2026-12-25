// Applies every deployed stage in order on an empty database and runs its preflight, checks, and verification.
import { test } from 'node:test';
import { createDatabase, run, STAGES } from './local-db.mjs';

test('stages 3 to 7 apply in order and pass their own checks', async (t) => {
  const db = await createDatabase();
  for (const stage of STAGES) {
    for (const file of [stage.sql, stage.check].filter(Boolean)) await t.test(file, () => run(db, file));
  }
});
