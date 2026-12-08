# Nutmeg Arena — Cengkeh FC vs Pala FC

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/marioklau632-png/nutmeg-arena/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/marioklau632-png/nutmeg-arena/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A 5-a-side night soccer game for the make.fun competition **"Make the best
soccer game"** (`best-soccer-game-20261207-1600`). An original game: its own
teams, art, sounds and names — no commercial game is copied.

## The game

A fast indoor derby under floodlights. **Cengkeh FC** (red) vs **Pala FC**
(nutmeg gold), 5 players a side, 2-minute matches, boards keep the ball in
play so the action never stops.

- **Night stadium**: floodlight glow, animated crowd in the stands, ad boards,
  mow-striped pitch with full line markings, goals with nets.
- **Feel**: player shadows, ball spin and motion trail, grass kicked up by
  sprints, goal confetti, crowd roar and a goal flash.
- **Sound**: fully synthesised WebAudio — kicks, whistles, crowd cheer and a
  goal horn. No audio files. `M` mutes.
- **Match flow**: menu → kick-off → goals with celebrations → full-time
  screen with scorers and stats → play again.
- **AI**: role-based formations (GK, defenders, forwards), chasers, support
  runs, goalkeeper rushes, shooting and passing decisions.
- **Auto-demo**: leave the menu alone for 6 seconds (or open `?demo=1`) and
  the AI plays both teams. Press any key to take control of Cengkeh FC.

## Controls

| Key | Action |
| --- | --- |
| WASD / Arrow keys | Move (you drive the red player nearest the ball) |
| Space | Shoot / pass |
| Shift | Sprint (drains stamina, shown under your player) |
| P | Pause |
| M | Mute |
| Enter / click | Kick off, resume, play again |

## Play it

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Open http://localhost:8080 in desktop Chrome. No network requests, no
build step — `game/` is plain static files.

## Screenshots

`?shot=start|play|goal|end&seed=N` stages a scene deterministically for
screenshots (see `shots.json`). The four shots in `screenshots/` are real
renders of this game's own code: menu, live play, goal celebration and
full-time.

## Files

- `main.ts` — the program that hands the entry in (copies `game/` and
  `screenshots/`, writes `dossier.json`).
- `vendor/makefun-game.ts` — the make.fun library, copied from the kit
  unchanged.
- `game/index.html`, `game/src/*.js` — the game (config, RNG, input,
  synthesised audio, world/physics/AI, renderer, staged shots, boot).
- `serve.ts` — tiny static server for local play-testing.
- `shots.json` — the four screenshot scenes.

<sub>Entered on [make.fun](https://make.fun/?ref=5ecb3nt6&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
