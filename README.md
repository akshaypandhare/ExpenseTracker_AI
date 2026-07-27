# SpendSense — Personal Expense Tracker

Expense-only tracker for batch logging (end of day / end of week) with category insights.

## Stack

| Piece | Choice |
|-------|--------|
| App | Next.js (TypeScript) + Tailwind |
| DB access | Prisma |
| Database | PostgreSQL in Docker only |
| Charts | Recharts |

The **app is not containerized**. Only Postgres runs in Docker. Next.js runs on your machine with `npm run dev`.

## Folder structure

```text
├── docker-compose.yml          # Postgres only
├── prisma/
│   ├── schema.prisma           # Data model
│   ├── seed.ts                 # Categories + payment modes
│   └── migrations/
├── src/
│   ├── app/                    # Pages + REST API routes
│   │   ├── api/                # Mobile-ready JSON API
│   │   ├── add/                # Quick add (batch entry)
│   │   ├── expenses/           # List + filters + edit/delete
│   │   └── page.tsx            # Dashboard
│   ├── components/             # UI (layout, forms, charts)
│   └── lib/
│       ├── auth/               # Seeded single-user helper
│       ├── db/                 # Prisma client
│       ├── domain/             # Business logic (expenses, insights…)
│       └── validators/         # Zod schemas
```

## Prerequisites

- Node.js 20+
- Docker Desktop (for Postgres)

## Quick start

```bash
# 1) Install dependencies
npm install

# 2) Start Postgres container
npm run db:up

# 3) Apply database migrations
npm run db:migrate

# 4) Seed categories + default user
npm run db:seed

# 5) Run the app
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

> If Docker isn’t running, start Docker Desktop first, then `npm run db:up`.

## Useful commands

| Command | What it does |
|---------|----------------|
| `npm run db:up` | Start Postgres container |
| `npm run db:down` | Stop Postgres container |
| `npm run db:seed` | Re-seed categories (safe if already seeded) |
| `npm run db:studio` | Open Prisma Studio (DB browser) |
| `npm run dev` | Start Next.js on port 3000 |

## Default login (v5)

Email + password auth (Auth.js). Google/OAuth can be added later.

After seeding:

- email: `me@local.dev`
- password: value of `SEED_USER_PASSWORD` (default `changeme123`)

Or create a new account at `/register`.

Required env:

```bash
AUTH_SECRET=your_long_random_secret
SEED_USER_PASSWORD=changeme123
```

## Categories (seeded + editable)

Seeded defaults:

- **Food** → Home Food, Gym / Diet Food, Eating Out
- **Travel** → Office Travel, Personal Travel, Family Travel
- **Shopping** → Personal Shopping, Family Shopping
- **Medicine** → Personal, Family
- **Recharge**, **Bills & Utilities**, **Subscriptions**, **Entertainment**, **Misc**

Manage them in the app at **Categories** (`/categories`) — add / rename / activate / deactivate without editing seed files.

## Quick Add: Manual + AI

- **Manual add** — classic form (no merchant field)
- **AI add** — one free-text prompt (e.g. `bought 4 eggs at 45 rs`); Gemini fills amount/category/etc.; you review and save

## Dashboard (v4)

- Time window presets + custom range (default: this month)
- Overview metrics with previous-period comparison
- Category parents with expandable children
- Payment mix, day-of-week pattern, budget pace
- On-demand Gemini narrative summary for the selected window

Requires Gemini env vars in `.env`:

```bash
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-2.5-flash
```

## API (for later mobile)

- `GET/POST /api/expenses`
- `PATCH/DELETE /api/expenses/:id`
- `GET/POST /api/categories`
- `PATCH /api/categories/:id`
- `GET/POST /api/budgets`
- `PATCH/DELETE /api/budgets/:id`
- `GET /api/payment-modes`
- `GET /api/insights/dashboard`
- `GET /api/merchant-suggestions?merchant=`
- `GET /api/quick-add/context`
- `POST /api/ai/suggest-expense`
- `POST /api/ai/summary`

## Env

Copy `.env.example` to `.env` if needed. Default local DB URL:

```text
postgresql://expense:expense@localhost:5433/expense_tracker?schema=public
```

> Note: host port is **5433** so it does not clash with any local Postgres already on 5432.

Never commit real `GEMINI_API_KEY` values.