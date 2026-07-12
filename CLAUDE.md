# CLAUDE.md

Open source personal + business (PF/PJ) finance manager. Self-hosted, web, pt-BR UI. Full product spec in `SPEC.md` — read it before implementing any feature.

## Stack

Next.js 15+ (App Router) · TypeScript strict · PostgreSQL 16 · Prisma · Auth.js v5 · Tailwind v4 + shadcn/ui · Recharts · Zod · Vitest · Playwright · Docker.

## Commands

- `npm run dev` — dev server (Postgres via `docker compose up -d db`)
- `npm run build` — production build (must pass before any commit)
- `npm run lint` / `npm run typecheck` — must pass before any commit
- `npm test` — unit tests (Vitest)
- `npm run test:e2e` — Playwright
- `npx prisma migrate dev --name <name>` — create migration
- `npm run db:seed` — default categories + demo data

## Architecture

```
src/
  app/            # routes (App Router). (auth)/ = login/register, (app)/ = authenticated
  components/     # shared UI (shadcn/ui in components/ui)
  lib/
    domain/       # PURE business logic: installments, invoices, recurrence,
                  # balances, consolidation. No I/O. Fully unit-tested.
    actions/      # server actions: auth check -> zod validation -> domain -> prisma
    db.ts         # prisma client singleton
    auth.ts       # Auth.js config
    money.ts      # cents <-> "R$ 1.234,56" formatting
  i18n/pt-BR.ts   # ALL user-facing strings live here, never hardcoded in JSX
prisma/           # schema.prisma, migrations, seed.ts
tests/            # unit mirrors lib/domain; e2e/ for Playwright
```

Mutations use **server actions** (not API routes). Business logic goes in `lib/domain` as pure functions; server actions stay thin.

## Domain rules — non-negotiable

1. **Money is integer cents** (`amountCents: Int`). Never float, never Decimal in app code. Format only at the UI edge via `lib/money.ts`.
2. **Multi-tenancy**: every query MUST be scoped to a workspace the authenticated user owns/belongs to. Every server action starts with `requireWorkspaceAccess(workspaceId)`. A missing scope check is a critical security bug.
3. **Balances are derived** from transactions (initialBalance + sum). Never stored as source of truth.
4. **Transfers are two linked transactions** sharing `transferGroupId` (one out, one in — possibly across workspaces). Create/edit/delete always affects both atomically (prisma `$transaction`).
5. **Installments**: N linked transactions sharing `installmentGroupId`, dated month by month. Total that doesn't divide evenly: remainder cents go to the first installment.
6. **Credit cards**: expenses on a card attach to the `Invoice` for the cycle based on the card's `closingDay` (after closing day → next invoice). Paying an invoice = transfer from a bank account to the card account.
7. **Consolidated PF+PJ reports** must neutralize inter-workspace transfers (never count them as income/expense).
8. **Dates**: store timestamps UTC; interpret calendar logic (months, closing days) in the workspace's timezone (default `America/Sao_Paulo`). Budget month key is `YYYY-MM`.
9. **Soft-delete via `archived`** for accounts/categories that have transactions. Hard delete only when there are no references.

## Conventions

- pt-BR for all UI strings (in `i18n/pt-BR.ts`); English for code, comments, commits.
- Conventional commits (`feat:`, `fix:`, `chore:`…). Small, focused commits.
- Zod schema for every action input; schemas shared with client-side forms (react-hook-form + zodResolver).
- Every `lib/domain` function gets unit tests in the same PR — especially date/money edge cases (Feb 29–31 closing days, uneven installment splits, month boundaries).
- No new dependencies without checking they're actively maintained; prefer stdlib/existing deps.
- Accessibility: forms labeled, keyboard navigable, WCAG AA contrast in both themes.

## Definition of done (every feature)

lint + typecheck + build + tests pass · domain logic unit-tested · multi-tenant scoping verified · UI works in dark mode and on mobile viewport · strings in i18n file · SPEC.md updated if behavior diverged.
