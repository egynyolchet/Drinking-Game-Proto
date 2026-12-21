# Szilveszteri ivós játék Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A single-screen, Hungarian NYE drinking game in the browser.

**Architecture:** `game.js` holds the deck and pure logic (no DOM), loaded by `index.html` as a plain script and by `test.js` via `require`. `index.html` holds markup, CSS and DOM wiring.

**Tech Stack:** Vanilla HTML/CSS/JS, no dependencies. Tests: `node test.js` with `node:assert`.

**Spec:** `docs/superpowers/specs/2026-12-21-szilveszteri-ivos-jatek-design.md`

## Global Constraints
- All visible text in Hungarian.
- 2–10 players.
- Works opened straight from the file (no build, no server, no CDN).
- Dark/purple background, gold accents, big text readable across a room.

## Review Focus
- Empty, whitespace-only or duplicate names → rejected; Start disabled under 2 players, Add disabled at 10.
- Card needing a second player → that player is never the current player.
- Deck runs out → reshuffles, game keeps going.
- Page opened after midnight (Jan 1) or left open past it → celebration shows once, not every tick; no negative countdown.
- Long names on a phone → card text wraps, no overflow.

---

### Task 1: Game logic and deck

**Files:** Create `game.js`, `test.js`

**Interfaces — Produces** (exported via `if (typeof module !== 'undefined') module.exports = {...}`):
- `CARDS: {type: string, text: string}[]` — ~60 cards; `type` ∈ `'soha'|'legvaloszinubb'|'feladat'|'szabaly'|'evek'`; `text` uses placeholders `{p}` (current player) and `{q}` (other random player).
- `TYPE_LABELS: Record<type, string>` — Hungarian headings, e.g. `'Én még soha…'`, `'Ki a legvalószínűbb…'`.
- `shuffle(arr) -> new array`
- `newGame(players: string[]) -> state` (`{players, turn: 0, deck}`)
- `nextCard(state) -> {label, text, player}` — mutates state: advances `turn`, pops deck, reshuffles when empty, fills placeholders.
- `msToMidnight(now: Date) -> number` — ms until next local 00:00 of Jan 1; `Infinity` when not 31 Dec.

- [ ] Step 1: write `test.js` asserting: `CARDS.length >= 55` and every `type` has a label; 3 players × 200 `nextCard` calls never throw, `{q}`-cards never name `player` as `q`, no `{` left in any text; `player` cycles A,B,C,A; `msToMidnight(new Date(2026,11,31,23,59,50)) === 10000`; `msToMidnight(new Date(2027,0,1,0,0,5)) === Infinity`; `msToMidnight(new Date(2026,11,21)) === Infinity`.
- [ ] Step 2: `node test.js` → fails (no game.js).
- [ ] Step 3: implement `game.js`.
- [ ] Step 4: `node test.js` → prints `ok`.
- [ ] Step 5: commit.

### Task 2: Page

**Files:** Create `index.html`; modify `README.md` (one line: open `index.html`).

**Interfaces — Consumes:** everything from Task 1 as globals.

- Setup screen: name input + Add (Enter adds), list with remove buttons, Start. Validation per Review Focus.
- Game screen: big card (label, player name, text); tap anywhere on the card / "Következő" button draws next. Button "Új játék" returns to setup.
- Clock (HH:MM:SS) top-right, updated every 250 ms.
- When `msToMidnight` ≤ 10000: full-screen overlay with big seconds count; at 0 → "Boldog új évet! 🥂 Mindenki iszik!" + CSS/JS confetti, dismissed by tap; fires once per page load.
- Debug hook: `?teszt` in URL makes midnight 15 s after load, so the countdown can be checked any day.

- [ ] Step 1: build `index.html`.
- [ ] Step 2: Playwright check (scratch script): add 3 players, start, click 5 times, screenshot at 390×844 and 1280×800; load `?teszt`, wait 16 s, screenshot overlay. No console errors.
- [ ] Step 3: `node test.js` still `ok`; commit and push.
