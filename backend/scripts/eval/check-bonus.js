#!/usr/bin/env node
/**
 * API checks for the bonus features against the seeded evaluation data (run AFTER eval:seed).
 * Every change it makes is undone at the end, so the evaluation data stays as seeded.
 *   node scripts/eval/check-bonus.js [--api http://localhost:3001/api]
 */
const fs = require('fs');
const path = require('path');
const C = require('./common');

C.loadEnv();
const A = C.args();
const API = A.api || process.env.EVAL_API || 'http://localhost:3001/api';
const ids = JSON.parse(fs.readFileSync(path.join(__dirname, 'out', 'eval-ids.json'), 'utf8'));
let pass = 0;
let fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) pass++; else fail++;
  C.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${ok || !detail ? '' : ` -> ${detail}`}`);
};
const status = async (fn) => { try { await fn(); return 200; } catch (e) { const m = /-> (\d{3})/.exec(e.message); return m ? Number(m[1]) : e.message; } };
const login = async (key, email, pw) => { const c = new C.Client(API, key); await c.login(email, pw); return c; };

(async () => {
  const U1 = await login('U1', 'u1.eval@example.com', 'Travel2026');
  const U2 = await login('U2', 'u2.eval@example.com', 'Travel2026');
  const M3 = await login('M3', 'm3.eval@example.com', 'Moderator2026');
  const M4 = await login('M4', 'm4.eval@example.com', 'Moderator2026');
  const ADM = await login('A1', process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
  const anon = new C.Client(API, 'guest');
  const H1 = ids.hotels.H1;

  C.log('\nHTL-26 review replies');
  const reviews = await anon.get(`/hotels/${H1}/reviews`);
  const r = reviews.items[0];
  check('H1 has reviews to reply to', reviews.total >= 10, reviews.total);
  check('another hotel\'s moderator cannot reply (403)', (await status(() => M4.put(`/reviews/${r.id}/reply`, { text: 'x' }))) === 403);
  check('a traveler cannot reply (403)', (await status(() => U1.put(`/reviews/${r.id}/reply`, { text: 'x' }))) === 403);
  check('empty reply rejected (400)', (await status(() => M3.put(`/reviews/${r.id}/reply`, { text: '   ' }))) === 400);
  const replied = await M3.put(`/reviews/${r.id}/reply`, { text: 'Thank you for staying with us' });
  check('own hotel moderator replies', replied.reply?.text === 'Thank you for staying with us');
  const pub = (await anon.get(`/hotels/${H1}/reviews`)).items.find((x) => x.id === r.id);
  check('reply is public on the reviews page', pub?.reply?.text === 'Thank you for staying with us');
  await M3.del(`/reviews/${r.id}/reply`);
  check('reply removed', !(await anon.get(`/hotels/${H1}/reviews`)).items.find((x) => x.id === r.id)?.reply);

  C.log('\nBON-02 favourites');
  check('guest cannot save (401)', (await status(() => anon.post('/favourites', { type: 'hotel', targetId: H1 }))) === 401);
  check('moderator cannot save (403)', (await status(() => M3.post('/favourites', { type: 'hotel', targetId: H1 }))) === 403);
  await U2.post('/favourites', { type: 'hotel', targetId: H1 });
  await U2.post('/favourites', { type: 'hotel', targetId: H1 }); // second add is a no-op
  check('saved hotel shows as saved', (await U2.get(`/favourites/hotel/${H1}`)).saved === true);
  const favs = await U2.get('/favourites?type=hotel');
  check('saved twice is listed once', favs.items.filter((f) => f.targetId === H1).length === 1);
  check('a private itinerary cannot be saved (404)', (await status(() => U2.post('/favourites', { type: 'itinerary', targetId: ids.itineraries.I1 }))) === 404);
  await U2.post('/favourites', { type: 'itinerary', targetId: ids.itineraries.I2 });
  check('a public itinerary can be saved', (await U2.get(`/favourites/itinerary/${ids.itineraries.I2}`)).saved === true);
  check('other users do not see it', (await U1.get(`/favourites/hotel/${H1}`)).saved === false);
  await U2.del(`/favourites/hotel/${H1}`);
  await U2.del(`/favourites/itinerary/${ids.itineraries.I2}`);
  check('removed again', (await U2.get('/favourites')).total === 0);

  C.log('\nBON-01 admin analytics');
  const an = await ADM.get('/admin/analytics');
  check('currency is EGP', an.currency === 'EGP', an.currency);
  check('paid bookings counted', an.totals.flightBookings >= 5 && an.totals.hotelBookings >= 10, JSON.stringify(an.totals));
  check('refunds counted (FB2, HB6)', an.totals.refunds > 0, an.totals.refunds);
  check('net = revenue - refunds', Math.abs(an.totals.net - (an.totals.revenue - an.totals.refunds)) < 0.01);
  check('per-provider rows add up to the total', Math.abs([...an.airlines, ...an.hotels].reduce((s, x) => s + x.revenue, 0) - an.totals.revenue) < 0.01);
  check('reversed range rejected (400)', (await status(() => ADM.get('/admin/analytics?from=2026-12-20&to=2026-12-10'))) === 400);
  check('travelers cannot open it (403)', (await status(() => U1.get('/admin/analytics'))) === 403);

  C.log('\nITN-27 bookings on itinerary days');
  const I1 = ids.itineraries.I1;
  const it = await U1.get(`/itineraries/${I1}`);
  const day = it.days[0].id;
  const before = await U1.get(`/itineraries/${I1}/budget-summary?currency=EGP`);
  const linkable = await U1.get(`/itineraries/${I1}/linkable-bookings`);
  const fb1 = linkable.find((b) => b.bookingId === ids.flightBookings.FB1);
  check('FB1 (Confirmed) is linkable', !!fb1);
  check('FB2 (Cancelled) is not offered', !linkable.some((b) => b.bookingId === ids.flightBookings.FB2));
  check('another user\'s booking cannot be linked', (await status(() => U1.post(`/itineraries/${I1}/days/${day}/bookings`, { type: 'flight', bookingId: ids.flightBookings.FB3 }))) >= 400);
  check('a cancelled booking cannot be linked (400)', (await status(() => U1.post(`/itineraries/${I1}/days/${day}/bookings`, { type: 'flight', bookingId: ids.flightBookings.FB2 }))) === 400);
  await U1.post(`/itineraries/${I1}/days/${day}/bookings`, { type: 'flight', bookingId: ids.flightBookings.FB1 });
  check('linking twice rejected (400)', (await status(() => U1.post(`/itineraries/${I1}/days/${day}/bookings`, { type: 'flight', bookingId: ids.flightBookings.FB1 }))) === 400);
  const after = await U1.get(`/itineraries/${I1}/budget-summary?currency=EGP`);
  const delta = after.byCategory.intercity_transport - before.byCategory.intercity_transport;
  check('flight adds its total to intercity transport', Math.abs(delta - fb1.amount) < 0.01, `${delta} vs ${fb1.amount}`);
  check('someone else cannot see or change the link', (await status(() => U2.del(`/itineraries/${I1}/days/${day}/bookings/${ids.flightBookings.FB1}`))) >= 400);
  await U1.del(`/itineraries/${I1}/days/${day}/bookings/${ids.flightBookings.FB1}`);
  const back = await U1.get(`/itineraries/${I1}/budget-summary?currency=EGP`);
  check('unlinking restores the budget', Math.abs(back.total - before.total) < 0.01);

  C.log('\nBLG-13 itinerary on a post');
  check('a private itinerary cannot be attached (400)', (await status(() => U1.post('/posts', { title: 'x', body: 'y', tags: [], status: 'Draft', itineraryId: I1 }))) === 400);
  check('someone else\'s itinerary cannot be attached (404)', (await status(() => U2.post('/posts', { title: 'x', body: 'y', tags: [], status: 'Draft', itineraryId: ids.itineraries.I2 }))) === 404);
  const post = await U1.post('/posts', { title: 'Bonus check', body: 'Attached trip', tags: [], status: 'Published', itineraryId: ids.itineraries.I2 });
  const seen = await anon.get(`/posts/${post.id}`);
  check('readers see the attached itinerary', seen.itinerary?.id === ids.itineraries.I2, JSON.stringify(seen.itinerary));
  await U1.del(`/posts/${post.id}`);

  C.log('\nFX (EGP platform currency)');
  const s5 = await U1.get(`/itineraries/${ids.itineraries.I5}/budget-summary?currency=EGP`);
  const rates = await anon.get('/exchange-rates');
  const usd = rates.rates.USD / rates.rates.EGP; // USD per 1 EGP
  check('I5: 1000 EGP + 50 USD converted with the cached rate', Math.abs(s5.total - (1000 + 50 / usd)) < 1, `${s5.total} (rates base ${rates.base})`);
  check('50 USD is worth more than 50 EGP', s5.total > 1100, s5.total);

  C.log(`\nRESULT: ${pass}/${pass + fail} bonus checks passed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { C.log(`\nERROR ${e.message}`); process.exit(1); });
