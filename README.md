# lantern-ledger

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Rahmanhaq/lantern-ledger/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Rahmanhaq/lantern-ledger/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

**LANTERN LEDGER** — fish the night tide, sell at dawn. You keep the lantern
lit on a quiet dock from dusk to dawn: charge a cast, read the bobber's
plunge, then fight each fish on a tension line you must *read rather than
mash* — hold to reel in the calm, ease off through the surge, or the line
snaps. Every catch is written into the logbook with its weight and price,
sold at the dawn market, and spent on gear that changes the next cast.

- **24 species** in five rarities, each drawn like itself (golden koi, glass
  eel, widowmaker pike, the Ledger Leviathan), each with its own spot, feeding
  phase and lure family — plus a 24-species collection logbook with best weights.
- **6 spots** (Reed Beds, Jetty Posts, Lily Shallows, Deep Channel, Sunken
  Barge, Moonpool Mouth), **4 phases of night** (dusk → deep night → dawn)
  and **weather** (calm / breeze / rain) that move the fish.
- **4 rods** (cast reach, tension grace, reel speed) and **12 lures** in four
  families (glow, grub, spoon, fly) bought at the dawn market from the night's
  earnings; a nightly coin target stamps the ledger PAID or SHORT.
- **3 nightly contracts** pinned up by the market (land a named species, a
  heavy fish, a rare-or-better…) pay their bonus the moment they clear, and
  every third night is a **festival night**: paper lanterns on the water,
  rare fish feeding bold, and the market pays **double** for every catch.
- Synthesized WebAudio (plop, bite alarm, reel clicks, coins), no assets, no
  network: static files that play offline in a desktop browser.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Play with mouse, touch or keyboard: **hold** Space / mouse to charge the cast,
release to throw; press when the bobber plunges and "!" flashes to set the
hook; **hold** to reel, **release** through the surge. Keys 1–6 choose a
spot, Q/E cycle lures, L opens the logbook, B the dawn market, M mutes.

## How it is built

- `game/src/fish-species.js` — the 24 species, catch weighting by spot / phase / lure / distance / weather, weighing and pricing.
- `game/src/spots-and-weather.js` — 6 spots, night phases and clock, weather.
- `game/src/gear-and-shop.js` — 4 rods, 12 lures, nightly targets.
- `game/src/draw-fish.js` — parametric fish painter (shape, colours, pattern per species).
- `game/src/nightly-contracts.js` — 3 market contracts a night, bonus paid on completion.
- `game/src/festival-night.js` — every third night: lanterns on the water, prices ×2, rare fish bold.
- `game/src/night-audio.js` — synthesized sound, no audio files.
- `game/src/main.js` — cast / bite / tension-fight state machine, night-water scene, HUD, logbook, dawn market, staged screenshot states (`?shot=hero|title|logshop|catch`) and a headless self-test (`?test=1`).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.
- `screenshots/` — four real renders at 1280×720: a legendary surge fight with the ledger panel, the title, logbook + dawn market, and a landed Leviathan catch card.
