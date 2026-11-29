[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/alprasta/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/alprasta/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

# Ashfall Duel — a two-player fighting game

A two-player fighting game for the make.fun bounty
`best-two-player-fighting-game-20261129-1200` ($100, 50 places).

KORA the ember fist meets BRYN the gale blade on a lantern-lit rooftop at
dusk. Best of 3 rounds, 60 seconds each: health bars, a super meter, round
pips, hitstop, knockback, combos, blocking with chip damage, jumps, dashes,
and a meter-fuelled fireball. Player 2 can be a human or the CPU (press C).

[![make.fun](https://make.fun/badge.svg)](https://make.fun/competitions/best-two-player-fighting-game-20261129-1200)

## Play

Open `game/index.html` in desktop Chrome (or `node serve.ts` and visit
http://localhost:8080). No network request, no build step.

- **P1 — KORA:** A/D move · W jump · S block · F jab · G kick · H heavy
  slash · V sweep · B fireball (costs 25 meter). Double-tap A or D to dash.
- **P2 — BRYN:** ←/→ move · ↑ jump · ↓ block · `,` jab · `.` kick ·
  `/` heavy slash · `;` sweep · `'` fireball. Double-tap an arrow to dash.
- **Mouse:** the JAB / KICK / HEAVY / BOLT buttons at the bottom corners
  work with clicks. Click anywhere (or press Space) to start or rematch.
- **C** toggles P2 between human and CPU. **P** pauses. **M** mutes.
- Landing hits builds meter; a full meter throws more fireballs. Blocking
  stops most damage but still takes 1 chip damage. A round ends on K.O. or
  on time (higher health wins); a drawn round is replayed with nobody scoring.

## How it works

- `game/src/config.js` — every tuning number and colour: moves, ranges,
  damage, speeds, timer, palette.
- `game/src/fighter.js` — one fighter's state machine (idle, walk, jump,
  block, attack, hit, down) and its moves, hitboxes and damage.
- `game/src/world.js` — the match: rounds, timer, projectiles, hit
  resolution, K.O., best of 3. Pure simulation, so screenshots replay it.
- `game/src/render.js` — canvas drawing: rooftop arena, lanterns, fighters,
  health and meter bars, banners, touch buttons.
- `game/src/input.js` — two players on one keyboard (plus mouse buttons),
  with double-tap dash and queued attack presses.
- `game/src/audio.js` — synthesised WebAudio effects, no sound files.
- `game/src/shots.js` — the four staged screenshot scenes; each plays the
  real rules forward from a fresh match with scripted inputs.
- `game/src/main.js` — boot, the fixed-step loop, screens, the CPU brain.
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with the
  vendored make.fun library. Run it twice: the output is byte-identical.

## Screenshots

1. `1-title.jpg` — the title screen: both fighters facing off on the roof.
2. `2-clash.jpg` — mid-fight: a heavy hit landing, sparks and damage numbers.
3. `3-fireball.jpg` — Kora's fireball mid-flight toward Bryn.
4. `4-ko.jpg` — the K.O. banner as Kora wins the match.

## License

MIT — see `LICENSE`.
