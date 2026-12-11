# Frontend browser tests (Playwright)

UI tests for every page and role, run in real Chrome against the production build (`next start`).

- `/api` calls are answered by `fake-api.ts` with the backend's real response shapes and error format
  (`{ message, errors: [{ field, messages }] }`). Every request the UI sends is recorded, and the tests
  assert the exact path, query and body. The backend rejects unknown fields (`forbidNonWhitelisted`),
  so these checks catch contract drift.
- Backend rules themselves (validation, roles, ownership, payments, holds) are tested against a real
  MongoDB by `backend/test/e2e` and `backend/test/qa`.

| File | What it covers |
|---|---|
| `guards.spec.ts` | Guests sent to login with `next`, wrong roles sent home, navbar and footer per role |
| `itinerary.spec.ts` | Days, reorder, activities (+ photos, suggestions), budgets, transport, trip edit, visibility, errors |
| `blog.spec.ts` | Write, drafts, tags, edit and delete, likes, comments (edit, delete, load more), reports |
| `admin.spec.ts` | Overview, accounts, moderators, airlines and hotels, bookings, reports moderation |
| `moderator.spec.ts` | Flights, cabins, flight edits, cancellation, airline policies; hotel rooms, availability, policies |
| `sweep.spec.ts` | Every page at 375px and 1280px with worst-case data: no sideways scroll, no console errors, no serious axe issues |

```bash
npm run build && npx next start -p 3100   # in one terminal
npx playwright test                         # in another (uses installed Google Chrome)
```
