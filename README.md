# Cookies

> Five fake websites that won't let you leave. Cookie banners, popups and chatbots are the puzzles.

**[▶ Play in your browser](https://dandoesgamedev.github.io/cookies.io/)** · [Hub](https://dandoesgamedev.github.io/) · [Roadmap & issues](https://github.com/DanDoesGamedev/cookies.io/issues)

![Cookies gameplay](docs/screenshot.jpg)

## How it works

- The game *is* a website, so the UI is the level.
- Five themed sites, 17 pages. Each page has a trap to read, poke and escape.
- Beat the first site to unlock the level select. The rest open in order.
- **Today's Cookie:** a daily run that's the same for everyone.
- No fail state: the timer is your score. Stuck? Every trap has three hints.
- Playable by mouse, touch or keyboard alone.

Dark-pattern parody in the vein of *The Password Game* and *User Inyerface*.

## At a glance

| | |
|---|---|
| **Status** | Live |
| **Players** | Solo |
| **Stack** | Vanilla HTML/CSS/JS, no canvas |

## Development

| Need | Where |
|---|---|
| Design | `specs/design.md` |
| Decisions (append-only) | `specs/decisions.md` |
| Project rules for agents | `CLAUDE.md` |
| Run tests | `npm test` (data and logic) · `npm run play` (full browser run, needs Playwright) |
| Balance sim | `npm run sim` (limits in `data/balance.json`) |
| Accessibility check | `AXE=<path to axe.min.js> npm run play` |
| itch.io build | `npm run build:itch`, then `butler push dist/itch dandoesathing/<page>:html5` |
| Hub card | `ddgd.json` (synced hourly by the hub) |

Static site with no build step, deployed to GitHub Pages on push to `main`.

---
Part of [DanDoesGamedev](https://dandoesgamedev.github.io/) · Built from the [DDGD.io template](https://github.com/DanDoesGamedev/DDGD.io).
