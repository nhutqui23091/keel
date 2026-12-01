# KEEL

**4th place overall: Top 4 in the final standings of make.fun's *Make Minecraft (with a twist!)* bounty.**

| Result | |
|---|---|
| Final place | **4th of 558 finalists** (about 1,040 entries ranked) |
| Final-heat win rate | 80.46% (39 wins, 4 draws, 6 losses) |
| Prize | $20 |

![KEEL cover](screenshots/01-cover.jpg)

A voxel island built on the back of a sleeping sea giant. Mine and build like any block game, with one rule bent: **every block has weight**. Put too much weight on one side and the island lists toward it. Past 35° it capsizes.

## The twist

- **Weight:** every block weighs a set number of tons. The island's centre of mass sets its list (tilt), so a good build relies on counterweights and balance, not size.
- **List:** weight off centre tips the island. Past 35° it capsizes, and the run ends with a graded capsize report.
- **The dive:** every two minutes the giant dives and the sea rises, flooding low ground.
- **The voyage:** eight legs, from the Shallows to the Abyss. Each leg sets a taller target height and stronger drift.
- **Modes and extras:** Calm Waters, Open Sea and Storm difficulties. Also build orders, a weight view, and a daily seed.

| | |
|---|---|
| ![Weight view](screenshots/02-weight-view.jpg) | ![Capsized](screenshots/03-capsized.jpg) |
| ![Title](screenshots/04-title.jpg) | |

## Controls

| Key | Action |
|---|---|
| WASD | Move |
| Space | Jump |
| Left mouse | Break block |
| Right mouse | Place block |
| Hold Tab | Weight view |
| Esc | Pause |
| Enter | Set sail (start) |

## Run it

The game is static files in `game/`, with no build step and no network requests. Serve the folder and open it in desktop Chrome:

```
node serve.js game 8123
```

Then open http://localhost:8123/.

## How it was made

- Built entirely by the Freebuff coding agent, as the bounty required.
- 3D rendering uses three.js (vendored).
- All block textures, the sea giant, the UI icons and the sound are generated in code.
- Code layout:
  - `game/src/balance/`: centre of mass, tilt, dive tide
  - `game/src/world/`: world generation, chunk mesher, sea, sky
  - `game/src/campaign/`: voyage legs, build orders
  - `game/src/ui/`: HUD, panels, capsize report
- The tag `makefun-final-entry` marks the exact commit that was judged. `main` adds one later fix: the in-game HUD is hidden while the title screen is up.

## License

MIT, see [LICENSE](LICENSE).
