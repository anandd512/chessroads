# The improvement loop: why chessroads learns from your games

**Date:** 10 Dec 2026 · **Version:** APP_VERSION 3.5 (on the website and in the iPhone and iPad app)
**What this covers:** three capabilities added in 3.4 (importing your games, the repertoire check, and measured checkpoints with a skill profile), what 3.5 added to them (mistakes named by motif, time use from the clock, and the same screens in the app), why they were chosen, and how they work.
**Background:** [CHESSCOM_ANALYSIS.md](CHESSCOM_ANALYSIS.md) (the analysis these came from) and [PRODUCT_REVIEW.md](PRODUCT_REVIEW.md).

---

## Where this started

I play most of my chess on Chess.com, and I think it's one of the best-made consumer products around. It serves very different people (a beginner's first game, a titled player's prep, a parent setting up a child's account, a fan watching a world-class event) in one clean interface. A feature you don't need never gets in your way, and the one you do need is easy to find.

As a Diamond member I had every tool it offers: unlimited Game Review, lessons, puzzles and insights. I played a lot of games and solved a lot of puzzles. My rating still settled into a plateau.

Most improving players will recognise the reason. The tools are excellent one at a time. What I was missing was the thread between them. Nothing turned last night's mistakes into today's practice. Nothing checked whether the opening I had studied was the one I actually played. And my rating was the only signal for whether any of it was working. chessroads already gives you a plan for what to do each day. These three capabilities connect that plan to the games you play, wherever you play them.

## The rule for choosing

A capability had to pass two tests:
1. **It fills a real gap in my own improvement**, not a "nice to have" in a feature list.
2. **It builds on something chessroads already does well**: the daily plan, the review queue, the explained repertoire, the endgame drills, and Stockfish running in the browser.

Many good ideas failed the second test: coach marketplaces, live events, matchmaking and fair-play tools. Those belong to platforms where people play. chessroads is a training companion, so it should make the time you spend playing elsewhere count for more.

## 1. Your games become your training

**The gap.** Game Review is excellent at showing what went wrong in one game. When you close it, that knowledge is gone. The same kind of mistake comes back three games later, and you have no practice built around it.

**What chessroads already had.** A review queue that brings missed puzzles back after about 12 hours, then 3, 7 and 21 days. Stockfish in the browser. A thinking routine lesson and weekly tactics themes.

**What it does now.**
- **Link your games.** Enter your Chess.com or Lichess username (public game data, no password), or paste PGN from any site or an over-the-board game.
- **Every game is analysed in your browser.** Stockfish looks at each position for about 140 ms. A mistake is a move that cost at least 1.5 pawns, unless the game was already lost or still clearly won. A blunder costs 3 pawns or more.
- **Your costliest mistakes become puzzles.** Up to three per game, using the same format as the 4,000 Lichess puzzles. They go straight into your review queue, so the positions you got wrong in real games are the ones you practise. Each one says where it came from ("From your game vs …, here you played 8.Nbd2") and accepts any move Stockfish rates as nearly as strong as its own.
- **A diagnosis, not just a list.** Each mistake gets a kind: material left hanging, a missed tactic, an allowed or missed mate, endgame technique, opening, or a positional mistake. The Your games screen names your biggest leak across your last ten games and links straight to the practice for it.
- **The plan reacts.** Importing a game you played today completes the day's "play and review" task, which used to rely on you ticking a box.

- **Mistakes named by motif (3.5).** Each mistake is checked for the pattern behind it: a fork, pin, skewer, discovered attack, back-rank or smothered mate, or mate in one, either one you missed (in Stockfish's move) or one you allowed (in your opponent's best reply). The diagnosis then reads "Missed forks" or "Allowed back-rank mate" and links to that exact puzzle theme, and personal puzzles carry the motif as their theme.
- **How you use your clock (3.5).** Both sites include the clock after every move. chessroads works out the time you spend per move, how many mistakes came in time trouble (under a tenth of the base time left) or in under five seconds with time to spare, how much of your clock the first ten moves take, and games lost on time. It then gives one tip: bank time with your repertoire, slow down on sharp moves, or keep a reserve.

**What success looks like.** The same kind of mistake shows up less often in later games, and you solve your personal puzzles on the first try more often.

## 2. Your repertoire meets your real games

**The gap.** An opening repertoire you study is a promise you make to yourself. Without a check against the games you actually play, you don't know whether you keep it, or where it breaks.

**What chessroads already had.** A 26-line repertoire with a reason for every move, learn and drill modes, and spaced repetition with three clean drills to master a line. Plus an encyclopedia of 3,865 named lines.

**What it does now.**
- Every imported game is matched against your repertoire lines, with no engine needed.
- **You left your line:** "You left your Italian Game line at move 7: 7.Bg5 instead of Re1." If you had learned that line, it comes back for drilling now, with one mastery level less. That's the same rule a failed drill already uses.
- **Your opponent left your book:** when opponents keep playing a sideline your repertoire doesn't cover, chessroads finds the matching line in the encyclopedia and offers to teach it, from your side.
- **How far your preparation holds:** the move where you usually leave your repertoire in real games, and how it changes over time.

**What success looks like.** The move where you leave your preparation gets later week by week, and repertoire drills go to the lines you actually get wrong.

## 3. Checkpoints you can see, and a skill profile beyond rating

**The gap.** Rating is a noisy, lagging and sometimes stressful measure. A plateau can hide real progress in one area and a leak in another, and it doesn't tell you what to work on next.

**What chessroads already had.** A 24-week plan where every week ends in a checkpoint, such as "Hold the Philidor draw", "No one-move blunders all week" or "Puzzle rating up 75". Until 3.4 these were just text on the Today screen.

**What it does now.**
- **Every checkpoint is measured,** from what chessroads already knows (drills passed, lines learned or mastered, lessons, puzzle accuracy and rating) or, for checkpoints about real play, from imported games: blunders per game this week, one-move blunders, rapid rating, staying in book in the Caro-Kann, and converting positions where you were clearly better.
- **Passing is remembered,** and each checkpoint shows what's left and a button to the practice that closes the gap.
- **A missed checkpoint stays open.** It stays on Today the following week until you meet it, so the plan doesn't move on without it.
- **Skill profile.** The Progress screen shows four areas, each with its trend: tactics (puzzle rating, strongest and weakest theme), openings (lines mastered, how far your repertoire holds in real games), endgames (drills passed against Stockfish), and your games (blunders per game, converting won positions).

**What success looks like.** More players pass each week's checkpoint, and you can see a skill rising even in a week when your rating is flat.

## How it fits together

```
play anywhere ──► import ──► Stockfish in your browser
                                  │
            ┌─────────────────────┼──────────────────────┐
            ▼                     ▼                      ▼
   personal puzzles        repertoire check       measured checkpoints
   in the review queue     (drill what broke)     and skill profile
            └─────────────────────┼──────────────────────┘
                                  ▼
                     tomorrow's session in the plan
```

## What I chose not to do

- **No server-side analysis.** Everything runs in your browser, like the rest of chessroads. No new backend, no cost per game, and nothing about your games leaves your device unless you sign in to sync.
- **No passwords or OAuth.** Both sites publish public game data. Linking is just a username, and PGN paste covers everything else, including over-the-board games.
- **No automatic plan rewrites.** The plan still decides what comes next. Your games change *which* positions and lines you practise, and a missed checkpoint stays visible, but the session structure stays the same, on the web and in the app.
- **Bounded by design.** At most 12 new games per import, 60 game summaries and 200 personal puzzles are kept, so progress stays small enough to sync quickly.

## Data and code

| Piece | Where |
|---|---|
| Linked account, game summaries, personal puzzles, passed checkpoints | `PR.imp`, `PR.ig`, `PR.mine`, `PR.cp` in the progress document. Merged across devices by `mergeState()` in `index.html` and `mobile/src/lib/progress.ts`, which must stay identical (`mobile/tests/parity.mjs` checks this, including the new fields). |
| Import, PGN and clock parsing, analysis, mistake kinds, motifs, time use, repertoire check, Your games screen | Website: `index.html`, section `// ---- your games …`; the pure part sits between `// ---- game analysis core` and `// ---- end of game analysis core` (`parsePgnGames`, `pgnClocks`, `opCheck`, `motifOf`, `mistakeCat`, `timeStats`, `gameFindings`). App: `mobile/src/lib/gamecore.ts` (the same core), `mobile/src/lib/games.ts` and `mobile/src/app/games.tsx` |
| Personal puzzles in the puzzle screen | `registerMine()` adds them to `PUZ` and `SETS.mine`; `puzzleScreen` accepts equally strong moves for them |
| Checkpoints and skill profile | `index.html`, section `// ---- checkpoints and skill profile` (`CP_CHECK`, one per PLAN week; `cpStatus`, `skillProfile`) |
| Network access | The page's Content-Security-Policy allows `https://api.chess.com` and `https://lichess.org`; [privacy.html](privacy.html) explains what is fetched and saved |

**In the iPhone and iPad app (3.5).** The app has the same Your games screen, personal puzzles, measured checkpoints on Today and skill profile on Progress, and Stockfish runs on the device. Its analysis core (`mobile/src/lib/gamecore.ts`) is a line-for-line port of the website's; `mobile/tests/parity.mjs` runs both on the same games, evaluations and clocks, and checks they agree on parsing, the repertoire check, motifs, time use and every finding.

## What's next

- A beginner road, so this loop works below 1000 too.
- Motifs for slower patterns (trapped pieces, overloaded defenders) and per-phase time advice.
