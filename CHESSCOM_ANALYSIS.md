# Chess.com: competitor analysis

**Date:** 9 Dec 2026
**Lens:** lead product manager, outside-in (no access to Chess.com's internal data)
**Basis:** the public product, Chess.com's 2026 update posts, its membership pages, and user reviews (sources at the end)
**Status:** analysis only. None of the scenarios in section 6 is built in chessroads. Section 9 lists the ones that fit chessroads and where they would live in this repo.
**Shareable version:** the same analysis as a web page: https://claude.ai/artifact/X9NaF6DsyTP888JrTaKm1q (private until shared)

> Figures marked ~ are approximate. Check them against the sources before quoting.

---

## 1. Executive summary

Chess.com has won the market for *where you play chess online*. Its advantages compound:
- **Liquidity:** the biggest player pool (~200M registered members) gives the fastest matchmaking at every rating.
- **Content and events:** it owns elite events and brands (Champions Chess Tour, Titled Tuesday, Chessable, ChessKid).
- **Fair play:** a large anti-cheating operation that is hard to copy.

Its weak spot is **improvement**. Chess.com is excellent at helping you play and good at reviewing a single game. It is weak at answering the question most paying members have: *"What should I do every day to get better, and is it working?"* The tools exist (Game Review, Insights, Puzzles, Lessons, Courses, Coach), but they sit side by side instead of forming a loop. That gap is the largest product opportunity, and AI now makes it cheaper to close.

## 2. Business snapshot

| Area | What it looks like |
|---|---|
| Model | Freemium with ads, plus subscriptions: Gold (~$50/yr), Platinum (~$80/yr), Diamond (~$120/yr), Friends & Family for six (~$200/yr). Regional pricing. |
| Paywall levers | Ads; Game Review limits on the free tier; unlimited lessons (Gold), unlimited review (Platinum), move explanations and advanced stats (Diamond). |
| Portfolio | Chess.com, ChessKid (children and schools), Chessable (courses, now part of "Courses"), Play Magnus Group assets (the tour, broadcast rights). |
| Moats | Liquidity, brand, elite events and creators, fair-play data and team, content library. |
| Main competitor | Lichess: free, open source, no ads, strong analysis. It competes on price and trust rather than features. |

**2026 direction, from Chess.com's own update posts:**
- **April:** Opening Repertoires in Courses and Chessable; home-screen widgets.
- **October:** openings revamp in Game Review; local club finder; stats on LinkedIn.
- **December:** a friends activity feed; multiple premoves on iOS.
- **Promised in January:** upgraded bots and more features for improvers.

The pattern: social reach, retention and improvement features layered on top of play.

## 3. Users and jobs to be done

| Segment | Job | Served today |
|---|---|---|
| Casual players | "Give me a fun game now." | Excellent |
| Improvers (≈800–1800), the paying core | "Help me get better and show me progress." | Partly: tools exist, the loop doesn't |
| Competitive and titled players | "Fair, strong events; preparation." | Mostly: good events, cheating anxiety persists |
| Kids, parents, schools | "Safe, structured learning." | Good: ChessKid, a separate brand |
| Fans and spectators | "Watch top chess and follow the stories." | Strong, depends on streamers |
| Coaches and clubs | "Teach, assign, track students; run events." | Thin |
| Over-the-board and returning players | "Prepare for real-board play." | Weak |

## 4. Product surface

**Play (best in class).** Liquidity, every time control, Daily (correspondence) chess, variants and bots.
- Matchmaking uses rating alone.
- New players are often crushed at their starting rating.
- Losing streaks and instant re-queues (tilt) go unmanaged.

**Review (strong, engine-led).** Game Review's move labels (Brilliant, Blunder and so on) and coach voice are polished and emotionally engaging.
- Feedback is mostly *what the engine prefers*, not *which thinking habit failed*.
- Review is one game at a time; patterns across games sit in Insights, which describes rather than prescribes.

**Train (broad, disconnected).** Puzzles, Puzzle Rush and Battle, Lessons, Courses and repertoires, Drills.
- Each is its own destination.
- Puzzles aren't chosen from *your* mistakes.
- Repertoire training isn't checked against your games.
- Lessons don't adapt to what you got wrong.

**Social and community (improving).** Clubs, forums and blogs (aging), plus the new activity feed and club finder. Nothing yet for adult accountability or studying together.

**Trust and safety (contested).** A large fair-play team, proctoring software ("Proctor") for prize events, and a published claim that fewer than 1% of games involve cheating.
- User frustration runs on two fronts at once: "cheating is everywhere" and "I was wrongly banned, with no human appeal."
- A data breach in June 2025 added to trust concerns.

**Monetization.** The tiers are clear, but value is gated by usage limits rather than outcomes. Members pay to *unlock tools*, not to *reach goals*.

## 5. Growth and retention loops

| Loop | Flow | Assessment |
|---|---|---|
| Play | queue → game → rating change → queue | Very strong; also drives tilt and churn when results go badly |
| Content | events and streamers → signup spikes → conversion | Spiky; depends on culture moments |
| Habit | daily puzzle → streak → leagues → widget | Good; similar to Duolingo |
| **Missing** | play → diagnose → train → verify in play → visible skill gain | The loop that would justify subscriptions on outcomes |

## 6. What Chess.com isn't doing, or could do better

Each scenario gives the moment, how Chess.com handles it today, what better looks like, and how you would know it worked.

### A. Stuck at 1200 after 500 games
- **Who:** improvers, the paying core.
- **Today:** Insights shows charts; the player works out what they mean.
- **Better:** an automatic weekly diagnosis ("62% of your losses start with a hanging piece after move 20") that produces a prescribed plan of puzzles, one lesson and one drill, then checks the next 20 games to see whether the pattern is shrinking.
- **Metric:** recurrence of the diagnosed error; rating trend of plan followers against non-followers.

### B. Losing the same way again
- **Who:** improvers.
- **Today:** you can retry a move inside one game's review, then it's gone.
- **Better:** every critical mistake becomes a personal puzzle, scheduled with spaced repetition (1, 3, 7 and 21 days) and mixed into the daily puzzle.
- **Metric:** first-try solve rate on personal puzzles; repeat-mistake rate in real games.

### C. Forgot the repertoire at move 6
- **Who:** improvers using Courses.
- **Today:** Opening Repertoires live in Courses; games live elsewhere.
- **Better:** after each game, "You left your repertoire at move 6 (you played …a6; your line is …c5)." One tap drills that branch, and lines you meet often get priority.
- **Metric:** average move where players leave their repertoire; repertoire drills per active member.

### D. "The engine says −2.3. Why?"
- **Who:** improvers, Diamond members.
- **Today:** move explanations exist on Diamond but stay at the level of single moves.
- **Better:** a conversational coach that keeps the board in context. Ask "why not Nf3?" or "what is Black's plan?" and get answers in concepts (weak squares, pawn breaks, piece activity) at your level. Add a thinking-routine mode for training games that prompts "checks, captures, threats?" before you move.
- **Metric:** questions per review; blunder rate with the routine on versus off.

### E. Five losses in a row at 1 a.m.
- **Who:** all rated players.
- **Today:** "New game" is one tap away.
- **Better:** opt-in tilt protection. Detect losing streaks, instant re-queues and falling accuracy; offer a break, a calmer time control or a puzzle; optionally hide the rating for the session.
- **Metric:** churn after losing streaks; complaint volume; lifetime value (it may cut games per day while raising retention).

### F. New, and crushed ten times
- **Who:** new signups.
- **Today:** a self-chosen starting rating and early losses.
- **Better:** a five-minute placement against adaptive bots, a protected beginner pool, detection of rating sandbagging (smurfs), and a guided first week.
- **Metric:** day-7 and day-30 retention; share of new players winning at least 40% of games in week one.

### G. Also plays over-the-board tournaments
- **Who:** club and tournament players.
- **Today:** online and over-the-board play are separate worlds.
- **Better:** scoresheet photo to PGN to review; FIDE and national rating sync; opponent preparation from public games; training nights through the club finder; tools for clubs to run over-the-board events.
- **Metric:** over-the-board games imported; retention and conversion of over-the-board players.

### H. A coach with 15 students
- **Who:** coaches and their students.
- **Today:** a coach directory and manual sharing.
- **Better:** a coach workspace. Assign homework (puzzles, courses, games), see each student's review summary and progress, and handle booking and payment with a revenue share.
- **Metric:** coach-led seats; retention of coached students, likely the stickiest group.

### I. "Am I actually improving?"
- **Who:** improvers.
- **Today:** rating, which is noisy and stressful.
- **Better:** a skill profile across tactics, calculation, openings, endgames, time use and blunder rate, with month-over-month change. Celebrate skill gains even when the rating is flat.
- **Metric:** paid retention among members who view it; share of improvers with at least one rising skill per month.

### J. Banned with no human to talk to, or sure an opponent cheated
- **Who:** everyone; trust is the product.
- **Today:** an appeal form and closure statistics.
- **Better:** transparent case status, a timely human appeal, and plain explanations of the evidence class without revealing detection methods. Opt-in verified lobbies (camera or proctoring) for serious rated play, not only prize events. A visible outcome when your report leads to action.
- **Metric:** appeal resolution time; trust score in surveys; churn after a reported game.

### K. Only ten minutes a day
- **Who:** busy adults.
- **Today:** a generic daily puzzle.
- **Better:** one "Today's 10 minutes" card that blends a personal-mistake puzzle, a repertoire branch that is due, and one short concept, built from scenarios A to C.
- **Metric:** completion rate; streak length; free-to-paid conversion.

### L. Accessibility and inclusion
- **Who:** blind and low-vision players, women and girls, returning players.
- **Today:** uneven support.
- **Better:** first-class screen-reader and voice play; low-vision and colour-blind modes; strong anti-harassment defaults (chat filters, block lists, women-only events and rooms); onboarding for players returning after years away.
- **Metric:** usage by accessibility users; harassment reports per 1,000 games.

### M. Pricing tied to outcomes
- **Who:** free and paying members.
- **Today:** tiers unlock feature limits.
- **Better:** goal-based plan trials ("Break 1400 in 90 days"), student and school pricing, and generous free review of recent games, with coaching (scenarios A, D and H) as the paid layer.
- **Metric:** trial-to-paid conversion; paid churn.

## 7. Top five bets (if we were Chess.com)

| Bet | Why | Impact | Effort |
|---|---|---|---|
| 1. Closed improvement loop (A + B + K) | Turns tools into outcomes and justifies paying for Diamond | Very high | Medium |
| 2. Repertoire linked to games (C) | Builds on the 2026 Repertoires launch; a quick win | High | Low–medium |
| 3. Conversational concept coach (D) | AI makes it feasible now; a clear edge over Lichess | High | Medium–high |
| 4. Tilt and new-player protection (E + F) | Retention and brand health | Medium–high | Low–medium |
| 5. Coach workspace (H) | Opens a coach-led channel and the stickiest group of members | Medium | Medium |

**North star for the improvement business:** the share of paid improvers with a measurable skill gain within 30 days. Guardrails: retention after losing streaks, and fair-play trust.

## 8. Risks to watch

- **Cheating trust** erodes from both sides at once: false positives and false negatives.
- **AI commoditization:** general AI models coaching from any PGN, for free.
- **Lichess** stays the default for price-sensitive and open-source players.
- **Bloat:** one app trying to be a club, a school, a TV channel and a social network strains onboarding.
- **Spiky growth** that depends on a few streamers and events.

## 9. What this means for chessroads

chessroads already sits in Chess.com's largest gap: a structured 24-week plan with weekly themes, explanations instead of engine marks, spaced repetition, and endgame drills that prove a skill against Stockfish. The aim is to be the training companion to wherever people play, not a rival for playing.

Scenarios that fit chessroads, with where they would live in this repo (none is built yet):

| Scenario | What to build | Where it would live |
|---|---|---|
| A, B | Import recent games from Chess.com or Lichess (both have public game APIs), find critical mistakes with the engine, turn them into personal puzzles in the existing review queue, and add a weekly diagnosis | Web: puzzle review queue and `think()` engine helper in `index.html`; app: `mobile/src/lib/training.ts` and `mobile/src/lib/engine.tsx`. Progress format changes must stay identical on both (see `mobile/tests/parity.mjs`) |
| C | Compare imported games with the user's repertoire lines and flag the move where they left it; drill that branch | Repertoire lines and spaced repetition in `index.html` (`openingScreen`, `dueLines`); app: `mobile/src/ui/OpeningTrainer.tsx` |
| I | A skill profile (tactics by theme, openings, endgames, blunder rate) on the Progress screen | Web: `progressScreen` in `index.html`; app: `mobile/src/app/(tabs)/progress.tsx` |
| K | A "10 minutes today" session option that mixes due reviews, a due line and one concept | Session builder `buildSession` in `index.html` and `mobile/src/lib/training.ts` |
| E | Gentle tilt prompts after several failed puzzles in a row | Puzzle screen in `index.html` and `mobile/src/app/puzzles.tsx` |

Any change to the progress document must keep `migrate()` and `mergeState()` identical on web and app, because both sync the same document through `backend/`.

## Sources

- [Chess.com Update, December 2026](https://www.chess.com/article/view/chesscom-update-december-2026)
- [Chess.com Update, October 2026](https://www.chess.com/article/view/chesscom-update-october-2026)
- [Chess.com Update, April 2026](https://www.chess.com/article/view/chesscom-update-april-2026)
- [Chess.com's 10 New Year's Resolutions for 2026](https://www.chess.com/blog/chesscom/chess-coms-10-new-years-resolutions-for-2026)
- [Announcing Courses](https://www.chess.com/news/view/announcing-courses)
- [Premium plans on Chess.com (support article)](https://support.chess.com/en/articles/8562418-what-are-the-differences-between-membership-types)
- [Chess.com pricing tracker (third party)](https://recurdash.com/subscription-pricing/chess-com)
- [Chess.com Fair Play](https://www.chess.com/fair-play)
- [Trustpilot reviews of Chess.com](https://www.trustpilot.com/review/chess.com?page=1)

*Independent analysis. Not affiliated with or endorsed by Chess.com.*
