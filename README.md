# 🌸 Petal Meadow — a cozy virtual pet game

A small multiplayer virtual pet website in the warm spirit of Neopets and
Marapets, built by one person as a love letter to the pet sites of the
early web. Players adopt a pet from five starter species, keep it fed and
happy, earn coins in a minigame, and spend them in the shop.

![Landing page](docs/screenshots/landing.png)

## What's in the game (v1)

| | |
| --- | --- |
| 🏡 **Adopt** | Pick one of five species (Bluebird, Lion Cub, Dragonling, Spotted Pup, Swirl Cat) and name your pet |
| 🍓 **Care loop** | Hunger and happiness decay over real time (server-computed from timestamps); feed and play to keep your pet thriving |
| 🎮 **Meadow Dash** | A jump-over-obstacles minigame (touch + keyboard). The client reports raw gameplay events; the **server** validates them and computes the coin reward |
| 🛍️ **Shop & inventory** | One shared currency, food and toy items, server-validated purchases with idempotency keys |
| 💛 **Donations** | The landing page shows an honest, manually-maintained counter of money raised for an animal welfare organization in Portugal, linking to *their* donation channel — no payments are processed in this app |

<table>
  <tr>
    <td><img src="docs/screenshots/adopt.png" alt="Adoption screen with the five species"/></td>
    <td><img src="docs/screenshots/pet-home.png" alt="Pet home with stats and inventory"/></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/shop.png" alt="The shop"/></td>
    <td><img src="docs/screenshots/minigame.png" alt="Meadow Dash minigame"/></td>
  </tr>
</table>

<p align="center"><img src="docs/screenshots/pet-home-mobile.png" alt="Mobile layout" width="260"/></p>

## Tech stack

- **Next.js 15** (App Router) + React 19 + TypeScript + Tailwind CSS 4
- **Supabase** — Postgres (with Row Level Security on every table),
  email/password auth with mandatory email confirmation, storage bucket for
  sprite art
- **TanStack Query** for server state, **Framer Motion** for
  microinteractions, **Phaser 3** for the minigame, **Zod** for request
  validation
- Deploys to **Vercel** + managed Supabase; everything configured via
  environment variables

> **Why plain SQL migrations instead of Prisma?** RLS policies, triggers,
> and `security definer` functions are first-class citizens of this design,
> and Prisma can't express them — they'd live in raw-SQL escape hatches
> anyway. Keeping schema + policies together in `supabase/migrations/*.sql`
> means every table ships with its security policy in the same review.

## Running locally

```bash
pnpm install

# 1. Create a Supabase project (free tier is fine): https://supabase.com
# 2. Apply the migrations in supabase/migrations/ in order, either with the
#    Supabase CLI (supabase db push) or by pasting them into the SQL editor.
# 3. In Supabase Auth settings, keep "Confirm email" enabled.
# 4. Configure environment variables:
cp .env.example .env.local   # then fill in your project's values

pnpm dev                     # http://localhost:3000
```

Other commands:

```bash
pnpm test          # unit tests (economy, decay, reward validation, schemas)
pnpm test:e2e      # Playwright smoke tests (public pages, auth gate, CSRF) —
                   #   needs no Supabase credentials; run `pnpm build` first
pnpm lint          # eslint
pnpm build         # production build
node scripts/burst-test.mjs  # rate-limit sanity check against a dev server
```

CI (GitHub Actions) runs lint, unit tests, build, the E2E smoke suite and a
dependency audit on every push and pull request — no repository secrets
required.

## Security posture (open-source friendly)

This repo is designed to be public without leaking anything:

- **No secrets in the repo.** All keys come from environment variables;
  `.env.example` contains placeholders only. The Supabase **service role key
  is server-only** (`server-only` import makes client-side use a build
  error), never logged, never sent to the browser.
- **Server-authoritative game logic.** The client only sends intents; every
  mutation route validates a strict Zod schema (unknown fields rejected),
  checks ownership of the pet/item being acted on, and runs under rate
  limits. Minigame rewards are computed server-side from raw events with
  per-game plausibility validation (`src/lib/game/minigames/`).
- **RLS on every table** as defense in depth behind the API routes. Clients
  can read only their own rows; game-state writes are only possible through
  service-role code paths.
- **Append-only currency ledger** (`transactions`) with idempotency keys —
  balances and ledger move atomically in one Postgres function, and
  double-submits are no-ops.
- **Auth hardening:** email confirmation required before play, per-IP+account
  login rate limiting, no user-enumeration in error messages.
- **Monitoring:** auth failures, rate-limit hits, rejected minigame runs and
  anomalous earning rates are logged to a `security_events` table that no
  client role can read.
- **Dependency hygiene:** `pnpm-lock.yaml` is committed; run `pnpm audit`
  periodically and before releases.

In production, set `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN` so
rate limits are shared across serverless instances — the in-memory fallback
is for local development only.

## Project structure

```
src/
  app/                  # pages + API route handlers (thin; logic lives in lib)
  components/           # UI components (design system in globals.css)
  lib/
    game/               # game rules: economy, decay, species, minigame validators
    api/                # route guard (auth→rate limit→schema) + typed client
    security/           # rate limiting, security event logging
    supabase/           # server / browser / admin(service-role) clients
    validation/         # zod schemas for every request body
  minigame/             # Phaser code, isolated from React
supabase/migrations/    # schema + RLS policies + functions (apply in order)
docs/ECONOMY.md         # explicit earn/spend design
public/assets/species/  # sprite naming convention + placeholder art
```

## Economy

The earn/spend ratio is designed explicitly in
[docs/ECONOMY.md](docs/ECONOMY.md): a minigame run earns ~15–25 coins,
keeping a pet fed costs ~40–60 coins/day, and reward endpoints are
rate-limited so honest play sustains the pet with a small surplus.

## Art

Sprites are AI-generated externally and dropped in as static files —
see `public/assets/species/README.md` for the naming convention
(`{species}_{state}.png`). The app falls back to built-in placeholder art
until final images exist, so it always runs cleanly. Production art can
also live in the Supabase Storage `sprites` bucket to allow swapping art
without a redeploy.

## Later (intentional backlog, not built yet)

- Daily login streak with escalating rewards
- Shareable pet card/image (the genre's classic growth loop)
- Referral flow (reward both sides)
- Basic analytics (Vercel Analytics or PostHog)
- Minimal admin/moderation tooling (view/adjust/freeze an account without
  touching the database directly — includes recording donation log entries)
- Trading, guilds/chat, multiple pets, cosmetics, leaderboards, sound

The schema already anticipates these (e.g. the one-pet-per-user constraint
is a single `unique` to drop; the ledger supports new transaction reasons).

---

Made with 🧡 by one person and a lot of nostalgia.
