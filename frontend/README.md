# Frontend (Milestone 2)

Next.js 16 (App Router) + TypeScript + Tailwind CSS v4 + Framer Motion + Lucide icons.
Calm blue theme, **light mode only**.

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
2. Colours only from the theme: `brand-*`, `ink`, `muted`, `canvas`, `surface`, `line`, `success`, `warning`, `danger`.
3. Icons: `lucide-react`, shown **raw**: no background colour, tile or circle behind an icon.
4. Animations: Framer Motion with the springs in `src/lib/motion.ts` (`spring`, `softSpring`, `fadeUp`, `stagger`).
5. Call the backend only through `api` from `src/lib/api.ts` (or the `useApi` hook).
6. Pages that need login are wrapped in `<RequireAuth>`.
7. Each page is a client component (`"use client"` at the top); read route params with `useParams()`.

## Folder map

```
src/
  app/                    one folder per route (page.tsx)
  components/ui/          Button, Card, Field/Input/Textarea/Select/Checkbox, Badge, Modal, ConfirmModal,
                          Spinner, Skeleton, EmptyState, ErrorState, Alert, PageHeader, Pagination, Tabs, Toast
  components/motion/      Stagger, FadeIn
  components/layout/      Navbar, Footer, Container, RequireAuth, AuthCard, CurrencySwitcher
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
