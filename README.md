# Veyl Reach — A Starfall Survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/shincanx/veyl-reach-space-exploration/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/shincanx/veyl-reach-space-exploration/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![make.fun bounty](https://img.shields.io/badge/make.fun-bounty-7ef0c1)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An original space exploration game, built for the [make.fun bounty "Make the best space exploration game"](https://make.fun/bounty/best-space-exploration-game-20261204-1200) ($175 prize pool).

Pilot the survey ship **SS Kestrel** through the Veyl Reach star system. Chart all **10 sites** — 7 planets and 3 anomalies — before the 12-minute mission clock runs out.

## The mission

- **Survey sites for Helium-3.** Fly inside a site's dashed ring and press **E** (or the SCAN button) to survey it. Each survey pays He-3 and is written into the discovery log.
- **Fuel burns on thrust.** Dock at **Waystation Halcyon** for a free refuel and hull repair — but docking takes time, and the clock keeps ticking.
- **Solar flares** burn your hull in open space. When the warning sounds, shelter in a planet's shadow (or stay docked).
- **The asteroid belt** between Kessho and Nimbara dents your hull on impact. Steer clear, or go slow.
- **Win** by charting 10/10 sites. **Lose** on hull breach, clock expiry, or being stranded without fuel.

## Sites

| Site | Kind | He-3 |
|---|---|---|
| Cindral | Rocky planet | 14 |
| Mirell | Ocean planet | 18 |
| Tarsis | Desert planet | 12 |
| Veyl Prime | Ringed planet | 22 |
| Kessho | Ice planet | 16 |
| Nimbara | Gas giant | 26 |
| Ostran | Volcanic planet | 20 |
| The Hollow Signal | Anomaly | 30 |
| Derelict Ark | Anomaly | 34 |
| Crystal Field | Anomaly | 28 |

## Controls

| Key / Input | Action |
|---|---|
| W / ↑ | Thrust |
| A / D | Steer |
| S / ↓ | Brake |
| Shift | Boost |
| Click empty space | Set course (autopilot) |
| Click a planet / site | Target it and fly there |
| E / Space / SCAN button | Survey inside the scan ring |
| P | Pause |
| M | Toggle sound |
| R | Restart mission / fly again |

## Play it

Static files only — no build step, no network requests, no external assets.
All art is drawn on canvas at runtime; all sound is synthesized with WebAudio.

```sh
# Serve locally (Node 22):
node --experimental-strip-types serve.ts
# then open http://localhost:8931/
```

Or open `game/index.html` directly from disk via any static file server.

## Dossier

`main.ts` (Node 22) inspects the game source and writes the entry dossier:

```sh
node --experimental-strip-types main.ts
# -> out/dossier.json
```

## Screenshots

Real renders of the game's own code, taken deterministically with `?shot=` + seed:

| File | Frame |
|---|---|
| `screenshots/cover.jpg` | Kestrel cruising toward ringed Veyl Prime, He-3 banked, log filling |
| `screenshots/scan.jpg` | Mid-scan survey beam on Mirell inside the scan ring |
| `screenshots/start.jpg` | Title screen over the Reach |
| `screenshots/end.jpg` | Survey Complete — all 10 sites charted |

## License

MIT — see [LICENSE](LICENSE).
