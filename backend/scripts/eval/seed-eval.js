/**
 * Final-evaluation seed (SP1_Final_Evaluation_Student_Pack.xlsx, sheet "Seed List").
 *
 *   node scripts/eval/seed-eval.js --date 2026-12-12 [--luxor-city luxor --luxor-airport LXR]
 *
 * Needs: the backend running (npm run start:prod), `stripe listen` forwarding webhooks, reference data
 * seeded (npm run seed), and an EMPTY evaluation dataset (run reset-eval.js first if it already exists).
 *
 * Every booking is created and paid through the real API with Stripe test PaymentIntents. Rows that must be
 * in the past (completed stays, the departed flight, expired holds, older posts) are first created normally
 * and then moved back in time in MongoDB, so their shape is exactly what the app produces.
 * Output: scripts/eval/out/eval-handout.md (accounts + every seeded row) and eval-ids.json.
 */
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const C = require('./common');

C.loadEnv();
const A = C.args();
const D = C.parseD(A.date);
const API = (A.api || process.env.EVAL_API_URL || 'http://127.0.0.1:3001') + '/api';
const LUXOR_CITY = A['luxor-city'] || 'luxor';
const LUXOR_AIRPORT = A['luxor-airport'] || 'LXR';
const OUT = path.join(__dirname, 'out');

const PW = { traveler: 'Travel2026', moderator: 'Moderator2026', temp: 'TempPass2026' };
const ids = { D, accounts: {}, rows: {} };
const notes = [];
const row = (id, value) => { ids.rows[id] = value; C.log(`  ✓ ${id}`); };
const oid = (s) => new mongoose.Types.ObjectId(String(s));

// ------------------------------------------------------------------ webhook: stripe listen, with a signed fallback
let stripeLib = null;
async function confirmPayment(c, type, bookingId) {
  await c.post(`/bookings/${type}/${bookingId}/accept-policies`);
  const pay = await c.post('/payments', { bookingType: type, bookingId });
  await c.post(`/payments/${pay.id}/test-confirm`, { paymentMethod: 'pm_card_visa' });
  const url = `/${type === 'flight' ? 'flight-bookings' : 'hotel-bookings'}/${bookingId}`;
  const confirmed = async () => (await c.get(url)).status === 'Confirmed';
  try {
    await C.waitFor(`${type} booking ${bookingId} to be confirmed by the payment_intent.succeeded webhook`, confirmed, { timeoutMs: 20000 });
  } catch (e) {
    // Only when explicitly allowed (local tests without `stripe listen`): deliver a signed webhook ourselves.
    if (!A['self-webhook'] || !process.env.STRIPE_WEBHOOK_SECRET) {
      throw new Error(`${e.message}. Is \`stripe listen --forward-to localhost:3001/api/payments/webhook\` running?`);
    }
    stripeLib = stripeLib || require('stripe');
    const payload = JSON.stringify({ id: `evt_seed_${Date.now()}`, object: 'event', type: 'payment_intent.succeeded', data: { object: { id: pay.stripePaymentIntentId, object: 'payment_intent', status: 'succeeded' } } });
    const header = stripeLib.webhooks.generateTestHeaderString({ payload, secret: process.env.STRIPE_WEBHOOK_SECRET });
    await fetch(`${API}/payments/webhook`, { method: 'POST', headers: { 'content-type': 'application/json', 'stripe-signature': header }, body: payload });
    await C.waitFor(`${type} booking ${bookingId} confirmation`, confirmed, { timeoutMs: 15000 });
  }
  return pay;
}

const adult = (name, passport) => ({ fullName: name, dateOfBirth: '1995-04-12', passportNumber: passport, type: 'adult' });
async function bookFlight(c, flight, cabin, passengers) {
  const hold = await c.post('/flight-bookings/hold', { outboundFlightId: flight.id, outboundCabinClass: cabin, passengers });
  const pay = await confirmPayment(c, 'flight', hold.id);
  return { ...hold, payment: pay };
}
async function bookHotel(c, hotelId, roomId, checkIn, checkOut, adults = 2) {
  const res = await c.post('/hotel-bookings', { hotelId, checkIn, checkOut, rooms: [{ roomId, adults }] });
  const pay = await confirmPayment(c, 'hotel', res.id);
  return { ...res, payment: pay };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  C.writeBigJpg();
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set (backend/.env)');
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;
  C.log(`Evaluation seed for D = ${D} on database "${db.databaseName}" through ${API}`);

  if (await db.collection('eval_seed').findOne({})) {
    throw new Error('Evaluation data already exists in this database. Run `npm run eval:reset -- --date ' + D + ' --yes` instead.');
  }

  // ---------------------------------------------------------------- REF / CFG
  C.log('\nREF / CFG');
  const anon = new C.Client(API, 'guest');
  const airports = await anon.get('/airports');
  const cities = await anon.get('/cities');
  // The Seed List uses Luxor (city "luxor", airport "LXR"), but the official reference datasets do not contain them.
  // We add exactly those two records (real-world data, same id format as the datasets) only if they are missing,
  // marked with source "seed-list" so they can be told apart from the official rows. Nothing else is invented.
  if (LUXOR_CITY === 'luxor' && !cities.some((c) => c._id === 'luxor')) {
    await db.collection('cities').updateOne({ _id: 'luxor' }, { $setOnInsert: { name: 'Luxor', countryCode: 'EG', source: 'seed-list' } }, { upsert: true });
    cities.push({ _id: 'luxor', name: 'Luxor', countryCode: 'EG' });
    notes.push('Added city "luxor" (Luxor, EG): required by the Seed List, missing from the official Cities dataset');
  }
  if (LUXOR_AIRPORT === 'LXR' && !airports.some((a) => a._id === 'LXR')) {
    await db.collection('airports').updateOne({ _id: 'LXR' }, { $setOnInsert: { name: 'Luxor International Airport', cityId: 'luxor', countryCode: 'EG', timeZone: 'Africa/Cairo', source: 'seed-list' } }, { upsert: true });
    airports.push({ _id: 'LXR', cityId: 'luxor' });
    notes.push('Added airport "LXR" (Luxor International Airport, Africa/Cairo): required by the Seed List, missing from the official Airports dataset');
  }
  const need = ['CAI', 'DXB', 'LHR', 'CDG', 'RUH', 'HND', 'FRA', 'JFK', LUXOR_AIRPORT];
  const missingAirports = need.filter((x) => !airports.some((a) => a._id === x));
  const missingCity = cities.some((c) => c._id === LUXOR_CITY) ? [] : [LUXOR_CITY];
  if (missingAirports.length || missingCity.length) {
    throw new Error(`Not in the reference data: airports [${missingAirports.join(', ')}] cities [${missingCity.join(', ')}]. Run npm run seed first.`);
  }
  const luxorName = cities.find((c) => c._id === LUXOR_CITY).name;
  const luxorCountry = cities.find((c) => c._id === LUXOR_CITY).countryCode;
  const added = notes.length; // luxor / LXR added above only when the official data lacks them
  row('REF', `${airports.length} airports, ${cities.length} cities${added ? ` (official datasets + Luxor / LXR from the Seed List, see Notes)` : ' from the official datasets'}`);
  if (!(await db.collection('currencies').findOne({ _id: 'EGP' }))) throw new Error('EGP is not a supported currency in the reference data');
  row('CFG', 'platform currency EGP (PLATFORM_CURRENCY), Stripe keys in backend/.env');

  // ---------------------------------------------------------------- Accounts
  C.log('\nAccounts');
  const admin = new C.Client(API, 'A1 admin');
  if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) throw new Error('ADMIN_EMAIL / ADMIN_PASSWORD are not set (backend/.env)');
  await admin.login(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
  ids.accounts.A1 = { email: process.env.ADMIN_EMAIL.toLowerCase(), password: '(ADMIN_PASSWORD in backend/.env)', role: 'admin' };
  row('A1', process.env.ADMIN_EMAIL.toLowerCase());

  const travelers = {
    U1: 'Omar Traveler', U2: 'Sara Second', U3: 'Samir Suspended', U4: 'Laila Locked', U5: 'Dina Disposable', U6: 'Hany Suspendable', U7: 'Rana Reset',
    X1: 'Youssef Reviewer', X2: 'Mariam Reviewer', X3: 'Karim Reviewer', X4: 'Nour Reviewer', X5: 'Ali Reviewer', X6: 'Salma Reviewer',
  };
  const U = {};
  for (const [key, name] of Object.entries(travelers)) {
    const email = `${key.toLowerCase()}.eval@example.com`;
    const c = new C.Client(API, key);
    await c.post('/auth/register', { name, email, password: PW.traveler, acceptTerms: true });
    await c.login(email, PW.traveler);
    const me = await c.patch('/users/me', { preferredCurrency: 'EGP' });
    U[key] = Object.assign(c, { id: me.id, email, name });
    ids.accounts[key] = { email, password: PW.traveler, role: 'user', id: me.id, name };
  }
  ['U1', 'U2', 'U5', 'U6', 'U7'].forEach((k) => row(k, U[k].email));

  // ---------------------------------------------------------------- Providers (admin)
  C.log('\nAirlines and hotels');
  const AL1 = await admin.post('/airlines', { name: 'Pharaoh Air', code: 'PH' });
  const AL2 = await admin.post('/airlines', { name: 'Desert Star Airways', code: 'DS' });
  const AL4 = await admin.post('/airlines', { name: 'Oasis Wings', code: 'OW' });
  const hotelBase = { countryCode: 'EG', starClass: 4, amenities: ['WiFi', 'Breakfast', 'Pool', 'Airport shuttle'] };
  const H1 = await admin.post('/hotels', { ...hotelBase, name: 'Nile Garden Hotel', address: '12 Corniche El Nil, Garden City', cityId: 'cairo', starClass: 5, description: 'Calm rooms over the Nile, ten minutes from Tahrir Square.' });
  const H2 = await admin.post('/hotels', { ...hotelBase, name: 'Zamalek Quiet Inn', address: '4 Ismail Mohamed St, Zamalek', cityId: 'cairo', starClass: 3, description: 'A small inn on Zamalek island.' });
  const H4 = await admin.post('/hotels', { ...hotelBase, countryCode: luxorCountry, name: `${luxorName} Karnak View Hotel`, address: `1 Corniche, ${luxorName}`, cityId: LUXOR_CITY, starClass: 4 });

  // ---------------------------------------------------------------- Moderators (admin API -> audit log), then first-login password change
  const mods = {
    M1: { name: 'Mona Airline', role: 'airline_moderator', providerId: AL1.id },
    M2: { name: 'Tarek Airline', role: 'airline_moderator', providerId: AL2.id },
    M3: { name: 'Heba Hotel', role: 'hotel_moderator', providerId: H1.id },
    M4: { name: 'Ziad Hotel', role: 'hotel_moderator', providerId: H2.id },
    M5: { name: 'Amr Airline', role: 'airline_moderator', providerId: AL4.id },
    M6: { name: 'Khaled Hotel', role: 'hotel_moderator', providerId: H4.id }, // H4 moderator (optional in the Seed List)
  };
  const M = {};
  for (const [key, m] of Object.entries(mods)) {
    const email = `${key.toLowerCase()}.eval@example.com`;
    const created = await admin.post('/admin/moderators', { name: m.name, email, role: m.role, providerId: m.providerId, temporaryPassword: PW.temp });
    const c = new C.Client(API, key);
    await c.login(email, PW.temp);
    await c.patch('/auth/change-password', { currentPassword: PW.temp, newPassword: PW.moderator });
    await c.login(email, PW.moderator);
    M[key] = Object.assign(c, { id: created.id, email });
    ids.accounts[key] = { email, password: PW.moderator, role: m.role, provider: m.providerId };
    row(key, `${email} -> ${m.role === 'airline_moderator' ? 'airline' : 'hotel'} ${m.providerId}`);
  }
  ids.accounts['NEW-MOD'] = { email: 'newmod.live@example.com', password: 'TempLive2026', role: 'created live by the admin (ADM-S01)' };
  ids.accounts['NEW-USER'] = { email: 'newuser.live@example.com', password: 'Register2026', role: 'registered live (ACC-S01)' };
  row('NEW-MOD', 'newmod.live@example.com / newuser.live@example.com (not seeded)');

  // ---------------------------------------------------------------- AL1 config (M1)
  C.log('\nFlights');
  const logo = new FormData();
  logo.append('logo', C.file('airline-logo.png', 'image/png'), 'airline-logo.png');
  await M.M1.post(`/airlines/${AL1.id}/logo`, logo);
  const tiers = [{ daysBefore: 7, refundPercent: 100 }, { daysBefore: 3, refundPercent: 50 }, { daysBefore: 1, refundPercent: 20 }];
  await M.M1.put(`/airlines/${AL1.id}/cancellation-policy`, { tiers });
  await M.M1.put(`/airlines/${AL1.id}/baggage-policy`, { extraBagPrice: 200, maxExtraBags: 2 });
  row('AL1', `${AL1.id} Pharaoh Air (PH): logo, tiers 7d 100% / 3d 50% / 1d 20%, extra bag 200, max 2`);
  row('AL2', `${AL2.id} Desert Star Airways (DS)`);
  row('AL4', `${AL4.id} Oasis Wings (OW)`);

  const eco = (seats, price = 1000) => ({ class: 'Economy', seats, price, freeBags: 1, maxBagWeightKg: 23 });
  const biz = (seats, price = 2000) => ({ class: 'Business', seats, price, freeBags: 2, maxBagWeightKg: 32 });
  const fly = (c, flightNumber, from, to, dep, arr, cabins) => c.post('/flights', { flightNumber, departureAirport: from, arrivalAirport: to, departureLocal: dep, arrivalLocal: arr, cabins });

  const F1 = await fly(M.M1, 'PH101', 'CAI', LUXOR_AIRPORT, C.at(D, 5, '08:00'), C.at(D, 5, '09:10'), [eco(20), biz(8)]);
  const F2 = await fly(M.M1, 'PH102', LUXOR_AIRPORT, 'CAI', C.at(D, 9, '18:00'), C.at(D, 9, '19:10'), [eco(20), biz(8)]);
  const F3 = await fly(M.M1, 'PH301', 'CAI', 'RUH', C.at(D, 12, '10:00'), C.at(D, 12, '13:00'), [eco(1)]);
  const F4 = await fly(M.M1, 'PH401', 'CAI', 'LHR', C.at(D, 5, '09:00'), C.at(D, 5, '12:00'), [eco(30), biz(10)]);
  const F5 = await fly(M.M1, 'PH501', 'CAI', 'CDG', C.at(D, 14, '11:00'), C.at(D, 14, '13:30'), [eco(30), biz(10)]);
  const F6 = await fly(M.M1, 'PH601', 'CAI', 'DXB', C.at(D, 3, '10:00'), C.at(D, 3, '14:00'), [eco(30)]); // moved to the past below
  const F7 = await fly(M.M1, 'PH701', 'CAI', 'HND', C.at(D, 10, '22:00'), C.at(D, 11, '17:30'), [eco(30), biz(10)]);
  const F8 = await fly(M.M2, 'DS801', 'DXB', 'FRA', C.at(D, 6, '08:00'), C.at(D, 6, '12:00'), [eco(30)]);
  const F9 = await fly(M.M5, 'OW901', 'CAI', 'FRA', C.at(D, 7, '10:00'), C.at(D, 7, '13:30'), [eco(30)]);
  const F10 = await fly(M.M2, 'DS100', 'DXB', 'CAI', C.at(D, 5, '07:00'), C.at(D, 5, '09:00'), [eco(30)]);
  const F11 = await fly(M.M2, 'DS110', 'CAI', 'DXB', C.at(D, 8, '15:00'), C.at(D, 8, '20:00'), [eco(30)]);
  const fid = (f) => `${f.id} ${f.flightNumber} ${f.departure.airport}->${f.arrival.airport} ${f.departure.localTime}`;
  row('F1', fid(F1)); row('F2', fid(F2)); row('F3', `${fid(F3)} (1 Economy seat)`); row('F4', fid(F4)); row('F5', fid(F5));
  row('F7', `${fid(F7)} | local ${F7.departure.localTime} ${F7.departure.timeZone} = UTC ${F7.departure.utc}; arrives local ${F7.arrival.localTime} ${F7.arrival.timeZone} = UTC ${F7.arrival.utc}`);
  row('F8', fid(F8)); row('F9', fid(F9)); row('F10 / F11', `${fid(F10)} | ${fid(F11)}`);
  row('EMPTY', `CAI -> JFK on ${C.day(D, 5)} (no flights on that route at all)`);

  // ---------------------------------------------------------------- Hotels (M3 / M4 / admin)
  C.log('\nHotels');
  const photos = new FormData();
  for (const n of ['photo-1.jpg', 'photo-2.jpg', 'photo-3.jpg']) photos.append('images', C.file(n, 'image/jpeg'), n);
  await M.M3.post(`/hotels/${H1.id}/photos`, photos);
  const hotelPolicy = { checkInTime: '14:00', checkOutTime: '12:00', cancellationTiers: tiers };
  await M.M3.put(`/hotels/${H1.id}/policies`, hotelPolicy);
  await M.M4.put(`/hotels/${H2.id}/policies`, hotelPolicy);
  await M.M6.put(`/hotels/${H4.id}/policies`, hotelPolicy);

  const room = async (c, hotel, number, pricePerNight, from, to, maxOccupancy = 2) => {
    const r = await c.post(`/hotels/${hotel.id}/rooms`, { number, type: 'Double', beds: 1, maxOccupancy, pricePerNight });
    await c.post(`/hotels/${hotel.id}/rooms/${r.id}/availability`, { from, to });
    return r;
  };
  const R = {};
  const prices = { R1: 1000, R2: 1500, R3: 1200, R4: 1100, R5: 1300, R6: 2000, R7: 2000, R8: 900 };
  for (const [k, p] of Object.entries(prices)) R[k] = await room(M.M3, H1, `10${k.slice(1)}`, p, C.day(D, 1), C.day(D, 30));
  await M.M3.patch(`/hotels/${H1.id}/rooms/${R.R5.id}/availability`, { action: 'block', from: C.day(D, 5), to: C.day(D, 8), reason: 'Maintenance' });
  const H2r = [await room(M.M4, H2, '201', 800, C.day(D, 5), C.day(D, 8)), await room(M.M4, H2, '202', 800, C.day(D, 5), C.day(D, 8))];
  const H4r = [await room(M.M6, H4, '301', 1400, C.day(D, 7), C.day(D, 9)), await room(M.M6, H4, '302', 1400, C.day(D, 7), C.day(D, 9))];
  row('H1', `${H1.id} Nile Garden Hotel, Cairo: 3 photos, 14:00/12:00, tiers 7/3/1 days`);
  row('H2', `${H2.id} Zamalek Quiet Inn, Cairo: rooms 201, 202 (800, free ${C.day(D, 5)} to ${C.day(D, 8)})`);
  row('H4', `${H4.id} ${luxorName} Karnak View Hotel (moderator M6): rooms ${H4r.map((r) => r.number).join(', ')} free ${C.day(D, 7)} to ${C.day(D, 9)}`);
  for (const k of Object.keys(prices)) row(k, `${R[k].id} room ${R[k].number}, ${prices[k]}/night`);

  // ---------------------------------------------------------------- Flight bookings (real Stripe payments)
  C.log('\nFlight bookings');
  const FB1 = await bookFlight(U.U1, F4, 'Economy', [adult('Omar Traveler', 'A1000001')]);
  row('FB1', `${FB1.id} U1 on F4, Confirmed (never cancel)`);
  const FB3 = await bookFlight(U.U2, F4, 'Economy', [adult('Sara Second', 'A2000001')]);
  row('FB3', `${FB3.id} U2 on F4, total ${FB3.total}, Confirmed`);
  const FB4 = await bookFlight(U.U6, F9, 'Economy', [adult('Hany Suspendable', 'A6000001')]);
  row('FB4', `${FB4.id} U6 on F9 (AL4), Confirmed`);
  const FB5 = await bookFlight(U.U2, F5, 'Economy', [adult('Sara Second', 'A2000002')]);
  row('FB5', `${FB5.id} U2 on F5, Confirmed`);
  const FB2 = await bookFlight(U.U1, F5, 'Economy', [adult('Omar Traveler', 'A1000002')]);
  await U.U1.post(`/flight-bookings/${FB2.id}/cancel`);
  row('FB2', `${FB2.id} U1, Cancelled with a Stripe refund`);
  const FB6 = await bookFlight(U.U1, F6, 'Economy', [adult('Omar Traveler', 'A1000003')]);

  // FB7: a hold with a PaymentIntent, then its hold time is moved into the past; the app's scheduler expires it
  const FB7 = await U.U2.post('/flight-bookings/hold', { outboundFlightId: F1.id, outboundCabinClass: 'Economy', passengers: [adult('Sara Second', 'A2000003')] });
  await U.U2.post(`/bookings/flight/${FB7.id}/accept-policies`);
  await U.U2.post('/payments', { bookingType: 'flight', bookingId: FB7.id });
  await db.collection('flight_bookings').updateOne({ _id: oid(FB7.id) }, { $set: { holdExpiresAt: new Date(Date.now() - 15 * 60000), createdAt: new Date(Date.now() - 25 * 60000) } });

  // Schedule change on F4 -> notification for U1 and U2 (NOT1)
  await M.M1.patch(`/flights/${F4.id}`, { departureLocal: C.at(D, 5, '09:30'), arrivalLocal: C.at(D, 5, '12:30') });

  // ---------------------------------------------------------------- Hotel reservations
  C.log('\nHotel reservations');
  const HB2 = await bookHotel(U.U1, H1.id, R.R1.id, C.day(D, 20), C.day(D, 22));
  row('HB2', `${HB2.id} U1 room 101 ${C.day(D, 20)} to ${C.day(D, 22)}, Confirmed (never cancel)`);
  const HB4 = await bookHotel(U.U2, H1.id, R.R8.id, C.day(D, 5), C.day(D, 6));
  row('HB4', `${HB4.id} U2 room 108 ${C.day(D, 5)} to ${C.day(D, 6)}, total ${HB4.total}, Confirmed`);
  const HB5 = await bookHotel(U.U2, H1.id, R.R4.id, C.day(D, 6), C.day(D, 7));
  row('HB5', `${HB5.id} U2 room 104 ${C.day(D, 6)} to ${C.day(D, 7)}, Confirmed`);
  const HB6 = await bookHotel(U.U1, H1.id, R.R2.id, C.day(D, 25), C.day(D, 26));
  await U.U1.post(`/hotel-bookings/${HB6.id}/cancel`);
  row('HB6', `${HB6.id} U1, Cancelled with a Stripe refund`);
  const HB3 = await U.U2.post('/hotel-bookings', { hotelId: H1.id, checkIn: C.day(D, 10), checkOut: C.day(D, 11), rooms: [{ roomId: R.R3.id, adults: 2 }] });
  await U.U2.post(`/bookings/hotel/${HB3.id}/accept-policies`);
  await U.U2.post('/payments', { bookingType: 'hotel', bookingId: HB3.id });
  await db.collection('hotel_reservations').updateOne({ _id: oid(HB3.id) }, { $set: { holdExpiresAt: new Date(Date.now() - 15 * 60000), createdAt: new Date(Date.now() - 25 * 60000) } });

  // HB1 + RV1: stays booked and paid normally on room 107, then moved into the past and completed
  const toPast = async (resId, checkIn, checkOut) => {
    const r = await db.collection('hotel_reservations').findOne({ _id: oid(resId) });
    const shift = new Date(`${checkIn}T00:00:00Z`).getTime() - r.checkIn.getTime();
    await db.collection('hotel_reservations').updateOne(
      { _id: r._id },
      { $set: { checkIn: new Date(`${checkIn}T00:00:00Z`), checkOut: new Date(`${checkOut}T00:00:00Z`), status: 'Completed', completedAt: new Date(`${checkOut}T10:00:00Z`), createdAt: new Date(new Date(`${checkIn}T00:00:00Z`).getTime() - 20 * 86400000) } },
    );
    const locks = await db.collection('room_night_locks').find({ reservation: r._id }).toArray();
    for (const l of locks) await db.collection('room_night_locks').updateOne({ _id: l._id }, { $set: { date: new Date(l.date.getTime() + shift) } });
  };
  const HB1 = await bookHotel(U.U1, H1.id, R.R7.id, C.day(D, 28), C.day(D, 29));
  await toPast(HB1.id, C.day(D, -6), C.day(D, -4));
  row('HB1', `${HB1.id} U1 room 107 ${C.day(D, -6)} to ${C.day(D, -4)}, Completed, no review`);

  const reviewers = ['U2', 'U3', 'U5', 'U6', 'U7', 'X1', 'X2', 'X3', 'X4', 'X5', 'X6'];
  const ratings = [5, 4, 5, 3, 4, 5, 2, 4, 5, 3, 4];
  const texts = ['Great view of the Nile and very friendly staff.', 'Clean rooms, breakfast could be better.', 'Perfect location for a short Cairo trip.', 'Fine for one night, a bit noisy.', 'Helpful front desk, would stay again.', 'Excellent service from check-in to check-out.', 'Room was smaller than in the photos.', 'Good value and quick airport shuttle.', 'Loved the pool and the calm rooms.', 'Average stay, nothing special.', 'Comfortable beds and good WiFi.'];
  const reviews = {};
  for (let i = 0; i < reviewers.length; i++) {
    const k = reviewers[i];
    const res = await bookHotel(U[k], H1.id, R.R7.id, C.day(D, 10 + i), C.day(D, 11 + i));
    await toPast(res.id, C.day(D, -60 + i * 4), C.day(D, -59 + i * 4));
    reviews[k] = await U[k].post(`/hotel-bookings/${res.id}/review`, { rating: ratings[i], text: texts[i] });
  }
  row('RV1', `${reviewers.length} reviews on H1 from Completed stays (incl. U5: ${reviews.U5.id})`);

  // ---------------------------------------------------------------- Past flight F6 + FB6
  const depPast = new Date(`${C.day(D, -7)}T08:00:00Z`); // 10:00 Cairo
  const arrPast = new Date(depPast.getTime() + 3 * 3600000);
  await db.collection('flights').updateOne({ _id: oid(F6.id) }, { $set: { departureTime: depPast, arrivalTime: arrPast, departureLocalDate: C.day(D, -7), status: 'Departed' } });
  await db.collection('flight_bookings').updateOne(
    { _id: oid(FB6.id) },
    { $set: { 'segments.0.departureTime': depPast, 'segments.0.arrivalTime': arrPast, travelDate: depPast, lastDepartureTime: depPast, status: 'Completed', completedAt: arrPast, createdAt: new Date(depPast.getTime() - 20 * 86400000) } },
  );
  row('F6', `${F6.id} PH601 CAI->DXB departed ${C.day(D, -7)}`);
  row('FB6', `${FB6.id} U1 on F6, Completed (past)`);

  // ---------------------------------------------------------------- Itineraries
  C.log('\nItineraries');
  const itin = async (c, title, countries, startDate, days, visibility = 'Private') => {
    let it = await c.post('/itineraries', { title, countries, startDate });
    for (const d of days) {
      it = await c.post(`/itineraries/${it.id}/days`, { cityId: d.city, notes: d.notes ?? '' });
      const day = it.days[it.days.length - 1];
      for (const a of d.activities ?? []) {
        it = await c.post(`/itineraries/${it.id}/days/${day.id}/activities`, a);
      }
      for (const b of d.budgets ?? []) it = await c.post(`/itineraries/${it.id}/days/${day.id}/budgets`, b);
    }
    if (visibility === 'Public') it = await c.patch(`/itineraries/${it.id}`, { visibility: 'Public' });
    return it;
  };
  const egypt = luxorCountry === 'EG' ? ['EG'] : ['EG', luxorCountry];

  const I1 = await itin(U.U1, 'Cairo and ' + luxorName + ' in four days', egypt, C.day(D, 5), [
    { city: 'cairo', notes: 'Land, check in and walk by the Nile.', activities: [{ name: 'Egyptian Museum', time: '15:00' }] },
    { city: 'cairo', notes: 'Pyramids day.', activities: [{ name: 'Giza Pyramids and Sphinx', time: '08:30' }] },
    { city: LUXOR_CITY, notes: 'Morning flight, then the east bank.', activities: [{ name: 'Karnak Temple', time: '16:00' }] },
    { city: LUXOR_CITY, notes: 'West bank.', activities: [{ name: 'Valley of the Kings', time: '07:00' }] },
  ]);
  row('I1', `${I1.id} U1 private, start ${C.day(D, 5)}, Cairo, Cairo, ${luxorName}, ${luxorName}`);

  let I2 = await itin(U.U1, `Nile journey: Cairo to ${luxorName}`, egypt, C.day(D, 30), [
    { city: 'cairo', notes: 'Old Cairo.', activities: [{ name: 'Khan el-Khalili', time: '18:00', cost: 300, currency: 'EGP' }], budgets: [{ category: 'food', amount: 600, currency: 'EGP', description: 'Dinner' }] },
    { city: 'cairo', notes: 'Pyramids.', activities: [{ name: 'Giza Pyramids and Sphinx', time: '08:00', cost: 700, currency: 'EGP' }], budgets: [{ category: 'accommodation', amount: 2000, currency: 'EGP' }] },
    { city: 'cairo', notes: 'Museum day.', activities: [{ name: 'Grand Egyptian Museum', time: '10:00', cost: 1200, currency: 'EGP' }], budgets: [{ category: 'in_city_transport', amount: 250, currency: 'EGP' }] },
    { city: LUXOR_CITY, notes: 'Arrive by train.', activities: [{ name: 'Luxor Temple at night', time: '20:00', cost: 500, currency: 'EGP' }], budgets: [{ category: 'food', amount: 400, currency: 'EGP' }] },
    { city: LUXOR_CITY, notes: 'Balloon and west bank.', activities: [{ name: 'Hot air balloon', time: '05:30', cost: 3000, currency: 'EGP' }] },
  ], 'Public');
  const a1 = I2.days[0].activities[0].id;
  const a2 = I2.days[1].activities[0].id;
  await U.U1.post(`/activities/${a1}/images`, C.form('images', ['photo-4.jpg']));
  I2 = await U.U1.post(`/activities/${a2}/images`, C.form('images', ['photo-5.jpg', 'photo-6.jpg']));
  I2 = await U.U1.post(`/itineraries/${I2.id}/transport-costs`, { mode: 'Train', fromCityId: 'cairo', toCityId: LUXOR_CITY, amount: 900, currency: 'EGP', dayId: I2.days[3].id });
  row('I2', `${I2.id} U1 public "${I2.title}", 5 days, images, budget and transport`);

  const sixty = Array.from({ length: 60 }, (_, i) => ({ city: 'cairo', notes: `Day ${i + 1}` }));
  const I3 = await itin(U.U1, 'Sixty days in Cairo', ['EG'], C.day(D, 40), sixty, 'Public');
  const I3c = await U.U2.post(`/itineraries/${I3.id}/clone`);
  row('I3 / I3c', `${I3.id} (60 days, public) cloned by U2 as ${I3c.id}`);

  const I4 = await itin(U.U1, 'Budget check trip', egypt, C.day(D, 15), [
    { city: 'cairo', budgets: [{ category: 'food', amount: 500, currency: 'EGP' }, { category: 'accommodation', amount: 2000, currency: 'EGP' }, { category: 'in_city_transport', amount: 300, currency: 'EGP' }], activities: [{ name: 'Nile felucca ride', cost: 700, currency: 'EGP' }] },
    { city: LUXOR_CITY },
  ]);
  await U.U1.post(`/itineraries/${I4.id}/transport-costs`, { mode: 'Train', fromCityId: 'cairo', toCityId: LUXOR_CITY, amount: 1000, currency: 'EGP', dayId: I4.days[1].id });
  const s4 = await U.U1.get(`/itineraries/${I4.id}/budget-summary?currency=EGP`);
  if (s4.total !== 4500) throw new Error(`I4 total should be 4,500 EGP but the app says ${s4.total}`);
  row('I4', `${I4.id} U1 private, total ${s4.total} EGP`);

  const I5 = await itin(U.U1, 'Mixed currency day', ['EG'], C.day(D, 18), [
    { city: 'cairo', budgets: [{ category: 'food', amount: 1000, currency: 'EGP' }], activities: [{ name: 'Private guide', cost: 50, currency: 'USD' }] },
  ]);
  const s5 = await U.U1.get(`/itineraries/${I5.id}/budget-summary?currency=EGP`);
  row('I5', `${I5.id} U1 private: 1000 EGP + 50 USD = ${s5.total} EGP at rates of ${s5.rateDate}`);
  row('FX1', `rates cached for ${s5.rateDate}`);
  row('FXF', 'set FXRATES_API_URL to an unreachable URL in backend/.env and restart the backend (key stays hidden)');

  const I6 = await itin(U.U5, 'Weekend in Cairo', ['EG'], C.day(D, 20), [{ city: 'cairo', notes: 'Citadel and old town.' }, { city: 'cairo', notes: 'Coptic Cairo.' }], 'Public');
  const I7 = await itin(U.U2, 'Cairo food tour', ['EG'], C.day(D, 22), [{ city: 'cairo', notes: 'Koshary and street food.' }, { city: 'cairo', notes: 'Desserts in Zamalek.' }], 'Public');
  row('I6 / I7', `${I6.id} (U5 public) / ${I7.id} (U2 public)`);

  // ---------------------------------------------------------------- Blog
  C.log('\nBlog');
  const post = (c, title, body, tags, status = 'Published') => c.post('/posts', { title, body, tags, status });
  const P1 = await post(U.U1, 'Packing list for Egypt (draft)', 'Still writing this one.', ['egypt', 'packing'], 'Draft');
  await U.U1.post(`/posts/${P1.id}/images`, C.form('images', ['photo-1.jpg']));
  const P2 = await post(U.U1, 'Five days along the Nile', 'From Cairo to Luxor by train, with felucca rides and temples on the way.', ['egypt', 'nile']);
  await U.U1.post(`/posts/${P2.id}/images`, C.form('images', ['valid.jpg', 'valid.png']));
  const C1 = await U.U2.post(`/posts/${P2.id}/comments`, { body: 'Great post, the train tip is gold.' });
  await U.U2.post(`/posts/${P2.id}/like`);
  const C2 = await U.X1.post(`/posts/${P2.id}/comments`, { body: 'Spam spam buy cheap tickets at example dot com' });
  await U.U5.post(`/posts/${P2.id}/comments`, { body: 'Saving this for my trip next month.' });
  const P3 = await post(U.U2, 'Street food in Cairo', 'Koshary, hawawshi and feteer: where to eat them.', ['cairo', 'food']);
  const C3 = await U.X2.post(`/posts/${P3.id}/comments`, { body: 'You forgot the best feteer place in Dokki!' });
  row('P1', `${P1.id} U1 draft, 2 tags, 1 image`);
  row('P2', `${P2.id} U1 published, tags egypt + nile, 2 images`);
  row('P3', `${P3.id} U2 published`);
  row('C1 / L1', `${C1.id} comment + like by U2 on P2`);

  // P4-P14: 11 "Luxor" posts by different authors, distinct scores (comments), P13 = P14 with different dates
  const authors = ['U1', 'U2', 'U5', 'U6', 'U7', 'X1', 'X2', 'X3', 'X4', 'X5', 'X6'];
  const scores = [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 3];
  const commenters = ['X6', 'X5', 'X4', 'X3', 'X2', 'X1', 'U7', 'U6', 'U5', 'U2', 'U1'];
  const P = {};
  for (let i = 0; i < 11; i++) {
    const key = `P${i + 4}`;
    P[key] = await post(U[authors[i]], `Luxor tip ${i + 1}: ${['temples at sunrise', 'west bank by bike', 'balloon over Luxor', 'Karnak sound and light', 'where to eat in Luxor', 'Luxor on a budget', 'felucca to Banana Island', 'Valley of the Kings tickets', 'Luxor museum', 'Luxor with kids', 'quiet Luxor hotels'][i]}`, `My Luxor notes, part ${i + 1}.`, ['luxor', 'egypt']);
    for (let s = 0; s < scores[i]; s++) await U[commenters[(i + s) % commenters.length]].post(`/posts/${P[key].id}/comments`, { body: `Useful, thanks (${s + 1})` });
  }
  const daysAgo = (n) => new Date(Date.now() - n * 86400000);
  await db.collection('posts').updateOne({ _id: oid(P.P13.id) }, { $set: { publishedAt: daysAgo(9), createdAt: daysAgo(9) } });
  await db.collection('posts').updateOne({ _id: oid(P.P14.id) }, { $set: { publishedAt: daysAgo(4), createdAt: daysAgo(4) } });
  row('P4-P14', `11 Luxor posts, scores ${scores.join(', ')}; P13 older than P14 (same score 3)`);
  const P15 = await post(U.U5, 'My first trip abroad', 'Notes from a short trip.', ['travel']);
  row('P15', `${P15.id} U5 published`);

  // ---------------------------------------------------------------- Reports (different reporters) + direct-moderation content
  C.log('\nModeration');
  const REP1 = await U.X2.post('/reports', { targetType: 'post', targetId: P.P5.id, reason: 'Copied from another website' });
  const REP2 = await U.X3.post('/reports', { targetType: 'comment', targetId: C2.id, reason: 'Spam link' });
  const REP3 = await U.X4.post('/reports', { targetType: 'review', targetId: reviews.X2.id, reason: 'Not a real stay' });
  const REP4 = await U.X5.post('/reports', { targetType: 'itinerary', targetId: I7.id, reason: 'Misleading information' });
  row('REP1-REP4', `${REP1.id}, ${REP2.id}, ${REP3.id}, ${REP4.id} (post P5, comment C2 on P2, review, itinerary I7)`);
  row('MOD1', `post P6 ${P.P6.id} and comment C3 ${C3.id} (not reported)`);

  // ---------------------------------------------------------------- Suspensions + audit
  await admin.patch(`/admin/accounts/${U.U3.id}/suspend`);
  row('U3', `${U.U3.email} suspended`);
  row('LOG1', '5 moderators created + 1 suspension in the audit log');
  row('U4', `${U.U4.email} active (lock is applied by eval:reapply right before the slot)`);

  // ---------------------------------------------------------------- expired holds must be swept by the app (scheduler runs every 30 s)
  C.log('\nWaiting for the app to expire the two backdated holds (FB7, HB3)...');
  await C.waitFor('FB7 to become Expired', async () => (await U.U2.get(`/flight-bookings/${FB7.id}`)).status === 'Expired', { timeoutMs: 120000, everyMs: 5000 });
  await C.waitFor('HB3 to become Expired', async () => (await U.U2.get(`/hotel-bookings/${HB3.id}`)).status === 'Expired', { timeoutMs: 120000, everyMs: 5000 });
  row('FB7', `${FB7.id} U2 on F1, Expired, seats released, PaymentIntent cancelled`);
  row('HB3', `${HB3.id} U2 room 103, Expired, nights released`);

  // ---------------------------------------------------------------- checks
  const unread = await U.U1.get('/notifications/unread-count');
  row('NOT1', `U1 has ${unread.unread} unread notifications (confirmation, cancellation/refund, schedule change)`);
  const f3 = await anon.get(`/flights/${F3.id}`);
  if (f3.cabins[0].seatsRemaining !== 1) throw new Error('F3 must have exactly 1 Economy seat');
  row('STR', 'all Confirmed bookings paid with Stripe test PaymentIntents; FB2 and HB6 refunds in the Stripe dashboard');
  row('IMG', `files in backend/scripts/eval/files: valid.jpg, valid.png, doc.pdf, big.jpg (${(fs.statSync(path.join(C.FILES, 'big.jpg')).size / 1048576).toFixed(1)} MB), photo-1..6.jpg, airline-logo.png`);

  Object.assign(ids, {
    airlines: { AL1: AL1.id, AL2: AL2.id, AL4: AL4.id }, hotels: { H1: H1.id, H2: H2.id, H4: H4.id },
    flights: { F1: F1.id, F2: F2.id, F3: F3.id, F4: F4.id, F5: F5.id, F6: F6.id, F7: F7.id, F8: F8.id, F9: F9.id, F10: F10.id, F11: F11.id },
    rooms: Object.fromEntries(Object.entries(R).map(([k, v]) => [k, v.id])),
    flightBookings: { FB1: FB1.id, FB2: FB2.id, FB3: FB3.id, FB4: FB4.id, FB5: FB5.id, FB6: FB6.id, FB7: FB7.id },
    hotelBookings: { HB1: HB1.id, HB2: HB2.id, HB3: HB3.id, HB4: HB4.id, HB5: HB5.id, HB6: HB6.id },
    itineraries: { I1: I1.id, I2: I2.id, I3: I3.id, I3c: I3c.id, I4: I4.id, I5: I5.id, I6: I6.id, I7: I7.id },
    posts: { P1: P1.id, P2: P2.id, P3: P3.id, ...Object.fromEntries(Object.entries(P).map(([k, v]) => [k, v.id])), P15: P15.id },
    comments: { C1: C1.id, C2: C2.id, C3: C3.id }, notes,
  });
  await db.collection('eval_seed').insertOne({ D, createdAt: new Date(), ids });
  fs.writeFileSync(path.join(OUT, 'eval-ids.json'), JSON.stringify(ids, null, 2));
  fs.writeFileSync(path.join(OUT, 'eval-handout.md'), handout());
  C.log(`\nDone. Handout: ${path.join(OUT, 'eval-handout.md')}`);
  if (notes.length) C.log('\nNotes:\n- ' + notes.join('\n- '));
  await mongoose.disconnect();
})().catch(async (e) => {
  console.error('\nSEED FAILED:', e.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});

function handout() {
  const acc = Object.entries(ids.accounts).map(([k, a]) => `| ${k} | ${a.role} | ${a.email} | ${a.password} |`).join('\n');
  const rows = Object.entries(ids.rows).map(([k, v]) => `| ${k} | ${String(v).replace(/\|/g, '/')} | [ ] |`).join('\n');
  return `# Evaluation data (D = ${D})\n\nSeeded ${new Date().toISOString()}.\n\n## Accounts\n\n| Seed ID | Role | Email | Password |\n|---|---|---|---|\n${acc}\n\nU3 is suspended. U4 gets locked by \`npm run eval:reapply\` right before the slot. M1-M6 already changed their temporary password.\n\n## Seed List\n\n| Seed ID | What was created | Ready? |\n|---|---|---|\n${rows}\n${notes.length ? `\n## Notes\n\n- ${notes.join('\n- ')}\n` : ''}`;
}
