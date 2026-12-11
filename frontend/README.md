# Frontend (Milestone 2)

## Hotel search smoke check (HTL-11, HTL-12, HTL-15)

Use a local test database seeded from the backend with `npm run seed` and
`npm run seed:demo`. Start both servers and open `/hotels` in the frontend.

1. Search Cairo for one room and one guest. Choose tomorrow as check-in and
   two nights later as check-out. With fresh demo data, Demo Nile Hotel should appear.
2. Set the maximum nightly price to 59 USD and leave the field. The demo hotel
   should disappear. Raise the maximum to 60 USD and verify that it reappears.
3. Open the hotel and verify that the dates carry over and that the available
   60 USD room shows a 120 USD total for two nights.

Next.js 16 (App Router) + TypeScript + Tailwind CSS v4 + Framer Motion + anime.js + Lucide icons.
Calm blue theme, **light mode only**. Quiet neutral surfaces, one blue accent used rarely.

## Run

```bash
cd frontend
npm install
npm run dev          # http://localhost:3000
```

The backend must run on http://localhost:3001 (see the root README).
The browser calls `/api/...` on port 3000 and Next.js forwards it to the backend
(`next.config.ts` rewrites), so the httpOnly login cookies just work.
To point at another backend, copy `.env.example` to `.env.local` and change `BACKEND_URL`.

## Rules for every page (team + AI)

1. Use the shared pieces below. Do not add new UI or animation libraries.
2. Colours only from the theme: `canvas` (page), `surface` (cards), `raised` (hover/active), `ink` / `ink-2` / `muted`
   (primary / secondary / meta text), `line` (hairline borders), `brand-600` (the one accent: primary button, links,
   selection), `success`, `warning`, `danger`. No gradients, glows, coloured shadows or coloured backgrounds.
3. Icons: `lucide-react` at `size={16}` or `{18}` with `strokeWidth={1.5}`, coloured `text-muted` or `text-ink-2`,
   shown **raw**: no background colour, tile or circle behind an icon. No emoji.
4. Type: Inter, weights 400 and 500 only (`font-medium`), sentence case, no uppercase labels. Prices, times, codes
   and counts use `font-mono tabular-nums`. No exclamation marks; short labels and titles have no trailing period.
5. Shape: inputs and buttons `rounded-[10px]`, cards `rounded-2xl`, tags `rounded-md`. Spacing on the 4px grid.
6. Motion: one easing curve. Use the presets in `src/lib/motion.ts` (`quick`, `spring`, `softSpring`, `fadeUp`,
   `stagger`) and `<Stagger>`, `<FadeIn>`, `<Reveal>`. Press = tiny scale (0.98), hover = colour change only.
   No looping, bouncing, floating or hover lifts. Animate only opacity, transform and colour.
7. Call the backend only through `api` from `src/lib/api.ts` (or the `useApi` hook).
8. Pages that need login are wrapped in `<RequireAuth>`.
9. Each page is a client component (`"use client"` at the top); read route params with `useParams()`.

## Folder map

```
src/
  app/                    one folder per route (page.tsx)
  components/ui/          Button, Card, Field/Input/Textarea/Select/Checkbox, Badge, Modal, ConfirmModal,
                          Spinner, Skeleton, EmptyState, ErrorState, Alert, PageHeader, Pagination, Tabs, Toast
  components/motion/      Stagger, FadeIn, Reveal (fade in on scroll)
  components/home/        TripPreview (hero boarding pass, anime.js route + hold timer)
  components/layout/      Navbar, Logo, Footer, Container, RequireAuth, AuthCard, CurrencySwitcher
  lib/api.ts              api.get/post/patch/put/del, ApiError, errorMessage
  lib/use-api.ts          useApi(path, query) -> { data, loading, error, reload, setData }
  lib/auth.tsx            useAuth() -> { user, loading, login, logout, refreshUser }
  lib/currency.tsx        useCurrency() -> { currency, setCurrency }
  lib/format.ts           formatDate, formatDateTime, timeAgo, formatMoney
  lib/types.ts            User, Role, Paginated<T>
```

## Page template

```tsx
"use client";

import { Container } from "@/components/layout/Container";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { Stagger } from "@/components/motion";
import { Card, EmptyState, ErrorState, PageHeader, Spinner } from "@/components/ui";
import { useApi } from "@/lib/use-api";

export default function ExamplePage() {
  const { data, loading, error, reload } = useApi<{ items: { id: string; title: string }[] }>("/example");

  return (
    <RequireAuth>
      <Container className="py-12">
        <PageHeader title="Example" subtitle="Short description" />
        {loading ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.items.length ? (
          <EmptyState title="Nothing here yet" />
        ) : (
          <Stagger className="grid gap-4">
            {data.items.map((x) => <Card key={x.id} className="p-6">{x.title}</Card>)}
          </Stagger>
        )}
      </Container>
    </RequireAuth>
  );
}
```
