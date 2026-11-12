# chessroads – chess trainer

A self-contained, installable web app that takes an improving player from about 1600 to 2000 in 24 weeks. Each day you open it, do one 30–45 minute session (tactics, an opening line, a lesson, or a game to play and review), and the plan moves on.

Everything runs in the browser. There's no server, no account and no build step, and it works offline after the first visit.

**Current version:** 3.1 (progress schema 4)

---

## What's inside

| Area | What it does |
|---|---|
| **Today** | The 24-week plan. Each week has 7 sessions done in order: sessions 1, 3 and 5 are tactics + study, 2 and 4 a 10+5 game, 6 a 15+10 game, 7 review + study. Up to two unfinished study tasks carry over when you end a session early. |
| **Tactics** | About 4,250 themed puzzles from the Lichess open database (54 themes, sorted easy → hard), ~2,300 rated puzzles with an adaptive puzzle rating, and a mistake-review queue (back after ~12 hours, then 3, 7 and 21 days). Wrong moves are explained by playing the engine's refutation. Optional calculation mode: play the whole line before checking. |
| **Openings** | A 26-line repertoire (White: Italian, Alapin, Advance lines…; Black: Caro-Kann and QGD) with learn and drill modes, spaced repetition and accepted alternative moves. Also 12 opening traps, a "name that opening" quiz, and an encyclopedia of 3,865 named lines (ECO A00–E99) you can learn from either side, with 820 opening puzzles. |
| **Lessons** | 12 middlegame and 8 endgame lessons: reading, demos, find-the-move positions, quizzes, and endgame drills played against the built-in engine (basic mates, opposition, Lucena, Philidor…). |
| **Progress** | Puzzle rating chart, stats by theme, settings, and backup (export/import). |

## Running it

**Locally:** open `index.html` in a modern browser (Chrome, Edge, Firefox or Safari). Progress is saved in that browser.

**Hosted / installable (recommended for phones):**

1. Put this folder on any static host that serves HTTPS (GitHub Pages, Netlify Drop, or a folder on your own site).
2. Open the URL on your phone:
   - **iPhone (Safari):** Share › Add to Home Screen
   - **Android (Chrome):** menu › Install app

After an update is deployed, the next visit loads the new version (the page is fetched network-first). If the app is already open when an update arrives, a "A new version is ready – Reload" message appears.

## Saving your progress

| Where you run it | How progress is kept |
|---|---|
| Any browser | Saved automatically in that browser (`localStorage`). |
| Everywhere | **Progress › Backup**: **Export progress** downloads a backup file; **Load progress file** merges one back in. Home shows a reminder if you haven't backed up for two weeks. |
| Inside claude.ai | Progress syncs automatically between devices. |

Loading or syncing **merges** progress: completed items are kept from both sides, and for each opening line the most recent practice wins. **Reset everything** is durable: a reset isn't undone by later syncing with an older device or file.

Older saves are upgraded automatically. Version 3.1 moves encyclopedia progress to new per-line, per-colour keys. Old records whose ECO code and name were shared by several lines are assigned to the first matching line.

## Using it

- **Moving pieces:** drag, or tap a piece and then its destination. Legal moves show as dots.
- **Typing moves:** desktop has a move box under the board (`Nf3`, `exd5`, `O-O`, `e7e8q`). On phones, tap **⌨ Type a move**.
- **Keyboard:** Tab to the board, use the arrow keys to choose a square, Enter or Space to select and move, Esc to cancel. Moves are announced to screen readers. In puzzles: **H** hint, **N**/Enter next puzzle, **T** try again.
- **Promotion:** pick a piece, or press Esc / tap outside / ✕ to cancel.
- **Back:** the phone back gesture and browser Back go back inside the app. Pages have their own addresses (`#tactics`, `#line/w-ital-1/drill`, `#lesson/eg-rook`, `#set/fork`…), so a refresh keeps your place.
- **Starting level:** the welcome card asks for your current rating and sets your starting puzzle rating. The rating shows as provisional (`1520?`) for the first 10 rated puzzles.

## Project layout

```
index.html              The whole app: styles, chess core, engine, UI and embedded content
sw.js                   Service worker: offline support and updates
manifest.webmanifest    Install metadata (name, colours, icons)
icon-192.png / icon-512.png
tools/validate-content.mjs   Checks all embedded chess content (development only)
README.md               This file
PRODUCT_REVIEW.md       Product and UX review that drove version 3.1
```

`index.html` contains these blocks, in order:

1. **`<style>`**: design tokens (light and dark), layout, board.
2. **`<script id="data" type="application/json">`**: all content (`openings`, `traps`, `mid`, `end`, `alts`, `puzzles`, `eco`).
3. **`<script id="core">`**: the chess rules (0x88 board, move generation, SAN/UCI) and a small alpha-beta engine. The same source is loaded into a **Web Worker** so engine searches never freeze the page, with a main-thread fallback if workers are unavailable.
4. **Main `<script>`**: teaching content (themes, the 24-week `PLAN`), then the app: storage and sync, board view, screens, persistence and migration, the encyclopedia, and boot and routing.

### Content formats (in the data block)

| Key | Shape |
|---|---|
| `openings`, `traps` | `{id, group, title, side:'w'|'b', intro, moves:[[san, note], …], lesson?}`. Must end on the learner's move. |
| `alts` | `{lineId: [[plyIndex, [san, …]], …]}`: other good moves accepted at the learner's plies. |
| `mid`, `end` | Lessons `{id, title, sections:[…]}`. Section types: `text {html}`, `demo {fen?, start?, caption, moves}`, `find {fen?, start?, prompt, best, accept[], explain}`, `quiz {q, options[], correct, explain}`, `drill {fen, user, goal:'mate'|'promote'|'winpawn'|'hold', limit, prompt, tip, done, winSq?}`, `sets {label, sets[]}`. |
| `puzzles` | `{setKey: [[id, fen, uciSolution, rating, themes], …]}`. The first solution move is the opponent's. |
| `eco` | `{rows:[[eco, name, sanMoves]], feat:[[name, group, moves, rowIndexes[]]], puz:{featIndex:[puzzle…]}}` |

### Checking content

Run this after editing any content:

```
node tools/validate-content.mjs           # a few seconds
node tools/validate-content.mjs --engine  # also flags find-the-move answers the built-in engine disagrees with
```

It replays every line, alternative move, lesson position, puzzle and encyclopedia line. It also checks the plan's references and that every weekly theme is actually scheduled, and exits with code 1 on errors. Warnings (moves without notes, unused themes) don't fail the run.

## Changes in 3.1

Fixes from [PRODUCT_REVIEW.md](PRODUCT_REVIEW.md); IDs refer to that document.

**Crashes and dead ends (P0)**
- B1/B2: After a wrong puzzle move, **Show solution** and **Hint** take the wrong move back first instead of crashing. "Next puzzle" always appears.
- B3: The Alapin …e6 line plays to the end (data fixed to `Ne7`). The move parser now accepts over-specified moves such as `Nge7`, including in the typed-move box.
- B4/B5: Review queues and multi-line practice have a **Next line** button. Back leaves the queue, and the practice summary shows skipped lines honestly.

**Data, progress and coaching (P1)**
- B6/B7: The coach measures what an exchange really costs before saying "winning your knight". Lesson plan exercises say "not the idea of this lesson" instead of falsely claiming you lose material.
- B9: "Repertoire lines mastered" counts only the 26 repertoire lines.
- B10/B11: Encyclopedia progress is keyed per line and per colour, with automatic migration.
- B12: Weeks with many themes (mating patterns) spread every theme across the training sessions.
- B13: A failed drill drops a mastery level.
- B14: Toggling calculation mode never re-scores a puzzle you've already attempted.
- B15: Reset is durable across sync and merge.
- B16: Lesson parts count only when completed ("Skip for now" otherwise). The lesson completes only when all interactive parts are done.
- B17: The `eg-minor` drill also wins when you capture the d6 pawn.
- B18: Opening search ignores accents, apostrophes, hyphens and Defence/Defense spelling, and understands KID, KIA, QGD, QGA, QID and Spanish.
- B19: The session rating change includes the first puzzle.
- B20: Review schedule copy now matches the code.
- B21: The hard quiz never shows duplicate answers.
- B22: The "first try" result is kept separately; set tiles say "tried".
- B23: Corrected the "rule of the square" explanation.
- Also fixed: theme intros, the traps page, the game task and the empty review page used to stack on top of the previous screen instead of replacing it.

**UX, mobile, accessibility, technical (P2) and polish**
- B24: In-app Back handling and URL routes.
- B25/B26: Puzzle buttons stay above the bottom menu on phones, feedback scrolls into view, and swiping on empty squares scrolls the page.
- B27: The engine runs in a Web Worker; its memory table is capped.
- B28: Keyboard and screen-reader moves; a "Type a move" toggle on touch devices.
- B29/B30: Drag cancel handling; promotion can be cancelled.
- B31: One teardown on every screen change, so no leaked listeners or double hints.
- B32: WCAG-AA contrast for brass text and buttons (light and dark) and larger, darker board coordinates.
- B33: Focus moves to each new page heading, `aria-current` on the nav, tab roles on the Openings tabs, a focus trap in dialogs, and live regions for coach feedback.
- B34: Network-first page loading, an update prompt, and a bounded cache.
- B35: Separate icon purposes; no orientation lock.
- B36/B37: Accurate routine copy; sync wording only where sync exists.
- B38: Carry-over capped at 2, with a **Skip** button.
- B39: Starting-level picker; provisional rating display.
- B40: "Check line" with no moves explains what to do.
- B41: Find-the-move exercises can be retried after "Show answer".
- Renamed: the app is now called **chessroads** (title, install name, brand, backup file names). Progress saved under the old name moves over automatically. The courses keep their names (Road to 1600 / 2000 / 2400).
- Removed: the "Saving your progress" panel and the linked save-file feature (auto-saving to a file on disk). Backups now use Export / Load on the Progress page.
- Polish: gender-neutral wording, a list-style "What's new", accurate puzzle counts, an unrated display until the first rated puzzle, a backup reminder, courses moved to the bottom of Home, labelled lesson parts (Read · Demo · Find · Quiz · Drill), a rating chart with dates and gridlines, a "Full line" toggle on repertoire tiles, unbiased shuffling, and no third-party brand names in the UI.

## Known limitations and next steps

- **Content still to write:** 25 of 26 repertoire lines and all traps have some learner moves without an explanation. Encyclopedia lines have no notes. The validator lists every gap.
- **Content to verify with a strong engine:** the built-in engine disagrees with 12 of the 24 find-the-move answers, including the Greek gift position in "Attacking the castled king". The feedback no longer calls those moves mistakes, but each position should be checked with Stockfish.
- **Not yet in the plan:** the six endgame puzzle sets and "advanced pawns" exist but aren't scheduled.
- **Beginners:** the rated pool starts at about 1000, so players well below that will find puzzles hard until a beginner course and easier puzzles are added.
- **Engine strength:** the built-in engine is small, which is fine for drills and refutations but not a substitute for analysis. Stockfish (WebAssembly) is the recommended upgrade.
- The larger product ideas (game import from chess.com or Lichess, a beginner course, sparring, a repertoire tree) are listed in the roadmap in [PRODUCT_REVIEW.md](PRODUCT_REVIEW.md).

## Credits

Puzzles come from the [Lichess open database](https://database.lichess.org/) (CC0). Opening names follow the standard ECO classification.
