# Cookies

> A fake website that won't let you leave. Cookie banners and popups are the puzzles.

**[▶ Play in your browser](https://dandoesgamedev.github.io/cookies.io/)** · [Hub](https://dandoesgamedev.github.io/) · [Roadmap & issues](https://github.com/DanDoesGamedev/cookies.io/issues)

![Cookies gameplay](docs/screenshot.jpg)

## How it works

- The game *is* a website, so the UI is the level.
- Five fake pages, each with a trap to read, poke and escape.
- No fail state: the timer is your score.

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
| Hub card | `ddgd.json` (synced hourly by the hub) |

Static site with no build step, deployed to GitHub Pages on push to `main`.

---
Part of [DanDoesGamedev](https://dandoesgamedev.github.io/) · Built from the [DDGD.io template](https://github.com/DanDoesGamedev/DDGD.io).
