# Antigravity handoff — SpendSense

Read this before writing any feature code. Match existing patterns; do not invent a parallel architecture.

Also read `AGENTS.md` / `CLAUDE.md`: this project uses **Next.js 16** — APIs and conventions may differ from older training data. Prefer `node_modules/next/dist/docs/` over assumptions.

---

## 1. Product identity

| Item | Value |
|------|--------|
| Brand | **SpendSense** |
| Purpose | Personal **expense-only** tracker (not income accounting) |
| Audience | Single user in India; batch log end of day / week |
| Currency UX | **INR / en-IN** by default (`formatINR`, `formatINRPrecise`, `formatCompactINR`) |
| Timezone | **Asia/Kolkata (IST)** for all calendar dates |
| Deploy | Vercel (bom1/Mumbai) + Supabase Postgres; local Postgres via Docker on port **5433** |

**Not** a household/shared-finance product unless explicitly requested later.

---

## 2. Non-negotiables

1. **Scope discipline** — Only implement what the user asked. No drive-by refactors, no unsolicited README/docs, no “while I’m here” features.
2. **Expenses stay expenses** — Dues/loans are a **separate** domain (`MoneyFlow`). Do not mix lent/borrowed money into `Expense` unless the user explicitly wants that.
3. **User isolation** — Every query must filter by `userId` from `getCurrentUserId()`. Never trust client-sent user ids.
4. **IST calendar dates** — For Prisma `@db.Date` fields, use `parseDateOnly` / `toDateColumnBound` / `formatDateIST` / `toDateInputValue` from `src/lib/domain/dates.ts`. Never bind IST midnight as a raw UTC Date (it shifts the day).
5. **Secrets** — Never commit `.env`, API keys, or real passwords. Use `.env.example` as the template.
6. **Migrations** — Schema changes go through Prisma migrations under `prisma/migrations/`. Update `schema.prisma` + SQL migration + `prisma generate`.
7. **Next.js docs** — Before using unfamiliar App Router APIs, check this repo’s Next version docs.

---

## 3. Stack (current)

| Layer | Choice |
|-------|--------|
| Framework | Next.js **16** (App Router), React **19**, TypeScript |
| Styling | Tailwind **4** + CSS variables in `src/app/globals.css` |
| DB | PostgreSQL + Prisma **6** |
| Auth | Auth.js / NextAuth **v5** (`src/auth.ts`, `src/auth.config.ts`, `src/middleware.ts`) |
| Validation | Zod (`src/lib/validators/*`) |
| Charts | Recharts |
| Icons | `lucide-react` |
| AI | Google Gemini (`src/lib/ai/gemini.ts`) — optional; degrade gracefully if unset |
| Money math | Prisma `Decimal(12,2)` → serialize with `Number(...)` / `toNumber()` at boundaries |

Scripts (see `package.json`): `db:up`, `db:migrate`, `db:migrate:dev`, `db:seed`, `db:studio`, `dev`, `build`.

---

## 4. Architecture (copy this pattern)

Every feature follows the same vertical slice:

```text
prisma/schema.prisma          → model + enum + indexes + @@map snake_case
prisma/migrations/...         → SQL migration
src/lib/validators/<feature>.ts   → Zod schemas + exported input types
src/lib/domain/<feature>.ts       → business logic; uses getCurrentUserId(); serializes Dec for JSON
src/app/api/<feature>/route.ts    → GET/POST
src/app/api/<feature>/[id]/route.ts → PATCH/DELETE
src/app/<feature>/page.tsx        → Server Component: load data, pass props
src/components/<feature>/*-client.tsx → "use client" UI + fetch mutations
src/components/layout/app-shell.tsx   → add sidebar nav link if user-facing
```

### Layer rules

| Layer | Does | Does not |
|-------|------|----------|
| **Page (RSC)** | `force-dynamic` when auth/DB; await domain list; pass serializable props | Call `fetch` to own API for initial load |
| **Domain** | Prisma CRUD, ownership checks, serialize Dec | Know about React / JSX |
| **Validators** | Shape + messages for API bodies/queries | Touch the database |
| **API routes** | `safeParse`, call domain, map errors to status codes | Duplicate business rules |
| **Client components** | Local state, `fetch` mutations, optimistic-ish list updates | Import Prisma |

### Auth helpers

- Prefer `getCurrentUserId()` from `src/lib/auth/current-user.ts` (JWT, React `cache`, no DB).
- Use `getCurrentUser()` only when you need name/email/currency from DB.
- Middleware protects all non-public routes; unauthenticated `/api/*` → `401` JSON.

### Params in App Router

Dynamic route handlers use:

```ts
type Params = { params: Promise<{ id: string }> };
const { id } = await params;
```

---

## 5. What is already built

Use these as reference implementations — prefer cloning their shape over inventing new ones.

| Area | Routes / files | Notes |
|------|----------------|-------|
| Auth | `/login`, `/register`, `src/app/actions/auth.ts` | Email + password; seed user `me@local.dev` |
| Profile | `/profile` | Name, currency (INR/USD/EUR), change password; email read-only |
| Quick Add | `/add` | Manual + **AI Add** (default/left); Gemini suggest → review → save |
| Expenses | `/expenses`, `/api/expenses` | List, filters, edit, delete |
| Dashboard | `/` | Time windows, charts, highlights, on-demand AI summary |
| Categories | `/categories` | Tree; activate/deactivate |
| Budgets | `/budgets` | Per parent category monthly budget |
| **Dues** | `/dues`, `/api/dues` | Separate sidebar section; person balances + history |
| Shell | `app-shell.tsx` | LHS nav + Quick Add CTA; mobile drawer; Dues after slim divider |
| Defaults | seed + `defaults` domain | Categories, payment modes |

### Dues domain

- Separate from expense tracker nav (slim sidebar divider before Dues).
- One balance per **person + side** (`LENT` / `BORROWED`); same name allowed on both sides.
- `MoneyFlow` holds totals; `MoneyFlowEntry` (`ADD` \| `RETURN`) is the history.
- Adding the same person again **increases** their balance (new ADD line).
- History is collapsed until the user clicks **History**.
- APIs: `POST /api/dues` (create/add), `POST /api/dues/:id/entries`, `POST /api/dues/:id/settle`, `DELETE /api/dues/:id`

### Key shared utilities

- Dates: `src/lib/domain/dates.ts` — `APP_TIMEZONE`, `parseDateOnly`, `toDateColumnBound`, `formatDateIST`, `toDateInputValue`
- Money display: `src/lib/utils.ts` — `formatINR*`, `cn`, `toNumber`
- UI primitives: `src/components/ui/fields.tsx`, `panel.tsx`
- Prisma singleton: `src/lib/db/prisma.ts`

---

## 6. Explicitly deferred (do not build unless asked)

- CSV import
- OAuth / social login
- PWA / offline
- Expo / React Native mobile app
- OCR / receipt scan
- SMS parsing
- Keyword auto-categorize rules
- Recurring expense detection
- Multi-user / household sharing
- Forgot-password email flow
- Profile email change
- Phase C mobile bottom tabs
- Mixing dues into expense totals on the dashboard (unless requested)

---

## 7. Coding standards (match existing style)

### TypeScript / React

- Use `@/` imports only.
- Prefer `async` server functions and thin API wrappers.
- Client components: `"use client"` at top; keep server pages thin.
- Avoid `useMemo` / `useCallback` unless already used nearby or clearly needed for correctness.
- Functional `setState` when updates depend on previous list state (avoid stale closures after `fetch`).
- Do not add comments that narrate obvious code. Comment only non-obvious constraints (e.g. IST date binding).

### Naming

- Files: `kebab-case` for routes/components folders; domain files named by feature (`dues.ts`, `budgets.ts`).
- Client UI: `*-client.tsx` (e.g. `dues-client.tsx`).
- Prisma: `camelCase` fields + `@map("snake_case")`; tables `@@map("plural_snake")`.
- Money amounts in API JSON: plain `number`. Dates in API/UI: **`yyyy-MM-dd` strings**.

### API responses

Success: return the serialized entity / list (no `{ data: ... }` wrapper unless already used).

Errors:

```ts
return NextResponse.json(
  { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
  { status: 400 },
);
```

- `400` validation / domain rule
- `401` unauthorized (middleware often handles)
- `404` not found / wrong owner
- `500` unexpected (`error instanceof Error ? error.message : "..."`)

### Validation

Zod schemas live in `src/lib/validators/`. Export `CreateXInput` / `UpdateXInput` via `z.infer`. Use `z.coerce.number()` for amounts from JSON. Date fields: regex `/^\d{4}-\d{2}-\d{2}$/`.

### Prisma / DB

- Always scope: `where: { id, userId }`.
- `Decimal` → `Number(row.amount)` in serializers.
- Indexes on `[userId, …]` for list filters.
- After schema change: migration + `npx prisma generate`.
- Local: `DATABASE_URL` and `DIRECT_URL` both point at `localhost:5433`.
- Production Supabase pooler: `DATABASE_URL` needs `pgbouncer=true&connection_limit=1`; `DIRECT_URL` session `:5432` for migrate.

### Auth.js

- Session user id comes from JWT callbacks — keep that pattern when extending profile fields.
- Public paths only: `/login`, `/register`, `/api/auth/*`.

---

## 8. UI / design system

Brand palette (teal, soft sage background) — defined in `src/app/globals.css`:

- `--accent` / `--accent-strong` / `--accent-soft`
- `--panel` / `--panel-border` / `--muted` / `--danger` / `--shadow`
- Fonts: **Fraunces** (display), **Manrope** (body), **IBM Plex Sans** (money via `.money`)

### Patterns

- Page title: display font + short muted subtitle.
- Content in `Panel` + `PanelTitle`.
- Forms: `FieldLabel`, `TextField`, `FieldSelect`, `FieldTextarea`, `Button` variants (`primary` \| `secondary` \| `danger` \| `ghost`).
- Rounded surfaces: `rounded-2xl` / `rounded-3xl`; soft white/65 cards with `ring-1 ring-[var(--panel-border)]`.
- Sidebar: add to `navLinks` in `app-shell.tsx` with a Lucide icon; keep Quick Add as the primary CTA.
- Money: wrap amounts with `className="money"` and formatters from `utils`.

### Design do / don’t (product UI)

- Stay consistent with existing SpendSense look (teal accent, soft panels). Do **not** introduce purple-on-white themes, cream+terracotta “AI default” looks, or dense newspaper layouts.
- Prefer one clear job per section; avoid card spam in heroes (this app is mostly utility panels — cards are OK for interactive list rows).
- Mobile: shell already has drawer + Add shortcut — new pages should work inside `max-w-6xl` main.

---

## 9. Recipe: adding a new feature

Mirror **Budgets** or **Dues**:

1. Agree name + data model with user if ambiguous.
2. Update `prisma/schema.prisma` (relation on `User`, indexes, maps).
3. Add migration SQL under `prisma/migrations/<timestamp>_<name>/migration.sql`.
4. Run `npx prisma migrate deploy` (or `db:migrate:dev`) + `prisma generate`.
5. Add Zod validators.
6. Add domain module with `list` / `create` / `update` / `delete` + serializer returning plain JSON-safe objects (ISO timestamps OK; dates as `yyyy-MM-dd`).
7. Add REST routes under `/api/...`.
8. Add `page.tsx` (server) + `*-client.tsx` (client).
9. Wire sidebar in `app-shell.tsx`.
10. Typecheck: `npx tsc --noEmit`.

Do **not** put business logic only in the client or only in the route handler.

---

## 10. AI features (when touching Gemini)

- Entry: `src/lib/ai/gemini.ts` + routes under `src/app/api/ai/`.
- Env: `GEMINI_API_KEY`, `GEMINI_MODEL` (see `.env.example`).
- Unclear expense prompts: LLM may return `{ ok: false }`; low confidence / missing amount must not auto-save as a fake expense — show friendly warning UI (see Quick Add).
- Keep prompts India/INR-aware; dates as `yyyy-MM-dd`.

---

## 11. Environment cheat sheet

Local Docker (default):

```text
DATABASE_URL=postgresql://expense:expense@localhost:5433/expense_tracker?schema=public
DIRECT_URL=<same>
AUTH_SECRET=<openssl rand -base64 32>
AUTH_URL=http://localhost:3000
```

Optional: `GEMINI_API_KEY`, `SEED_USER_PASSWORD`.

Never commit real secrets. Document new env vars in `.env.example` only.

---

## 12. Testing mindset (practical)

No heavy test suite is required by default. Before finishing a feature:

1. `npx tsc --noEmit` clean
2. Manually smoke: create / update / settle-or-toggle / delete while logged in
3. Confirm another user’s data cannot be reached by id guessing (ownership check)
4. Confirm date fields stay on the intended IST calendar day

---

## 13. Communication with the user

- Be direct and concise; lead with the outcome.
- Prefer implementing over long speculation when the ask is clear.
- Ask before commits / PRs / deploys unless the user already requested them.
- Do not mention internal tool folders or these instruction files unless useful.

---

## 14. Quick file map

```text
src/app/                 pages + api
src/components/          UI by feature + layout + ui primitives
src/lib/domain/          business logic
src/lib/validators/      zod
src/lib/auth/            current user helpers
src/lib/db/prisma.ts     prisma client
src/lib/ai/              gemini
src/auth.ts              Auth.js full config
src/middleware.ts        route protection
prisma/schema.prisma     source of truth for DB
```

When unsure, open the closest existing feature (especially **dues** or **budgets**) and copy its structure end-to-end.
