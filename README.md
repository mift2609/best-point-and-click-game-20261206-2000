# Mina and the Clockwork Tide

[![make.fun](https://make.fun/badge/best-point-and-click-game-20261206-2000.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![Rank](https://make.fun/badge/best-point-and-click-game-20261206-2000/mift2609/best-point-and-click-game-20261206-2000/rank.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![Reward](https://make.fun/badge/best-point-and-click-game-20261206-2000/mift2609/best-point-and-click-game-20261206-2000/reward.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)

A complete, original point-and-click adventure that plays offline in a desktop
browser from its own static files. No build step, no libraries, no network
requests — every scene is painted with canvas paths at draw time and every sound
is synthesized with WebAudio.

**The story.** The great lamp of Gullrock Light has gone out, the mail ship is
coming through the reef at midnight, and Captain Biscuit the cat has stolen the
only brass key. You are Mina, the keeper's granddaughter, in a yellow raincoat
with a storm lantern and ten minutes of courage.

**How to play.** Click a hotspot and Mina walks to it. The verb bar below
(Walk / Look / Talk / Take / Use) sets what she does there; click an inventory
object, then a hotspot, to use one on the other. Right-click looks. Tab cycles
hotspots, Enter interacts, 1–5 choose verbs, arrow keys / WASD walk, H asks for
a hint, M mutes. The puzzle chain — trade a silver fish for the key, gather
oil, matches and the crank from the workshop, then fill, light and turn the
great lamp — has no dead ends and no fail timer.

Three painted rooms (the cliff, the keeper's workshop, the lamp room),
typewriter dialogue, a walking heroine with depth scaling, a supervising cat,
an objective ribbon, hints, and a keeper's-log ending with stars.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `game/index.html`.

## Handing in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `MAKEFUN_OUTPUT_DIR` (or `/output`) and writes `dossier.json` with the
vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real renders of the game's own code, staged with
`?shot=start|play|end` (see `shots.json`).

## Layout

- `game/index.html` — the page; `game/src/main.js` — story, painting, interface
- `game/src/audio.js` — synthesized waves, gulls, clicks, a cat, a bell
- `main.ts` / `serve.ts` — hand-in program and local server
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged
- `screenshots/` — 1-start, 2-play, 3-end

MIT licensed. An original story, cast and coastline; any resemblance to a
real cat is entirely the cat's fault.
