# Cookies — Design

> **One line:** A fake website that won't let you leave. Cookie banners, popups and "are you sure?" loops are the puzzles. Find the real exit.

| Status | Size | Players | Stack | Based on |
|---|---|---|---|---|
| Active | evening | solo | Vanilla HTML/CSS/JS, one page, no canvas | Dark-pattern UI parody; *The Password Game*, *User Inyerface* |

**Kill if:** the first three traps aren't funny inside 5 minutes, or level 3 has no puzzle.

---

## 1. Core loop

```mermaid
flowchart LR
  L[Load fake page] --> T[Trap blocks you]
  T --> P[Read, poke, find the trick]
  P --> X{Escaped?}
  X -- no --> T
  X -- yes --> N{Last page?}
  N -- no --> L
  N -- yes --> W[Fake 'thanks for accepting all cookies' + your time]
```

- **Hook:** the game *is* a website, so the UI is the level. No art and no engine, and it's shareable by link.
- **Fail state:** none. You just lose time (the timer is the score).
- **Win state:** reach the real exit.

## 2. Rules

### Levels
- A **level** is one themed fake website: a run of 3-5 pages.
- **First visit:** no title screen. The site opens straight into level 1.
- **Beating level 1** unlocks the level select (a fake new-tab page). It is the title screen on every load after that.
- Levels unlock **in order**: beat one to open the next. Replays are always the same run (seeded by level id).

### Daily run
- **Today's Cookie** (on the level select): one page from each level, seeded by the UTC date. Same run for everyone.
- Best time is kept for today only.

### Pages and traps
- A level is a run of **pages**. Each page has **1–2 traps** standing between you and the "Continue" link.
- A trap is a component with a **trick**: one thing that disables it (a hidden toggle, waiting, reading the small print, keyboard instead of mouse...).
- Traps must be **fair**: the trick is visible on screen, just disguised.

### Rules for writing traps
- **Funny first.** If the copy isn't funny, cut the trap.
- **Annoying, not broken.** Never block keyboard focus or screen readers outright (see the accessibility issue).
- **One idea per trap.** No trap needs a second trap to make sense.

### Timer
- Starts on first click and stops at the exit. **Copy your time** produces a shareable line.

## 3. Content as data

| File | One row is | Key fields |
|---|---|---|
| `data/traps.json` | a trap | `id`, `type`, `copy`, `trick`, `params` |
| `data/pages.json` | a page | `id`, `title`, `byline`, `body[]`, `traps[]`, `fake_brand` (optional) |
| `data/daily.json` | (one object) | Copy for the daily run |
| `data/levels.json` | a level | `id`, `name`, `icon`, `blurb`, `theme`, `nav[]`, `exit`, `pages[]` |

`type` names a small JS component (banner, popup, form, loader, chat). New traps of an existing type are **data only**.

```json
{ "id": "reject_runs", "type": "banner",
  "copy": "We value your privacy (a lot) (financially)",
  "trick": "tab_to_reject",
  "params": { "flee_px": 120, "toggles": 40 } }
```

### Tunables (`data/tunables.json`)

| Key | Meaning | Start |
|---|---|---|
| `flee_distance_px` | how far the Reject button runs | 120 |
| `popup_multiply` | popups spawned per close | 2 |
| `fake_load_ms` | fake loading bar duration | 4000 |

## 4. Screens

```mermaid
flowchart LR
  F[First visit] --> L1[Level 1: pages + traps] --> E[Exit + time]
  E --> S[Level select / title]
  R[Later visits] --> S
  S --> L[Any unlocked level] --> E
```

Fake brands must be **invented**. No real companies.

## 5. MVP (first build)

- [x] One HTML file, 5 fake pages, routed by hash (`#p1`...)
- [x] Traps loaded from `traps.json`: consent banner with 40 toggles, close button that runs away, captcha that never passes (the trick is the audio link)
- [x] Win = real exit; ends on fake "thanks for accepting all cookies"
- [x] Timer + copy-your-time button

## 6. Roadmap

| Issue | Status |
|---|---|
| MVP | Done |
| Trap: 'Reject' moves | Done |
| Trap: newsletter popup that multiplies | Pending |
| Trap: unsubscribe maze | Pending |
| Fake chatbot level | Pending |
| Fake loading bars that lie | Pending |
| Speedrun timer, daily seed, share | Not planned |
| Accessibility pass | Not planned |

## 7. Inspiration

- **`cookies.md` (2021)** and the **2021 Phone Note Dump**, both a single line: *"Get lost inside a website that won't let you go — a ui driven game."* The win condition and trap list are suggestions, not from the note.
- **Prior art:**
  - **User Inyerface (Bart Bonte):** the closest thing. Read it to *avoid* duplicating its gags.
  - **The Password Game (Neal Agarwal):** escalating rules in a single page. A good model for pacing.
  - **Real dark patterns:** confirmshaming, roach-motel unsubscribe, pre-ticked boxes. These are a free joke bank.

## 8. Open questions

- [ ] Is there a story (escaping "the algorithm"?) or are the jokes enough? → first playtest

---

Decisions go in [`decisions.md`](decisions.md) (append-only).
