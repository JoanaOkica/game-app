# Economy design

One currency ("coins"), one faucet, one sink. The numbers below are the
explicit earn/spend design — if you change any of them, re-check the whole
table so the loop stays balanced.

## Faucets (coins in)

| Source | Amount | Cap |
| --- | --- | --- |
| Starting balance | 150, once | — |
| Meadow Dash | 2 / obstacle cleared, max 40 / run | 12 runs/hour (rate limit) |
| Turmac Roll | 1 / snowflake collected, max 35 / run | 12 runs/hour (rate limit) |

Both minigames share the same `reward` rate-limit category, so a player
alternating between them doesn't get a bigger faucet than sticking to one —
the cap is per-account, not per-game. A casual player clears ~8-12
obstacles or collects ~10-15 snowflakes per run → **~15-25 coins per run**
either way, by design. The theoretical daily maximum (perfect play, hitting
the rate limit all day) is 12 × 24 × 40 = 11,520, but the anomaly monitor
flags anything above **600/day** for manual review — more than triple what
an enthusiastic honest player earns in a heavy day (~8 runs ≈ 160 coins).

## Sinks (coins out)

| Item | Price | Effect |
| --- | --- | --- |
| Crunchy Kibble | 10 | +20 hunger |
| Berry Basket | 18 | +30 hunger, +5 happiness |
| Honey Cake | 25 | +40 hunger, +10 happiness |
| Bouncy Ball | 15 | +20 happiness |
| Squeaky Star | 22 | +30 happiness |
| Cozy Blanket | 30 | +5 hunger, +35 happiness |

## Decay (the pressure that makes sinks matter)

- Hunger: −4/hour → full (100) to starving (0) in ~25 h
- Happiness: −3/hour → ~33 h full-to-zero
- Free "play together" action: +10 happiness on a 15-minute cooldown

## The loop, per day

Keeping a pet comfortable costs roughly 96 hunger points/day ≈ **2-3 food
items ≈ 40-60 coins/day**. Two or three minigame runs (~45-75 coins) cover
it with a small surplus for toys. Result: playing the minigame a couple of
times a day sustains the pet — a mild positive pressure to play, without
runaway inflation because earnings are capped and food is consumed.

## Invariants enforced in code

- All coin changes go through `adjust_coins_with_ledger` (append-only
  ledger + balance in one transaction; balance can never go negative).
- Rewards are computed server-side from raw events
  (`src/lib/game/minigames/`), never accepted from the client. Adding a
  minigame means writing one validator and registering it
  (`src/lib/game/minigames/registry.ts`) — no other reward-path code
  changes, by design.
- One reward per minigame run, ever (run id doubles as idempotency key).
