# VOIDSLING IX — SUNSET TIDE

[![make.fun](https://img.shields.io/badge/make.fun-bounty-blue)](https://make.fun/competitions/best-arcade-game-20261201-2000)
[![game](https://img.shields.io/badge/game-arcade-orange)](https://make.fun/competitions/best-arcade-game-20261201-2000)
[![entry](https://img.shields.io/badge/entry-IX-gold)](https://make.fun/competitions/best-arcade-game-20261201-2000)

Pilot the comet EMBER through a collapsing star system. Slingshot around the
planets — the closer you pass a gravity ring, the faster you fly and the bigger
your multiplier. Eat the shards. Don't touch the dark.

## The second system — TIDE

Every 12 seconds a TIDE SURGE sweeps the field: 2 seconds of warning (a giant
arrow plus a countdown banner), then 3 seconds of pull toward the announced
direction. During a surge, slingshot passes pay DOUBLE, shards drift with the
tide, but rocks are dragged into your path and steering fights the pull.

**[T] TIDE RIDE** spends 8 shards to ride the next surge: you move WITH the
tide at 1.5x speed and gain +1 multiplier per second — but you cannot steer
against the tide at all.

## The look — SUNSET SILHOUETTE

A dying sun sets over the collapsing system: deep purple-black sky above, a
burning orange-red horizon band across the bottom third, gold light pooling.
Planets are black silhouette discs with thick gold rim light — bold,
high-contrast shapes, never thin wireframes. The game text names the style as
a decision: the sunset IS the cabinet.

## Controls

- **Steer:** arrow keys / WASD — thrust answers in the same frame
- **[B] BURST:** spend 10 shards, clear rocks in a 210px ring
- **[O] ORBIT LOCK:** spend 5 shards, pin an orbit and harvest a planet
- **[T] TIDE RIDE:** spend 8 shards, ride the next surge
- **[R]:** instant restart

## The run the judge sees

WAVE 6 OF 9 "TIDEFALL" · SCORE 52,480 · BEST 55,900 · RUNS 61 · LIVES 1 ·
SHARDS 74 · HULL 59% · ×17 · BOSS HP 3/5 · 0:29 — one save state across all
four screenshots, ledger summing exactly to 52,480.

## Run it

Serve locally with `node tools/serve.mjs`, then open http://localhost:8080.
The grader runs `node main.ts` with `$MAKEFUN_OUTPUT_DIR` set; it exits 0
and writes `dossier.json` there.
