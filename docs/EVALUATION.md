# Final evaluation runbook (Team 1000)

Source: `SP1_Final_Evaluation_Student_Pack.xlsx` (Preparation Guide + Seed List). D = evaluation date.

## The day before

1. Pull `main`, then in `backend/`: `npm ci && npm run build`; in `frontend/`: `npm ci && npm run build`.
2. Save the build output for REN-S05: `npm run build > ../docs/rendering/next-build-output.txt` (from `frontend/`).
3. `backend/.env` must have the Atlas URI, Stripe **test** keys, the FXRatesAPI key, `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
   Platform currency is **EGP** (`PLATFORM_CURRENCY` in `backend/src/common/enums.ts`).
4. Start everything (three terminals):
   - `stripe listen --forward-to localhost:3001/api/payments/webhook` (copy its `whsec_...` into `STRIPE_WEBHOOK_SECRET` if it changed)
   - backend: `npm run start:prod`
   - frontend: `npm run start`
5. Seed (from `backend/`):
   ```bash
   npm run seed                                   # official reference data + admin (safe to re-run)
   npm run eval:reset -- --date 2026-12-12 --yes  # wipes everything except reference data + admin, then seeds every Seed List row
   ```
   It takes a few minutes: every Confirmed booking is paid with a real Stripe test PaymentIntent, and the
   two expired holds wait for the app's own scheduler. The script stops with a clear message if anything fails.
6. Open `backend/scripts/eval/out/eval-handout.md`: every account with its password and every seeded row
   with its id. Print it or keep it open; tick the "Ready?" column.

> **Luxor:** the Seed List uses Luxor (CAI -> LXR, a Luxor hotel, Luxor itinerary days), but the official
> reference datasets have no Luxor city and no LXR airport. The seed refuses to invent them. Once the TA
> says which official city to use instead, run with `--luxor-city <id> --luxor-airport <IATA>`
> (for example `--luxor-city dubai --luxor-airport DXB`).

## Right before the slot (holds, locks and sessions expire)

1. Log in as **U2** in the browser you will hand over for ACC-S06, then:
   ```bash
   npm run eval:reapply        # U4 locked (15 min), U2 session inactive > 30 min, HOLD-F5 (10 min)
   ```
   Run `npm run eval:reapply -- --only hold` again right before FLT-S08 if more than 10 minutes passed.
2. Open: the app, Swagger (`http://localhost:3001/api/docs`), the Stripe test dashboard (Payments + Refunds),
   MongoDB Compass / Atlas Data Explorer, the code, and one logged-in browser session per role
   (traveler U1, admin A1, airline moderator M1, hotel moderator M3).

## What to tell the evaluator at the start

- **Bonus claimed:** itinerary PDF export ("PDF" button on an itinerary, print layout).
  Not claimed: email, booking changes / seat selection, review replies, attaching bookings or itineraries, favourites, admin analytics, deployment.
- **EMPTY search:** CAI -> JFK on any date.
- **F7 time zones:** the handout lists F7's local times and their UTC values.
- **FXF (FX failure):** set `FXRATES_API_URL=http://127.0.0.1:9` in `backend/.env` and restart the backend; the
  budget falls back to the last cached rates (or shows an error if none exist). Put the real URL back after.

## After the evaluation

`npm run eval:reset -- --date <D> --yes` restores every "Yes - restore" row (it re-seeds from scratch).

## Rendering choices (REN)

| Page | Rendering | Why |
|---|---|---|
| Published post, author page, public itinerary | Static with ISR (`revalidate = 60`), hydrated client parts | Public, same for everyone, changes rarely |
| Flight and hotel search, bookings, admin and moderator dashboards, private itinerary | Dynamic (`force-dynamic` / dynamic route) | Live availability or private per-user data |
| Blog editor, itinerary editor, forms | Client components | Interactive state, uploads, validation |
