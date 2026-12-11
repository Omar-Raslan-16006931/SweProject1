/**
 * Re-creates the rows that expire on their own. Run it RIGHT BEFORE the evaluation slot
 * (backend running): node scripts/eval/reapply-eval.js [--only lock,session,hold]
 *
 *  U4      locked traveler: 5 wrong passwords through the real login API (lock lasts 15 minutes)
 *  S1      inactive session: every open U2 session gets its last activity moved 31 minutes back.
 *          Log in as U2 in the browser you will hand to the evaluator BEFORE running this.
 *  HOLD-F5 a Pending Payment hold on F5 by U7 (expires after 10 minutes)
 */
const mongoose = require('mongoose');
const C = require('./common');

(async () => {
  C.loadEnv();
  const A = C.args();
  const only = A.only ? String(A.only).split(',') : ['lock', 'session', 'hold'];
  const API = (A.api || process.env.EVAL_API_URL || 'http://127.0.0.1:3001') + '/api';
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;
  const seed = await db.collection('eval_seed').findOne({});
  if (!seed) throw new Error('No evaluation data found. Run seed-eval.js first.');
  const acc = seed.ids.accounts;

  if (only.includes('lock')) {
    const c = new C.Client(API, 'U4');
    for (let i = 0; i < 5; i++) await c.login(acc.U4.email, 'WrongPassword1').catch(() => {});
    const u = await db.collection('users').findOne({ email: acc.U4.email });
    if (!(u.lockUntil > new Date())) throw new Error('U4 did not get locked; check the login lockout settings');
    C.log(`✓ U4 ${acc.U4.email} locked until ${u.lockUntil.toISOString()} (correct password: ${acc.U4.password})`);
  }

  if (only.includes('session')) {
    const u2 = await db.collection('users').findOne({ email: acc.U2.email });
    const back = new Date(Date.now() - 31 * 60000);
    const r = await db.collection('sessions').updateMany({ user: u2._id, revokedAt: { $exists: false } }, { $set: { lastActivityAt: back } });
    if (!r.modifiedCount) C.log('! S1: U2 has no open session. Log in as U2 in the browser first, then run: --only session');
    else C.log(`✓ S1 ${r.modifiedCount} U2 session(s) last active ${back.toISOString()} (> 30 minutes ago)`);
  }

  if (only.includes('hold')) {
    const c = new C.Client(API, 'U7');
    await c.login(acc.U7.email, acc.U7.password);
    const hold = await c.post('/flight-bookings/hold', {
      outboundFlightId: seed.ids.flights.F5,
      outboundCabinClass: 'Economy',
      passengers: [{ fullName: 'Rana Youssef', dateOfBirth: '1996-02-03', passportNumber: `H${Date.now().toString().slice(-8)}`, type: 'adult' }],
    });
    C.log(`✓ HOLD-F5 ${hold.id} Pending Payment by U7 until ${hold.holdExpiresAt}`);
  }
  await mongoose.disconnect();
})().catch(async (e) => {
  console.error('REAPPLY FAILED:', e.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
