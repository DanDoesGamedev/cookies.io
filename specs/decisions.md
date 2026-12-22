# Decisions (append-only)

Newest at the bottom. Never edit an old entry; add a new one that supersedes it.

| Date | Decision | Why | Supersedes |
|---|---|---|---|
| 2026-12-04 | Repo created from the hub epic; design plan in `design.md` | Do-first shortlist (Dec 2026) | |
| 2026-12-05 | #2 MVP engine: plain DOM (no canvas), hash routing `#p1`..`#p5`, `#exit`; you can't skip ahead by editing the URL (bounces back with a toast) | The game is a website, so the UI is the level | |
| 2026-12-05 | Three trap types: `banner` (trick `master_toggle`), `popup` (trick `corner_the_x`), `captcha` (trick `audio_link`). Type + trick must match; the engine logs a console error otherwise | One idea per trap; new traps of an existing type are JSON rows | |
| 2026-12-05 | Toggle banner: 40 switches, every 5th one you turn off switches another back on; the real way out is the grey "object to all" switch at the bottom. "Accept all" resets the banner | Fair (visible) trick; accepting costs time, not progress | |
| 2026-12-05 | Runaway X: flees the pointer inside the popup, slides along walls, gives up in a corner. It starts in the top-right corner, so it escapes the first time anyway | Herding it is the puzzle; a straight grab never works | |
| 2026-12-05 | Captcha audio challenge has no audio: it asks you to say "I am not a robot" out loud and trusts you | Funnier and cheaper than speech synthesis; works on every device | |
| 2026-12-05 | Touch: all three MVP tricks work by touch as-is (tap the master switch, herd the X by tapping near it, tap the audio link) | Dan chose touch-specific tricks per trap where needed | |
| 2026-12-05 | Known gap: the runaway X ignores keyboard presses (toast joke instead). Breaks the "never block keyboard" rule for that trap only; fix in #9 | Otherwise Tab+Enter beats every popup | |
| 2026-12-05 | `test/play.py` (Python Playwright) plays the full run on desktop and a 390x844 touch phone. Not in CI yet (CI only runs `npm test`) | Keeps the repo free of a Node toolchain for now | |
| 2026-12-05 | Page 5 reuses the `captcha_cookies` row | MVP; a second captcha row is a data-only follow-up | |
| 2026-12-05 | #3 Reject trap is a `banner` with trick `reject_runs`; "Reject" flees the pointer anywhere on screen and can't be cornered (teleports instead) | Issue: mouse can never catch it | |
| 2026-12-05 | Reject tricks: desktop = Tab to it + Enter (hint "We respect keyboard users"); touch = hold one finger down, tap Reject with a second (hint "two-factor authentication (two fingers)"). Hint shown by `(pointer: coarse)` | Dan chose a touch-specific trick per trap; two fingers is easy on phones and visible in the copy | |
| 2026-12-05 | Page touch-action is `none` while the Reject trap is up | Stops the two-finger trick from pinch-zooming | |
| 2026-12-05 | Page 1 is now Reject, then the 40-toggle banner ("now confirm each partner") | Chains the two consent jokes; trap rows unchanged apart from copy | |
| 2026-12-05 | Status set to `live`, with a `shots` block: frame 1 = Reject banner with the button mid-escape (mouse over it), frame 2 = Tab×3 + Enter into the 40-toggle banner. Only 2 frames | `between` repeats the same steps every frame; a third Tab run could land on Quit and leave the game | |
| 2026-12-05 | `version: "1.0"` in `ddgd.json`; hub `/ddgd-version.js` shows tiny "Title v1.0" bottom-right while playing. Checked at 1440×900 and 390×844 touch: no sideways scroll, no overlap | Dan: version every game. Rule: live 1.0, wip/with repo 0.2, other 0.1 | |
| 2026-12-22 | Synced with the DDGD.io template: `CLAUDE.md`, manifest validator (live needs 1.0+), deploy workflow. Playtest moved from Python to `test/play.mjs`; `npm test` now runs in CI (data checks, no browser) | One toolchain (Node), and CI had been skipping tests because there was no `package.json` | Python playtest (2026-12-05) |
| 2026-12-22 | Levels: the existing 5 pages are level 1. Later levels are other themed websites, unlocked in order. No title screen until level 1 is beaten; after that the level select is the title screen on every load | Dan's call | "One run of 5 pages" (2026-12-05 MVP) |
| 2026-12-22 | Level select is a fake browser new-tab page; each tile is a mini page drawn from the level's `theme` | No image files, and it stays inside the "it's just a website" joke | |
| 2026-12-22 | No `title` passed to `DDGDMenu.setup`: first-timers have Quit in the ☰ menu, everyone else also has it on the level select | Follows from "no title until level 1 is beaten" | |
| 2026-12-22 | All randomness goes through `rng.js` (seeded, one fork per page and trap). A level's seed is its id, so replays are identical | Fair best times; needed for the daily run (#8) | |
| 2026-12-22 | Saves live in `localStorage` as `cookies.v1.<slot>` via `store.js`, never throwing | Hub template key style (DDGD.io #2) | |
| 2026-12-22 | #4 `newsletter` type, trick `real_unsubscribe`: closing a popup opens `popup_multiply` more (cap `popup_cap`), so closing never wins. After `link_after` closes, one popup's footer link says exactly "Unsubscribe"; the decoys never do | Honest link is always readable, and the first popup has none so everyone gets the joke once | |
| 2026-12-22 | Popups are real `<dialog>`s opened with `show()`, not `showModal()` | A modal dialog makes the hub's pause menu unreachable | |
| 2026-12-22 | Level 2 is "Bargain Burrow" (shop). `test/play.mjs` finds the current trap from `data-trap` / `data-trick` on the trap layer | One level per new trap idea | |
| 2026-12-22 | #5 `form` type, trick `grey_link`: steps and button targets are data (`go`: next, restart, exit or a step id). Shuffling moves the buttons, never what a label does. Shortest escape is 4 clicks; a unit test fails any maze over 5 | Reading the labels must always pay off | |
| 2026-12-22 | Level 3 is "Binge+" (streaming service). Its second maze has decoy grey links | One step harder than the first, still data only | |
| 2026-12-22 | #6 `chat` type, trick `magic_phrase`. The phrase sits in the page's FAQ, so the chat is docked and the page behind stays sharp and scrollable (`docked` traps) | The answer has to be findable without guessing | |
| 2026-12-22 | Pages can have `vars`: one value per name is picked from the run's seed and fills `{name}` in the text. Used for the chat phrase | Lets the daily run change the answer, so it can't be memorised | |
| 2026-12-22 | Level 4 is "HelpHub 24/7" (support site). Its second bot no longer accepts the obvious request | Same trap, but the shortcut learned on the first bot stops working | |
| 2026-12-22 | #7 `loader` type, one trick per mode: reverse = `do_opposite` (press Stop), stall99 = `look_away` (touch nothing for `idle_ms`), wiggle = `wiggle` (mouse, finger, or alternate arrow keys) | Each works by mouse, touch and keyboard | |
| 2026-12-22 | The small print always carries the clue; after `fake_load_ms` x 3 the bar spells the trick out | #7: never longer than that without a hint | |
| 2026-12-22 | Level 5 is "SafeDownloadz" (download site), the last level for now | Loaders are the most physical traps, so they close the game | |
| 2026-12-22 | #8 Daily is its own button on the level select (so it needs level 1 beaten first). It plays one page from each level, in level order, seeded by the UTC date; the date also changes the details inside each trap | Dan chose a separate Daily button. One page per level keeps the difficulty curve the same every day | design.md open question on daily seeds |
| 2026-12-22 | The daily can show traps from levels you haven't unlocked | Everyone has to get the same run | |
| 2026-12-22 | Best times: one per level, one for today's daily. Share line: `Cookies <date or level> · m:ss · 🍪 per page · link` | #8 format | |
| 2026-12-22 | #9 Keyboard players herd the runaway X with the arrow keys; Enter closes it once it's cornered. Enter on its own still doesn't work | Dan's call: same puzzle as the mouse version | Known gap in the 2026-12-05 "runaway X ignores keyboard" entry |
| 2026-12-22 | While a trap is up the page behind is `inert` (not for docked traps), and focus moves into the trap | Tab and screen readers get the same view as everyone else | |
| 2026-12-22 | "Small print" is grey but passes contrast (4.5:1) and is 12px. `AXE=<axe.min.js> npm run play` checks every screen against WCAG A/AA | Disguised by size and wording, never by being unreadable | |
| 2026-12-22 | With `prefers-reduced-motion`, runaway buttons teleport instead of sliding | #9 | |
| 2026-12-22 | Tutorial: one intro card before the first trap ever (the timer waits for it), a 💡 hint button beside every trap (three hints: nudge, clue, answer), and How to play on the level select | First-timers land straight in level 1, so teaching has to happen there | |
| 2026-12-22 | Hints are written per trick in `data/hints.json`, not per trap, with a touch version where the trick differs | A new trap row gets hints for free | |
| 2026-12-22 | A hint costs no time; that page shows 💡 instead of 🍪 in the share line. The button wobbles after `hint_nudge_ms` | Being stuck isn't fun; a small mark is enough | |
| 2026-12-22 | Balance sim (`npm run sim`): three modelled players run the real rule modules and data; limits live in `data/balance.json` and are checked by `npm test`. Reading speed, reaction time and chance of noticing a clue are guesses until real playtests | Catches impossible, trivial or out-of-order content when rows change | |
| 2026-12-22 | Retuned from the sim: reverse loader needs about 5 presses (was 3) but drains slower, so one press a second still wins; honest unsubscribe links appear one close later; the shop's last page gains a captcha | Reverse was over in under a second; level 2 was the easiest level | |
| 2026-12-22 | Sound is synthesised from `data/sounds.json` (13 effects, no files). No music | Free, instant, tunable as data; matches the hub's "synth first" recommendation (DDGD.io #14) | |
| 2026-12-22 | Settings: sound, text size, motion, plus reset progress. Same list in the pause menu and on the level select | Text size works through one CSS variable, so layouts don't zoom and the runaway geometry stays right | |
| 2026-12-22 | Page "photos" are emoji scenes from `photo` in `data/pages.json`; fake ads come from `lists.ads` | Art as data, no image files | |
| 2026-12-22 | Version 1.1: levels, daily run, tutorial, sound, settings, keyboard play | Dan asked for +0.1 | 1.0 |
| 2026-12-22 | itch.io build (`npm run build:itch`) copies in the hub's menu and version scripts, and points Quit at the hub in a new tab. Shared links always go to the GitHub Pages version | itch serves the game in a frame without the hub's root files | |
| 2026-12-22 | Hub `shots`: dismiss the intro card, point at Reject, then Tab, Tab, Enter into the 40-toggle banner | The intro card is new, and focus now starts inside the trap | Steps from 2026-12-05 |
