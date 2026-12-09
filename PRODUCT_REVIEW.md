# chessroads: product and UX review

**Date:** 12 Nov 2026
**Version reviewed:** APP_VERSION 3.0 / schema 3. Files: `index.html`, `sw.js`, `manifest.webmanifest`
**Reviewers:** lead product manager and lead product designer (UI/UX)
**Status (version 3.1):** all P0, P1 and P2 issues in section 2 (B1–B41) and the P3 polish items are fixed; see "Changes in 3.1" in [README.md](README.md). B8 is resolved: all 24 find-the-move answers were checked with Stockfish 19, and the Greek gift is sound. The suggestions in sections 3–6 are a roadmap. Since 3.4, the first of them is built: game import and analysis, personal puzzles, the repertoire check and automatic checkpoint tracking (see [IMPROVEMENT_LOOP.md](IMPROVEMENT_LOOP.md)).
**User input:** two simulated interview personas, a chess grandmaster and a novice player

> **How this review was done**
> - Read every line of app code: the chess core, engine, UI, persistence, PWA files.
> - Checked all embedded content with the app's own chess code: 26 repertoire lines, 12 traps, 26 alternative-move tables, 20 lessons (24 find-the-move positions, 12 endgame drills), 5,071 puzzles, 3,865 encyclopedia lines and 49 quiz openings.
> - Ran the app in headless Microsoft Edge at phone size (390×844, touch) and desktop size (1366×900), in light and dark mode. Bugs marked "confirmed in browser" were reproduced there.
> - **The interviews are simulated.** The grandmaster and the novice are personas. Their comments are built from what we found in the product, not from real people. Run real sessions with both groups to check them.

---

## 1. Executive summary

**What works.** The core idea is strong: a fixed 24-week plan made of short daily sessions that mix tactics, a repertoire and lessons. Puzzles explain wrong moves by showing the refuting reply. The opening drills use spaced repetition and accept good alternative moves. Progress survives app updates and merges between devices. The visual design is calm, and it works offline. Both personas liked the "do today's session" model more than a library of disconnected tools.

**What blocks a good experience today:**

1. **Two dead ends that lock the user in.** After a wrong puzzle move, "Show solution" crashes the screen and no "Next puzzle" button ever appears. Week 13's Alapin ...e6 line freezes at move 8 every time. Both confirmed in browser.
2. **Coach feedback that is sometimes false.** An even trade is described as "winning your knight". In the positional lessons, moves the app's own engine likes best are called mistakes that "lose material or the advantage". Coaching credibility is the product, so this matters as much as a crash.
3. **Progress numbers are wrong.** "Lines mastered" can read 29/26. Encyclopedia lines share progress across colours and across different lines that happen to share a name. Opening mastery never goes down when you fail.
4. **The plan skips content it promises.** Weeks 21–22 promise 18 mating patterns but only schedule 6. None of the six endgame puzzle sets appear anywhere in the 24 weeks.
5. **Mobile basics.** The Android back gesture exits the app. The key button after a wrong move sits under the bottom nav. Swiping on the full-width board doesn't scroll the page. The engine runs on the main thread, so the UI freezes while it thinks.

**Biggest product opportunities:**

1. **Import and analyse the user's real games** from chess.com or Lichess. This replaces the honour-system "Mark game played" button and makes the plan personal.
2. **A strong engine (Stockfish compiled to WebAssembly, in a Web Worker)** for feedback, hints and an analysis board.
3. **A real beginner path** (the "Road to 1600" course): a placement test, plain-language explanations, and a puzzle pool that starts below rating 1000.
4. **A repertoire tree that covers club-level sidelines,** with notes on every move and traps that match the user's own openings.
5. **Motivation features:** streaks, reminders, celebrations, and a single "Continue" button that always leads somewhere sensible.

---

## 2. Bugs and issues

Severity: **P0** crash or dead end · **P1** wrong data, wrong progress or misleading coaching · **P2** notable UX or accessibility defect · **P3** polish.
Line numbers refer to `index.html` unless another file is named.

### P0: crashes and dead ends

| # | Issue | Where | How to reproduce / evidence | Suggested fix |
|---|---|---|---|---|
| B1 | **"Show solution" after a wrong move crashes the puzzle.** The wrong move is still on the board, so the expected solution move is illegal and `g.make(null)` throws `TypeError`. No "Next puzzle" button appears and the user is stuck until they navigate away. Novices will hit this often. | `:739` (Show solution); wrong-move branch `:770–772` | Rated puzzle → play any wrong move → press **Show solution** → nothing happens and the console shows `Cannot read properties of null (reading 'to')`. **Confirmed in browser.** | Before replaying the solution, undo back to the puzzle line (`while (g.hist.length > step) g.undo()`), or turn off Show solution until Try again is pressed. |
| B2 | **The "Hint" button does nothing after a wrong move,** for the same reason (it looks for the solution move in the wrong position). | `:738` | Wrong move → press Hint → nothing happens. | Same fix as B1. |
| B3 | **The Week 13 line "Alapin 2.c3 – the ...e6 line" (`w-alapin-3`) freezes at 8...Nge7.** The knight on c6 is pinned, so the correct notation is plain "Ne7". The app's notation parser rejects the extra "g" and returns nothing, and the opponent move then crashes. The line can never be finished, so the Week 13 study task can never be completed. | Data (line 152, `w-alapin-3`, ply 15); parser `findSan` `:222` | Openings → Alapin ...e6 → Learn → the line stops after 8.O-O and shows "Correct." forever. **Confirmed in browser** (`TypeError … reading 'piece'`). | Change the data to `Ne7`. Make `findSan` tolerant of over-specified moves (if the move without the extra file/rank matches exactly one legal move, accept it). The typed-move box has the same problem: typing `Nge7` is rejected. |
| B4 | **In review queues and multi-line practice, "‹ Back" actually opens the next line.** There is no Next button, and the only way to leave the queue is the main nav. | `openingScreen` `:664` with `after=next` from `dueScreen` `:699`, `ecoPractice` `:959`, and Review due openings `:968` | Openings → Review due lines → finish line 1 → the only way forward is "‹ Back", which starts line 2. | Add a primary **Next line (2 of 5)** button when a line finishes. Make Back exit the queue, with a confirm. |
| B5 | **The practice summary ticks every line as done,** including lines skipped with Back. | `:957` | Practice 5 lines → press Back 5 times → "Practice complete", all ✓. | Track completion per line and show skipped lines differently. |

### P1: wrong data, wrong progress, misleading coaching

| # | Issue | Where | Evidence | Suggested fix |
|---|---|---|---|---|
| B6 | **Coach calls even trades "winning your piece".** Whenever the engine's reply is a capture, the message says the opponent is "winning your [piece]", even when it is just a recapture. | `describeReply` `:564–568` | 1.e4 e5 2.Nf3 Nc6 3.d4 exd4 4.Nxd4 Nf6, then play 5.Nxc6. The reply is bxc6 (equal, score −20), and the message reads "Your opponent replies bxc6, winning your knight on c6." Verified with the app's engine. | Count the material actually won after the exchange sequence, not the first capture. Use specific wording: "…and you're left a piece down", "…and mates in 2", "…and your position collapses". |
| B7 | **Positional "find the move" exercises call good moves mistakes.** Any move outside the short accepted list gets either "Playable, but there's a clearer idea" or "Your opponent replies X, and you lose material or the advantage". The second is false for most quiet moves. In **12 of the 24** find-the-move positions, the app's own engine prefers a move that isn't accepted. Example: Carlsbad plan (`mg-pawns` part 2), engine prefers Qb3, accepted moves are b4/h3/Rfe1/Bxf6/Rbe1. | `:803`; lesson data | List from the validation run: mg-pawns#2, mg-attack#2, mg-plans-b #3 #5 #6 #8 #11, mg-plans-w #3 #4 #5 #7 #11. | For plan exercises, don't use the engine to "refute". Say: "Reasonable, but this lesson is about [plan]. Try again or see the idea." Recheck each position with Stockfish and widen the accepted lists. |
| B8 | **Content to verify: Greek gift position (`mg-attack` part 2).** The only accepted move is Bxh7+. The app's engine doesn't choose it even with 8 seconds of thinking (it plays Nbd2, about −0.35). Black has ...Nd7-f8 defensive resources. This may be fine, but a grandmaster should check it, because it is the headline example of the sacrifice. | Lesson data | Engine run at 1.5 s and 8 s. | Confirm with Stockfish. If the sacrifice is unclear, choose a cleaner textbook position. |
| B9 | **"Lines mastered" can exceed its total (e.g. "29/26").** The count includes encyclopedia and trap lines, but the total is only the 26 repertoire lines. | `:827` | Master encyclopedia lines → Progress shows 29/26. **Confirmed in browser.** | Count repertoire lines only, or show encyclopedia lines as a separate number. |
| B10 | **Encyclopedia progress is keyed by ECO code plus name, which isn't unique.** 266 keys are shared by 799 different lines. For example, the two "Zukertort Opening" A05 lines (Nf3 Nf6, and Nf3 Nf6 Nc3 Nc6) share one mastery record. | `ecoId` `:904` | Validation: 266 colliding keys, 799 rows affected. | Key by row index or by the move sequence. Migrate existing progress. |
| B11 | **White and Black share one record per encyclopedia line.** Learning a line as White marks it "learned" as Black, so the first time the user meets it as Black it starts in drill mode. Mastery from either side counts for both. | `ecoLine`/`ecoLearned` `:912–915`, `r.side` `:684` | Learn any line as White → open it as Black → drill mode immediately. | Include the side in the key (`…|w` / `…|b`). |
| B12 | **Weeks 21–22 schedule only 3 of their 8 and 10 tactics themes.** The theme picker cycles through just 3 training days, so these themes are never assigned: Anastasia, Arabian, Boden, double bishop, Pillsbury (week 21), and epaulette, Vukovic, blind swine, corner, triangle, Balestra, **mate in 4** (week 22). Yet the checkpoint says "Recognise 8 named mates". | `buildSession` `:575` | Validation script. | Spread the sets across sessions (e.g. 3 sets × 3–4 puzzles per session), or split these into more weeks. |
| B13 | **Opening spaced repetition never demotes.** Failing a drill sets the line due now, but `perfect` is never lowered, so the pips stay at 3/3 and the next clean drill jumps straight to a 14- or 30-day interval. | `finish` `:684` | Code reading. | On failure, reduce the mastery level (e.g. `perfect = max(0, perfect-1)`) or use an SM-2/FSRS-style ease factor. |
| B14 | **Rating can be gamed by toggling Calculation mode mid-puzzle.** Toggling re-runs the same puzzle with a fresh result. A user can fail, see the solution, toggle, solve it, and gain rating plus a "solved" mark. | `:726` | Code reading. | Don't reset the recorded result on re-run. Apply the toggle from the next puzzle. |
| B15 | **"Reset everything" doesn't hold when sync is on.** Merging never deletes anything, so another device with older data restores everything at its next sync. | `:835`, `mergeState` `:849` | Code reading. | Store a `resetAt` timestamp and drop older data when merging. |
| B16 | **A lesson can be marked complete without doing it.** "Continue" marks the current part done whether or not the quiz, drill or find exercise was solved, so plan tasks can be ticked by clicking through. | `:786` | Code reading. | Mark interactive parts done only through their `done()` callback. Label skipping clearly ("Skip for now"). |
| B17 | **The endgame drill's goal doesn't match its prompt.** `eg-minor` part 2 says "Win the d6 pawn or promote within 50 moves", but it only checks for promotion, so winning the pawn does nothing. | Data; drill check `:816` | Code and data reading. | Add a `winpawn` check on d6, or reword the prompt. |
| B18 | **Search ignores accents and apostrophes.** "grunfeld", "reti" and "kings indian" all return **No matches** (the data says Grünfeld, Réti, King’s). | `:924` | **Confirmed in browser.** | Normalise both sides: strip accents (`normalize('NFD')`), remove punctuation, fold case. Add synonyms (Spanish ↔ Ruy Lopez, KID, QGD, Najdorf). |
| B19 | **The session summary's rating change leaves out the first puzzle.** The starting rating is captured *after* the first puzzle's update. | `:745` | Code reading. | Capture the starting rating before applying the update. |
| B20 | **Review schedule copy doesn't match the code.** The text says puzzles return "after 1, 3, 7 and 21 days"; the code uses 12 hours, then 3, 7 and 21 days. | `:719` vs `:744` | Code reading. | Align them (the code is reasonable; fix the copy). |
| B21 | **"Name the variation" can show two identical answers.** With duplicate ECO names (308 names appear more than once), one copy is marked right and its twin wrong. | `:977–978` | Code and data reading. | Remove options with duplicate labels. Add the move order to the label when names clash. |
| B22 | **"Solved first try" isn't first try.** Each attempt overwrites `ok`, so a puzzle failed once and solved later in review counts as solved first try. Set tiles say "0/40" but count attempts, not solves. | `:743`, `:715`, `:828` | Code reading. | Keep the first result separately (`first: ok`). Label the tiles "attempted". |
| B23 | **Lesson explanation error.** "Pawn on c4, Black to move, king on f6: can Black catch it?" says "Ke6/Ke5 enters the square". The king is *already inside* the square c4–c8–g8–g4. | Lesson `eg-square` quiz 2 | Content review. | "Yes – f6 is already inside the square c4–c8–g8–g4." |

### P2: UX, mobile, accessibility, technical

| # | Issue | Where | Suggested fix |
|---|---|---|---|
| B24 | **Android back gesture and browser Back exit the app.** There is no history routing, and refreshing always returns to Home and loses the current puzzle or line. | `go` `:621` | Hash routes (`#/tactics/fork`, `#/opening/w-ital-1/drill`) plus a `popstate` handler. Keep the current puzzle ID in the URL. |
| B25 | **On phones, the main button after a wrong move is under the bottom nav.** "Try again" appears below Hint/Show solution and is partly covered (screenshot 07). | Layout `:728–729`, `:113` | Put feedback and the primary action in a sticky bar above the nav, or overlay a compact verdict on the board. |
| B26 | **Swiping on the board doesn't scroll the page.** `touch-action:none` covers the whole board, which is full width on phones, so to scroll down to the coach panel the user has to find the 14px margin. | `:63` | Use `touch-action: pan-y` until a piece is touched, then lock while dragging. Or keep the feedback visible without scrolling. |
| B27 | **The engine blocks the UI.** Every "Checking why…", find-the-move check, endgame drill reply and engine hint runs a 550–1,500 ms synchronous search on the main thread. The transposition table can grow to 400k entries (tens of MB on low-end phones). | `Engine.search` `:261–262`, `think` `:563` | Move the search to a Web Worker (ideally Stockfish WASM). Cap the table at about 64k entries. |
| B28 | **No way to move pieces without drag or tap on mobile.** The type-a-move box is hidden on touch devices, and board squares aren't keyboard-focusable on any device, so screen-reader and keyboard users can't play on mobile. | `:122`, board `:518` | Keep the input as an optional "Type move" toggle. Add arrow-key square focus with Enter/Space to select and move. |
| B29 | **Drag can leave a stuck "ghost" piece.** There is no `pointercancel` handler, so if the system cancels the touch (a gesture, a notification, multi-touch) the floating piece stays on screen and the next drag creates another. | `:524`, `:551–555` | Handle `pointercancel` like pointer-up without a move. Use `setPointerCapture`. |
| B30 | **The promotion picker can't be cancelled.** | `:557` | Tap outside or press Esc to cancel. Add a ✕. |
| B31 | **Event listeners leak.** Several screens replace `window._board` without `destroy()` (featPage, famPage, nameQuiz, nameQuizHard). `puzzleScreen` adds a keydown listener without removing the previous one when entered from featPage → Back, so one press of **H** fires two hints and jumps straight to the full arrow. | `:705`, `:774`, `:940`, `:948`, `:972` | Route every screen change through one teardown function. |
| B32 | **Colour contrast fails WCAG AA in several places.** Dark mode: white text on brass buttons ("Finish session", "Mark game played and reviewed") **2.05:1**. Light mode: brass tags (Carried, rating tag) 3.23:1, brass links on the background 3.62:1, white on brass buttons 4.10:1. Board coordinates 2.5:1 (light) and 2.9:1 (dark), at about 9px. | CSS `:6–9`, `:34`, `:45`, `:72–73` | Use dark ink text on brass in dark mode. Darken light-mode brass to about #8a5d00. Make coordinates bigger and bolder. |
| B33 | **Focus and screen-reader gaps.** After navigation, focus isn't moved to the new heading. Nav buttons have no `aria-current`. The Openings tabs use `aria-pressed` instead of the tab roles. The modal doesn't trap Tab. The coach panel has `aria-live` in puzzles but not in the opening trainer. | `:621`, `:919`, `:863`, `:666` | Standard fixes for each. |
| B34 | **The PWA serves the old version after every deploy.** The service worker is cache-first with background refresh and never prompts for an update. It also caches every cross-origin GET indefinitely. | `sw.js:4` | Network-first for `index.html` with a cache fallback. Show an "Update available – reload" toast. Version the cache when content changes. |
| B35 | **Manifest problems.** `"purpose":"any maskable"` on the same icon gets cropped in "any" contexts. `"orientation":"portrait"` locks tablets and desktop installs, where the two-column layout is best. | `manifest.webmanifest` | Provide separate `any` and `maskable` icons. Remove the orientation lock. |
| B36 | **The "Daily routine: Mon/Wed/Fri…" copy is misleading.** Sessions are sequential and not tied to the calendar, so starting on a Thursday gives "Tactics + study". | `:648` | Say "Session 1, 3, 5: tactics + study…", or actually map sessions to weekdays. |
| B37 | **The welcome card promises sync that doesn't exist in the installed app.** It says progress syncs "when you use it from claude.ai", which is confusing for PWA users, who only have local storage. | `:631`, README | Show sync copy only when cloud sync is active. Otherwise suggest Link save file or Export. |
| B38 | **Carried-over tasks pile up with no limit.** Ending sessions early repeatedly stacks study tasks on top of new ones. | `:609–610` | Cap carry-overs at 2 and drop the oldest, or offer "Skip this task". |
| B39 | **Novices get puzzles that are too hard.** The rating floor is 400 but the rated pool starts at 1001 (only 300 puzzles under 1200). Everyone starts at 1500, so a novice faces about 1500 puzzles on day 1. | `blank()` `:490`, data | Add a placement step or start-rating choice. Add puzzles rated 600–1000 for the beginner course. |
| B40 | **"Check line" with no moves says "Correct so far".** | Calculation mode `:758–763` | Show "Play your line on the board first." |
| B41 | **Lesson "find" exercises can't be retried after showing the answer.** The board stays locked with the answer arrow. | `:805` | Add "Try again from the start". |

### P3: polish

- **Gendered copy:** "his" appears 20 times ("what did *his* move change?", "find *his* strongest answer", "if it were *his* move"). Use "your opponent's" or "their".
- **"What's new" dialog** joins its bullets with " · " into one paragraph. Use a list.
- **The tactics intro says "About 4,000 real puzzles";** the sets hold 4,251, plus 820 opening puzzles.
- **The puzzle rating shows 1500 before any puzzle is played,** which looks like real data. Show "–" or "Unrated (play 10 to calibrate)".
- **`PR.lastExport` is saved but never used.** The copy says "export a backup now and then", but nothing ever reminds the user.
- **Two "Coming soon" courses sit at the top of Home** on every visit (screenshots 01–02). On phones they and the welcome card fill the whole first screen, and only two tasks are visible.
- **The lesson step pager shows bare numbers 1–6.** Use icons or labels (Read · Demo · Quiz · Drill).
- **The rating chart has no dates or axis,** and shows only the last 400 points (`save` trims to 400 while `result` allows 2,000).
- **Repertoire tiles show only the first 8 plies,** with no way to see the full line before drilling.
- **`nameQuiz` shuffles with `sort(() => Math.random() - .5)`,** which is biased. Use Fisher–Yates.
- **README and copy mention "365Chess"** as the organising model. Fine, but don't use other brands' names in the UI.

---

## 3. Interview: chess grandmaster (simulated)

**Persona:** "GM R.", FIDE 2550, coaches club players rated 1400–2100 online. Uses chess.com and Lichess daily. Was asked to use the app for a week as if they were the student, then review it as a coach.

### What they liked
> "The session idea is right. Most of my students don't lack resources, they lack a routine. 'Do today's three things' beats a menu of 50 tools."

> "Showing the refutation of a wrong puzzle move is exactly what I do in lessons. Keep that."

> "The thinking-routine lesson is the best page in the app. Blunder-check, checks/captures/threats – that's 80% of the rating gap between 1600 and 2000."

> "Accepting good alternatives in the opening trainer – 'that's fine, but your repertoire plays X' – very good. Most trainers punish good moves."

### What concerns them
1. **"The coach must never lie."** "If it tells a student that Nxc6 bxc6 'wins your knight', the student stops trusting it, and the coach is the product. Same with the plan exercises: if the student plays Qb3 in the Carlsbad and the app says they lose material, that's simply wrong." → B6, B7.
2. **"The engine is too weak to judge."** "A home-made alpha-beta searching half a second will misjudge quiet positions and sacrifices. Use Stockfish, in a worker. Then you can show an evaluation, let them analyse after a puzzle, and check your lesson positions." → B8, B27.
3. **"Where are their games?"** "Improvement comes from *their* mistakes. 'Mark game played and reviewed' is an honour system and gives you no data. Pull their games from the chess.com and Lichess public APIs, show where they left the repertoire, and turn their blunders into puzzles."
4. **"The repertoire has holes club players will find in week one."**
   - *Caro-Kann:* no Fantasy (3.f3), no 2.c4 (Accelerated Panov), no 2.Nc3/2.d3 King's Indian Attack set-ups. All are common online below 2000.
   - *vs 1.d4:* nothing against the Trompowsky, the Jobava London (Nc3+Bf4), the Veresov, or the Blackmar-Diemer.
   - *Alapin:* 2...Nc6, 2...g6, 2...Qa5 and 2...e5 aren't covered.
   - *1.e4 e5 2.Nf3 Nc6 3.Bc4:* 3...Nd4 (the Blackburne Shilling) is taught as *Black's* trap, but the student is White there and should learn to punish it.
   - *Other replies:* no Alekhine's, Owen's, Nimzowitsch (1...Nc6) or St. George; the Modern is only partly covered by the 150 Attack line.
5. **"Traps should match the repertoire."** "As Black the student plays the Caro-Kann and the QGD, yet the app teaches them to spring the Blackburne Shilling, Noah's Ark, Englund and Lasker traps, which come from openings they'll never play. Teach each trap from the side they'll actually meet it on."
6. **"Every move needs a reason."** "In 25 of the 26 repertoire lines some of the student's moves have no note at all (the Panov line explains 2 of 10). And the 3,865-line encyclopedia has *zero* explanations. Rote-learning named variations at 1600 is close to useless. It contradicts your own 'plans, not memorisation' line."
7. **"Endgames are under-scheduled."** "None of the six endgame puzzle sets appears in the 24 weeks. Your week 23 checkpoint is 'convert won positions cleanly', but there's no tool to practise converting. Let them play won positions out against the engine." Missing endgame topics: Vancura, rook vs pawn, queen vs rook basics, practical rook endings (rook + pawn vs rook with pawns on both wings), opposite-coloured bishops, and king-and-pawn races with counting.
8. **"Calculation needs more than puzzles."** "Calculation mode is good, so put it in the plan. Add blindfold and visualisation drills, guess-the-move through annotated master games (you have only two model games), and longer find-the-plan positions."
9. **"Be careful with the ratings."** "Lichess puzzle ratings run 300–400 points above chess.com rapid. 'Puzzle rating 2000+' and 'Rapid ~2000' are different things. Say which site, and track their actual rapid rating if they connect an account. And 400 points in 24 weeks is ambitious; frame it honestly."
10. **"Spaced repetition should forget."** "If they fail a line it should drop a level, not stay at 3/3." → B13.

### The grandmaster's top requests
1. Stockfish-based feedback, plus an analysis board after every puzzle and line.
2. Game import → personal mistakes become puzzles and opening holes become drills.
3. A repertoire tree view with opponent move frequencies by rating band (Lichess opening explorer), coverage %, and a note on every move.
4. Traps and sidelines that match the repertoire.
5. Endgame puzzle sets in the plan, plus "play this position out" drills.
6. Sparring: start from the end of a repertoire line and play the middlegame against the engine at a chosen strength.
7. Honest expectations and platform-specific rating targets.

---

## 4. Interview: novice player (simulated)

**Persona:** "Sam", 31, learned the rules 6 months ago, about 850 rapid on chess.com, plays on their phone during the commute. Has done some chess.com lessons. Was asked to install the PWA and use it for three days.

### What they liked
> "Opening it and seeing 'here are your 3 things for today' is great. I don't have to decide."

> "When I got a puzzle wrong it showed me the move that beats mine. That made sense – most apps just say 'incorrect'."

> "The board's clean and the sounds are nice."

### Where they struggled
1. **"This isn't for me – and it tells me so."** "The first thing I see is 'Road to 1600 – Coming soon' greyed out. Then I'm on 'Road to 2000'. The puzzles are way too hard – I failed the first five." → B39. The pool starts at rating 1001 and Sam starts at 1500.
2. **"I got stuck and had to close the app."** "I got a puzzle wrong, pressed Show solution, and nothing happened. The buttons didn't do anything." → B1. **This is the moment a novice quits for good.**
3. **"The words."** "Zwischenzug, Carlsbad, Lucena, x-ray, prophylaxis, 'Giuoco Piano'... and the moves are written like 'Nbd2-f1-g3'. I don't know what half of it means." Sam needs tap-to-define terms and a notation primer.
4. **"Too many choices."** "Tactics has like 60 tiles. Openings has 3,865 openings. I don't know where to tap." The library screens fight the "just do today" promise.
5. **"The feedback confused me."** "It said 'winning your knight', but it was just a trade?" (B6). "And I don't get *why* my move was bad from an arrow. Can it play the reply out so I can see what happens?"
6. **"Hints felt like a punishment."** "The first hint already counts as a fail and puts the puzzle in review. I just wanted a nudge." Sam wants steps: theme → which piece → which square → the move.
7. **"My phone back button closed the app."** → B24. "And after a wrong move I had to scroll to find 'Try again' – it was hiding under the menu." → B25. "Scrolling on the board didn't work either." → B26.
8. **"No reason to come back tomorrow."** "No streak, no reminder, no 'nice job'. I forgot about it on day 3."
9. **"I want to play here."** "It sends me to chess.com to play. Can't I play a bot at my level in the app?"
10. **"What does 1500 mean?"** "It says my rating is 1500 before I've done anything. Is that good?"

### The novice's top requests
1. A beginner course with a placement test ("Where should I start?").
2. Never get stuck: always a working Next/Continue button.
3. Plain-language feedback that plays out the punishing line.
4. Step-by-step hints and an unrated "practice" mode.
5. A glossary: tap any term or move for a short explanation.
6. Streaks, a daily goal, reminders and small celebrations.
7. Play bots at their level inside the app.
8. Fewer choices on screen, with one big "Continue today's session" button.

---

## 5. Product and design synthesis

### 5.1 Home and session flow
- **Lead with one primary action.** Put a large "Continue: 10 rated puzzles (3/10)" button at the top. Move the course picker to Settings or a one-time onboarding step. Collapse the 24-week timeline into a "View the road" drawer.
- **Onboarding.** Three questions: rating and site, available time per session, goal. Then an optional 10-puzzle placement test that sets the starting puzzle rating and suggests the course and start week. Replace the "Jump to week" control buried at the bottom of Home.
- **Map sessions to the calendar or drop the weekday copy** (B36). Let users choose 3, 5 or 7 sessions per week and stretch the plan to fit.
- **Make "End session" and carry-over predictable** (B38): show at most 2 carried tasks, plus a "Skip" option.
- **Celebrations:** a session-complete screen with streak, rating change and "what you learned today" (the themes and lines covered), and a weekly checkpoint review ("Did you hit Rapid ~1650? Connect your account to check automatically.").

### 5.2 Puzzles
- **Fix B1/B2 first.**
- **Feedback rewrite:** (1) a verdict, (2) the refutation *played out* (2–4 plies with Back/Forward), (3) one line on why, in plain language, tied to the theme ("Your queen was undefended – a hanging piece").
- **Graduated hints:** theme → piece → target square → move. Only steps 3–4 count as a miss.
- **After every puzzle:** "Analyse" (free board plus engine evaluation), "Copy FEN", and "Open on Lichess" (the puzzles come from the Lichess open database, so link the source ID).
- **Practice vs rated:** offer an unrated mode for novices. Show the rating at stake in rated mode (+8 / −12).
- **Library information architecture:** group the 54 theme tiles into collapsible sections with a "Recommended for you" row (weakest themes from progress data) and a search box.
- **Calculation mode:** schedule it in the plan (e.g. weeks 12+ for mate-in-3 and sacrifices) instead of leaving it a hidden toggle.

### 5.3 Openings
- **Fix B3, B4, B5, B10, B11, B13, B18.**
- **Repertoire tree view:** show the repertoire as a branching tree with coverage, frequency by rating band, and mastery per branch. Let users choose between options (e.g. Caro-Kann or Sicilian as Black) instead of a fixed set.
- **Notes on every user move** in the 26 lines, plus "why not X" for the two or three most common wrong moves at each step.
- **Make the encyclopedia a reference first:** browse, recognise, "what's the idea". Limit drills to about 10 plies, and offer them only for families with idea text.
- **Traps:** re-tag each trap from the side the user will actually meet it on (see §3, concern 5).
- **End-of-line handoff:** "Play this position against the engine" (sparring), "See model games", "Related puzzles".

### 5.4 Lessons
- **Fix B7, B16, B17, B23.**
- **Show part types in the pager** (Read · Demo · Find · Quiz · Drill) and state the goal of each lesson at the top ("By the end you can hold the Philidor draw").
- **Demos:** add autoplay, move list and keyboard arrows. Mark key moments with arrows and highlighted squares from the data, not just captions.
- **Endgame drills:** add an "Undo last move" (practice mode, unscored) and a "Show the technique" demo before each drill.
- **More model games, annotated,** with "guess the move" mode.

### 5.5 Progress and settings
- **Fix B9, B19, B22.**
- **Rating chart** with dates and hover. Overlay the user's real chess.com or Lichess rating once accounts are connected.
- **Weakness radar:** worst 5 themes by success rate (needs at least 10 attempts), with a "Train now" button for each.
- **A dedicated Settings page** reached from the nav or a gear icon: sound, auto-advance, calculation mode, board theme, piece set, coordinates on/off, animation speed, reduced motion, language.
- **Backup nudge** 14 days after the last export when not synced (use `lastExport`).
- **Make "Reset everything" sync-safe (B15) and style it as destructive** (red, two-step).

### 5.6 Board and visual design
- **Piece set.** The Unicode glyphs depend on each platform's fonts. They render acceptably on Windows/Edge but differ on iOS, Android and Linux (the bishop's cross, thin outlines). Ship an SVG piece set with a clear licence. This also gives consistent sizing.
- **Board themes** (the current blue-grey plus green, brown and high-contrast), with larger coordinates (B32).
- **Show legal-move dots on hover or press** for novices (they exist but are subtle at 28% opacity). Add an evaluation bar in analysis mode.
- **Arrows.** Green is used for both "your move" in learn mode and "hint", and red for refutations. Add a legend the first time each appears.
- **Typography.** Bricolage plus Literata reads well. Coach text in serif at 16px is good. On mobile, `h1` at 1.5rem plus the "Week 1" display at 3rem pushes tasks below the fold, so shrink the display or move it into a header chip.

### 5.7 Navigation and mobile
- **Fix B24, B25, B26, B29, B30.**
- **Add icons to the bottom nav** (it is text-only at 0.74rem; the unused `.lg/.sm` classes suggest this was planned).
- **Sticky action bar on board screens:** verdict, plus Hint / Solution / Next within thumb reach, above the nav.
- **Haptics on mobile** for correct and incorrect moves (optional).
- **Landscape and tablet:** remove the portrait lock (B35) and use the two-column layout.

### 5.8 Accessibility
- **Fix B28, B32, B33.**
- **Board announcements:** announce "Knight f3 to e5, check" for opponent moves through the live region. Add a "Read board" button that reads the position (`describe()` already exists).
- **Never rely on colour alone:** the coach states use colour plus a heading ("Not the move"), which is good. Keep that pattern for tags.

### 5.9 Copy and voice
- Use gender-neutral wording (P3), a glossary for jargon, and no promises that don't apply on the current platform (B37).
- Name the rating platform in checkpoints ("Rapid ~1650 on chess.com").
- Stop claiming the user lost material unless the engine confirms it (B6, B7).

### 5.10 Technical and platform
- **Engine:** Stockfish WASM in a Web Worker (B27), with limited strength for sparring and full strength for judging.
- **Routing:** hash router (B24).
- **Data:** about 1.15 MB of inline JSON (puzzles 574 KB, encyclopedia 469 KB) is parsed on every load. Lazy-load the encyclopedia and opening puzzles when the Openings → All tab opens. Precompute families.
- **Service worker:** network-first for HTML plus an update toast (B34).
- **Content QA in CI:** turn the validation script from this review into an automated check. It should replay every line, puzzle and lesson position; flag over-specified notation; and compare find-the-move answers against Stockfish at depth ≥ 20.
- **Accounts:** sync currently works only inside claude.ai. For a standalone PWA, add an optional account (or Lichess OAuth) so progress is safe beyond local storage.
- **Analytics (privacy-respecting):** session start/complete, task completions, puzzle success by theme, crash and error rate, back-button exits.

---

## 6. Prioritised roadmap

### Now (1–2 weeks): stop the bleeding
1. B1/B2: puzzle Show solution and Hint after a wrong move.
2. B3: fix `w-alapin-3` and make the notation parser tolerant.
3. B4/B5: a Next button in queues, and an honest practice summary.
4. B6/B7: feedback wording (no false "winning your…" or "you lose material"); lesson plan exercises stop using engine refutation.
5. B9, B10, B11, B12, B13: progress and plan correctness, with migrations.
6. B18: search normalisation.
7. B24/B25: back-button routing; sticky action bar on mobile.
8. B32: contrast fixes.
9. Add the content validation script to CI.

### Next (1–2 months): trust and usability
- Stockfish worker; feedback that plays out the refutation; analysis board.
- Onboarding with a placement test; unrated practice mode; graduated hints.
- Endgame puzzle sets in the plan; "play it out" conversion drills; calculation mode scheduled.
- Notes on every repertoire move; traps re-aligned; repertoire sideline additions (Fantasy, 2.c4, Trompowsky, Jobava London, Alapin sidelines).
- Streaks, reminders, celebrations; Settings page; SVG piece set and board themes.
- Accessibility pass (keyboard moves, live announcements, focus management).

### Later (quarter+): differentiation
- Game import and analysis (chess.com and Lichess) → personal puzzles and opening-hole drills; automatic checkpoint tracking.
- The **Road to 1600** beginner course (rules refresher, notation primer, basic mates, opening principles, puzzles rated 600–1200).
- A repertoire builder with frequencies by rating band; sparring from repertoire positions.
- Optional accounts and cross-platform sync outside claude.ai.
- The **Road to 2400** course.

### Success metrics
- Crash-free sessions ≥ 99.5% (today, the B1/B3 paths fail every time they are hit).
- Session completion rate (sessions started → "Finish session").
- D7 and D30 retention, and streak length.
- Puzzle success rate by theme over time; review-queue clearance.
- For connected accounts: change in real rapid rating at weeks 4, 12 and 24 against the checkpoints.

---

## Appendix A: validation results

| Check | Result |
|---|---|
| Repertoire lines (26) and traps (12) replayed | 1 broken: `w-alapin-3` ply 15 "Nge7" (should be "Ne7") |
| Lines whose user moves lack notes | 25 of 26 repertoire lines (only `w-ital-1` is fully annotated); all 12 traps |
| Alternative-move tables (26) | All legal (2 entries unreachable because of the broken line) |
| Plan references (lines, lessons, sets) | All resolve; `eg-mates` and `eg-rook` are each scheduled twice |
| Tactics themes never scheduled | advancedPawn, all 6 endgame sets; plus 12 mating themes in weeks 21–22 (B12) |
| Lessons (20): quizzes, demos, find positions, drills | All legal; 12 of 24 find positions have an engine top move outside the accepted list |
| Puzzles (5,071 incl. 820 opening puzzles) | All solutions legal; themed sets correctly sorted easy → hard (about 1100 → 2250) |
| Rated pool (2,286) | Ratings 1001–2500, median 1769; 300 below 1200 |
| Encyclopedia (3,865 lines) | All legal; 308 duplicate names; 266 duplicate code+name keys (799 rows) |
| Quiz openings (49) | All legal; 6 prefix pairs (e.g. Italian Game vs Evans Gambit) can feel ambiguous |

## Appendix B: screenshots

Captured in headless Edge during this review and saved in the session scratchpad (not in the project): home (desktop, mobile, dark), tactics, puzzle before and after a wrong move, the stuck "Show solution" state, opening learn mode, the frozen Alapin line, lessons, the Lucena drill, progress showing 29/26, and the opening explorer.
