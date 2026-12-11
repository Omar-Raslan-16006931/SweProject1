/**
 * Restores the evaluation data: wipes everything except the official reference data and the admin
 * account, then runs seed-eval.js again with the same evaluation date.
 *
 *   node scripts/eval/reset-eval.js --date 2026-12-12 --yes [--luxor-city .. --luxor-airport ..]
 *
 * This deletes ALL users (except admins), bookings, payments, flights, hotels, itineraries and posts
 * in the database named in MONGODB_URI. Use it only on the evaluation database.
 */
const { spawnSync } = require('child_process');
const mongoose = require('mongoose');
const C = require('./common');

const KEEP = new Set(['countries', 'cities', 'airports', 'attractions', 'currencies', 'exchange_rates']);

(async () => {
  C.loadEnv();
  const A = C.args();
  C.parseD(A.date);
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;
  const cols = (await db.listCollections().toArray()).map((c) => c.name).filter((n) => !KEEP.has(n));
  const counts = await Promise.all(cols.map(async (n) => `${n}: ${await db.collection(n).countDocuments()}`));
  C.log(`Database "${db.databaseName}". Will clear:\n  ${counts.join('\n  ')}\n(keeping reference data and admin accounts)`);
  if (!A.yes) {
    C.log('\nNothing deleted. Add --yes to really reset.');
    return mongoose.disconnect();
  }
  for (const n of cols) {
    if (n === 'users') await db.collection('users').deleteMany({ role: { $ne: 'admin' } });
    else await db.collection(n).deleteMany({});
  }
  await db.collection('users').updateMany({ role: 'admin' }, { $set: { failedLoginAttempts: 0 }, $unset: { lockUntil: 1 } });
  await mongoose.disconnect();
  C.log('Cleared. Seeding again...\n');
  const pass = process.argv.slice(2).filter((a) => a !== '--yes');
  const r = spawnSync(process.execPath, [require.resolve('./seed-eval.js'), ...pass], { stdio: 'inherit' });
  process.exit(r.status ?? 1);
})().catch((e) => {
  console.error('RESET FAILED:', e.message);
  process.exit(1);
});
