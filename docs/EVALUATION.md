# Final evaluation runbook (Team 1000)

Source: `SP1_Final_Evaluation_Student_Pack.xlsx` (Preparation Guide + Seed List). D = evaluation date.

## The day before

1. Pull `main`, then in `backend/`: `npm ci && npm run build`; in `frontend/`: `npm ci && npm run build`.
2. Save the build output for REN-S05: `npm run build > ../docs/rendering/next-build-output.txt` (from `frontend/`).
3. `backend/.env` must have the Atlas URI, Stripe **test** keys, the FXRatesAPI key, `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
   Platform currency is **EGP** (`PLATFORM_CURRENCY` in `backend/src/common/enums.ts`).
4. Start everything (three terminals):
   - `stripe listen --events payment_intent.succeeded,payment_intent.payment_failed,payment_intent.processing,payment_intent.canceled,refund.created,refund.updated,refund.failed,charge.refund.updated --forward-to localhost:3001/api/payments/webhook` (new Stripe CLI versions require `--events`; `start-eval.bat` runs this for you) (copy its `whsec_...` into `STRIPE_WEBHOOK_SECRET` if it changed)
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

7. Optional: `npm run eval:check-bonus` runs 35 API checks of the bonus features against this data and undoes
   every change it makes (tested locally: 35/35).

8. Optional: with the frontend running (`npm run build && npm start` in `frontend/`), run
   `npx playwright test -c playwright.real.config.ts` in `frontend/`. These are 7 browser checks against the real
   backend and this data (tested locally: 7/7).

> Tested end to end on a local MongoDB on 2026-12-11: seed, reset and reapply all pass, and the backend suites
> pass 203/203 and 292/292. Without `stripe listen` each payment waits 20 s, so the seed takes about 8 minutes;
> with `stripe listen` running it is much faster.

9. Optional: `npx playwright test -c playwright.real.config.ts e2e-real/payment.spec.ts` in `frontend/` pays for a
   flight with Stripe's test card in the real UI and cancels it for a refund (needs `stripe listen`). It adds a
   booking for X1, so run `eval:reset` afterwards.

> **If a payment stays on "Confirming your booking":** Stripe test mode sometimes delivers the webhook a few
> minutes late (seen once: 3 minutes). Press **Check again**; the booking confirms when the webhook arrives. To
> push it, run `stripe events list --limit 3` and `stripe events resend <evt_id>`. If `stripe listen` shows
> `[400]` for every webhook, `STRIPE_WEBHOOK_SECRET` in `backend\.env` does not match the secret `stripe listen`
> prints: copy it in (`stripe listen --print-secret`) and restart the backend.

> **Windows shortcuts:** `start-eval.bat` (repo root) starts Stripe forwarding, the backend and the frontend,
> optionally resets the evaluation data, and opens the app, Swagger, Stripe and the handout.
> `reapply-before-slot.bat` runs `eval:reapply` right before the slot.
> `open-eval-tabs.bat` opens one browser window per account (Chrome, Chrome Incognito, Chrome Guest, Brave, Brave Private)
> at the login page, plus Swagger, Stripe and the handout; `start-eval.bat` runs it at the end.

> **Luxor:** the Seed List uses Luxor (CAI -> LXR, a Luxor hotel, Luxor itinerary days), but the official
> reference datasets have no Luxor city and no LXR airport. If they are missing, the seed adds exactly two
> records, city `luxor` (EG) and airport `LXR` (Africa/Cairo), both marked `source: "seed-list"`, and prints a
> note. Nothing else is invented. Say this to the evaluator if Luxor comes up. To use another official city
> instead, run with `--luxor-city <id> --luxor-airport <IATA>`.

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

- **Bonus claimed (code only, no outside services):**
  - Itinerary PDF export: "PDF" button on an itinerary, print layout.
  - HTL-26 review replies: hotel moderator > Reviews tab > Reply. The reply shows on the hotel's public reviews page.
  - BLG-13 itinerary on a post: when writing a post, "Attach an itinerary" (my public ones). The post shows a trip card.
  - BON-02 favourites: "Save" on a hotel page or someone else's public itinerary, then the Favourites page in the menu.
  - BON-01 admin analytics: admin > Analytics tab, bookings / seats / room nights / revenue / refunds per airline and hotel over a period.
  - ITN-27 bookings on itinerary days: "+ Booking" on a day links a Confirmed flight or stay. Hotels count as accommodation,
    flights as intercity transport in the budget. Cancelled bookings stop counting.
  - Not claimed: email features, booking changes / seat selection, deployment.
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
