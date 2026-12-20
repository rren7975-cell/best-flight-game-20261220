# SKYWEAVE — weave a ribbon of light, close the loop, keep the stars

[![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/rren7975-cell/best-flight-game-20261220/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/rren7975-cell/best-flight-game-20261220/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

A chase-view flight game over a dawn archipelago. Your plane trails a
**glowing ribbon of light** — steer so the ribbon crosses itself, and
everything inside the closed loop (stars, rogue drones) is captured.
The bigger the loop and the more it swallows, the more it pays.

![Loop capture](screenshots/02-loop-capture.jpg)

## How to play

Open `game/index.html` in any modern desktop browser (or serve the
`game/` folder). No downloads, no network, no account — it runs from
`file://`. A run lasts **90 seconds**.

- **Steer:** WASD / arrow keys, or drag with mouse / finger. The plane
  banks into turns; wingtip lights blink red/green.
- **Weave loops:** your ribbon lives 4.6–8.5 s (plane-dependent) and
  fades pink → violet → cyan as it ages. Cross your own ribbon to close
  a loop: area pays up to 200 pts, each star inside pays 25 (+10 bonus
  per star beyond three), a rogue drone inside pays 60. Capturing 3+
  stars in one loop adds +2 s to the clock. Empty loops still pay area
  points but break your rhythm — weave *around* the star clusters.
- **Combo:** every closed loop raises the multiplier +0.25×, up to ×3.
  A storm strike resets it.
- **Target rings:** thread the cyan rings (150 pts) and gold BONUS ×2
  rings (300 pts) through their dashed centre; a near miss pays 40.
- **Storm cells:** dark thunderheads with live lightning. Touching one
  costs 1 hull (3–4 total), shatters your ribbon and resets combo.
- **Boost / slow-mo:** hold **SHIFT** to boost (+50% speed, longer
  ribbon); hold **SPACE** to bend time to ×0.36 while your hands stay
  real-time — the meter refills from every loop you close.
- **Hangar:** lifetime score unlocks 3 planes — **Dawn Kite** (balanced),
  **Violet Swift** (4,000; twitchy, short ribbon), **Golden Albatross**
  (12,000; slow turns, 8.5 s ribbon, 4 hull). Pick with 1/2/3 or click.
- **Missions & medals:** 8 missions (Loop Weaver, Grand Circle, Drone
  Wrangler, Sky Legend…) tracked across runs and awarded on the flight
  log. Best score, lifetime, medals, plane and mute persist in
  `localStorage`.
- **HUD:** altitude, speed and heading readouts plus a live attitude
  indicator that rolls with your bank; score/combo/loops/stars centre;
  time, hull hearts and slow-mo meter right.
- **Keys:** `P`/`Esc` pause (auto-pauses when the tab hides), `M` mute,
  `Enter` fly / fly again. Difficulty ramps at 30 s and 60 s: faster
  scroll, more storm cells, denser star clusters.
- **Sound:** fully synthesized WebAudio — engine hum that follows speed
  and slow-mo, a rising arpeggio on every loop (longer for more stars),
  ring chimes, storm strikes. Zero audio files.

![Title and hangar](screenshots/01-title.jpg)
![Slow-mo ring thread](screenshots/03-slowmo-ring.jpg)
![Flight log](screenshots/04-flight-log.jpg)

## What's inside

- **Honest loop geometry:** the ribbon is stored in world coordinates;
  segment-intersection + shoelace area + point-in-polygon capture live
  in `game/src/logic.js` as pure functions, covered by 26 Node tests
  (`node tests/logic.test.mjs` — crossing, area, capture, scoring,
  difficulty ramp).
- **Procedural archipelago:** dawn gradient sky, banded rising sun,
  sparkle lanes on the sea, smooth-shaded islands with beaches, palm
  dots, village lights and runway strips scrolling beneath you, drifting
  clouds and birds.
- **Hand-drawn chase-view aircraft:** swept gradient wing, canopy glint,
  propeller blur disc, tailplane and fin, blinking nav lights, bank
  roll with wing foreshortening.
- **Zero dependencies:** vanilla canvas + WebAudio, static files only.
  `main.ts` (Node 22) stages `game/` + `screenshots/` and builds the
  judge dossier via the vendored `vendor/makefun-game.ts`.

## License

MIT — see `LICENSE`.
