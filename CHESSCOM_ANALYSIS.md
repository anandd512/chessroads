# Chess.com: a product study

**Date:** 10 Dec 2026
**Lens:** a product builder and long-time Chess.com member, looking from the outside (no access to Chess.com's internal data)
**Basis:** the public product, Chess.com's 2026 update posts and its membership pages (sources at the end)
**Status:** scenarios A, B, C and I (section 7) are built in chessroads 3.4 on the website; see [IMPROVEMENT_LOOP.md](IMPROVEMENT_LOOP.md) for why and how.

> Figures marked ~ are approximate. Check them against the sources before quoting.

---

## 1. Why Chess.com is worth studying

Chess.com is where much of the world plays chess online, and it earned that position with product quality:
- **Instant games at any level.** With ~200M registered members, a game at your rating and time control is always seconds away.
- **One clean interface for very different people.** A beginner's first game, a titled player's preparation, a parent setting up a child's account and a fan watching a world-class event all live in the same app, and none of them gets in the others' way.
- **Easy to discover, no friction if you don't.** There are features for every kind of player, yet a feature you don't use never clutters the path to the one you do.
- **Delight in the details.** Game Review's move labels and coach voice turn reviewing a game, something most players skip, into something they look forward to.
- **The whole chess world in one place.** Elite events (Champions Chess Tour, Titled Tuesday), courses (Chessable), a home for kids (ChessKid) and a large fair-play team.

**Where the next big opportunity sits:** helping improvers turn the time they already spend into visible progress. Chess.com has all the building blocks: Game Review, Insights, Puzzles, Lessons, Courses, Opening Repertoires and Coach. The opportunity is to connect them into one loop, so that each game feeds the next practice session. AI now makes that loop much cheaper to build.

## 2. Business snapshot

| Area | What it looks like |
|---|---|
| Model | Free to play, with optional memberships: Gold (~$50/yr), Platinum (~$80/yr), Diamond (~$120/yr) and Friends & Family for six (~$200/yr). Regional pricing. |
| What membership adds | No ads and unlimited lessons (Gold), unlimited Game Review and analysis (Platinum), coach explanations on every move and advanced stats (Diamond). |
| Portfolio | Chess.com, ChessKid (children and schools), Chessable (courses, now part of "Courses"), and the Champions Chess Tour. |
| Strengths that compound | The largest player pool, a trusted brand, elite events and creators, fair-play expertise, and a deep content library. |
| Landscape | Lichess, a free and open-source site, is the best-known alternative and has a loyal following. |

**2026 direction, from Chess.com's own update posts:**
- **April:** Opening Repertoires in Courses and Chessable; home-screen widgets.
- **October:** openings revamp in Game Review; local club finder; stats on LinkedIn.
- **December:** a friends activity feed; multiple premoves on iOS.
- **Promised in January:** upgraded bots and more features for improvers.

The pattern is clear: richer social features, stronger habits, and a growing investment in improvement.

## 3. Who it serves

| Segment | What they want | How well it's served |
|---|---|---|
| Casual players | "Give me a fun game now." | Excellent |
| Improvers (≈800–1800), the heart of membership | "Help me get better and show me progress." | Strong tools; the biggest room to grow |
| Competitive and titled players | "Fair, strong events and good preparation tools." | Strong, with world-class events |
| Kids, parents, schools | "Safe, structured learning." | Strong, through ChessKid |
| Fans and spectators | "Watch top chess and follow the stories." | Strong |
| Coaches and clubs | "Teach, assign and track students; run events." | Growing (the 2026 club finder is a good step) |
| Over-the-board players | "Prepare for tournaments at a real board." | Room to grow |

## 4. What each part of the product does best

**Play.** The best place to play online: every time control, Daily (correspondence) chess, variants and bots. *Next step:* gentle support for the moments that make players log off, such as a first week of tough losses or a late-night losing streak.

**Review.** Game Review is polished and emotionally engaging, and Diamond adds coach explanations on every move. *Next step:* carry what you learn in one review into your next practice session, and explain mistakes in terms of thinking habits as well as engine moves.

**Train.** Puzzles, Puzzle Rush and Battle, Lessons, Courses, Opening Repertoires and Drills give every kind of player something. *Next step:* let your own games choose what you train: puzzles from your mistakes, repertoire drills for the lines you actually leave.

**Social and community.** Clubs, forums and blogs, plus the new activity feed and local club finder. *Next step:* study groups and accountability for adults who want to improve together.

**Fair play.** A large, experienced team and proctored prize events. *Next step:* even more transparency for players, such as visible case status and outcomes when a report leads to action.

**Membership.** Clear tiers that unlock more tools. *Next step:* membership framed around goals as well as features ("Break 1400 in 90 days").

## 5. Growth and habit loops

| Loop | Flow | Strength |
|---|---|---|
| Play | queue → game → rating change → next game | Very strong; the core of the product |
| Content | events and creators → new members → membership | Strong, with big moments that bring in new players |
| Habit | daily puzzle → streak → leagues → widget | Strong and growing |
| **Next loop** | play → diagnose → train → check in play → visible skill gain | The loop that turns membership into measurable progress |

## 6. Opportunities: scenarios to delight improvers even more

Each scenario describes a moment, what exists today, a next step, and how you'd know it worked.

### A. Stuck at a rating after hundreds of games
- **Today:** Insights shows detailed statistics about your play.
- **Next step:** a weekly diagnosis ("most of your losses this month started with a loose piece after move 20") with a short plan of puzzles, one lesson and one drill, then a check of the next 20 games to see the pattern shrink.
- **Signal:** the diagnosed mistake recurs less; plan followers improve faster.

### B. The same mistake, again
- **Today:** Game Review shows each mistake and lets you retry the moment.
- **Next step:** turn each critical mistake into a personal puzzle on a spaced-repetition schedule (1, 3, 7 and 21 days), mixed into the daily puzzle.
- **Signal:** higher first-try solve rate on personal puzzles; fewer repeats in real games.

### C. Leaving the repertoire at move 6
- **Today:** Opening Repertoires (new in 2026) teach lines in Courses.
- **Next step:** after each game, "you left your repertoire at move 6", with one tap to drill that branch, and priority for the lines you meet most.
- **Signal:** players stay in their preparation longer over time.

### D. "Why is this move bad?"
- **Today:** Diamond's coach explanations cover every move.
- **Next step:** a conversational coach that keeps the board in context, so you can ask "why not Nf3?" or "what's my plan here?" and hear the answer in concepts at your level. A thinking-routine mode for training games could prompt "checks, captures, threats?" before you move.
- **Signal:** more questions per review; fewer blunders in games played with the routine.

### E. A late-night losing streak
- **Today:** a new game is always one tap away, which is exactly what makes play so easy.
- **Next step:** optional, gentle support: notice a losing streak and offer a break, a calmer time control or a puzzle, with the option to hide the rating for the session.
- **Signal:** better long-term retention after tough sessions.

### F. A beginner's first week
- **Today:** new players choose a starting level and dive in.
- **Next step:** a short placement against adaptive bots, a welcoming beginner pool and a guided first week.
- **Signal:** stronger day-7 and day-30 retention for new members.

### G. Club and tournament players
- **Today:** the 2026 local club finder connects online and local chess.
- **Next step:** scoresheet photo to game review, national and FIDE rating links, and preparation from an opponent's public games.
- **Signal:** more over-the-board games reviewed on the platform.

### H. A coach with 15 students
- **Today:** a coach directory helps students find coaches.
- **Next step:** a coach workspace with homework (puzzles, courses, games), each student's review summary and progress, and booking.
- **Signal:** coached students stay the longest.

### I. "Am I improving?"
- **Today:** ratings and Insights statistics.
- **Next step:** a skill profile across tactics, openings, endgames, time use and blunder rate, with the trend for each, so progress shows even in a week when the rating is flat.
- **Signal:** members who see skill gains stay longer.

### J. Trust you can see
- **Today:** an experienced fair-play team and proctored prize events.
- **Next step:** visible case status and outcomes for reports, and optional proctored lobbies for serious rated play.
- **Signal:** rising trust in surveys.

### K. Ten minutes a day
- **Today:** the daily puzzle and streaks.
- **Next step:** a "Today's 10 minutes" card that blends a personal-mistake puzzle, a repertoire branch that's due and one short concept.
- **Signal:** completion rate and streak length.

### L. Chess for everyone
- **Today:** a broad, welcoming community.
- **Next step:** first-class screen-reader and voice play, low-vision and colour-blind modes, strong defaults for safe chat, and onboarding for players returning after years away.
- **Signal:** growth in these communities.

### M. Membership built around goals
- **Today:** tiers that unlock tools.
- **Next step:** goal-based plans ("Break 1400 in 90 days"), student and school pricing, and coaching (A, D and H) as the premium layer.
- **Signal:** trial-to-membership conversion.

## 7. What this means for chessroads

chessroads is a training companion, not a place to play. It works alongside wherever people play, and that's usually Chess.com. Its focus is the next loop from section 5: a structured 24-week plan, explanations instead of engine marks, spaced repetition, and drills that prove a skill against Stockfish.

| Scenario | In chessroads | Where it lives in this repo |
|---|---|---|
| A, B | **Built (3.4, website).** Import games from Chess.com or Lichess, or paste PGN. Stockfish finds your costliest mistakes, which become puzzles in the review queue, and a diagnosis names your biggest leak. | `index.html`: `fetchGames`, `analyseGame`, `mistakeCat`, `registerMine`, `gamesScreen`; progress in `PR.ig` and `PR.mine` |
| C | **Built (3.4, website).** Each game is matched against your repertoire; a learned line you leave comes back for drilling, and uncovered sidelines link to the encyclopedia. | `index.html`: `opCheck`, `repSummary` |
| I | **Built (3.4, website).** Skill profile on the Progress screen, and every weekly checkpoint measured. | `index.html`: `skillProfile`, `CP_CHECK`, `cpStatus` |
| K | Not yet: a "10 minutes today" session option. | Session builder `buildSession` in `index.html` and `mobile/src/lib/training.ts` |
| E | Not yet: gentle prompts after several missed puzzles in a row. | Puzzle screen in `index.html` and `mobile/src/app/puzzles.tsx` |

Any change to the progress document must keep `migrate()` and `mergeState()` identical on web and app, because both sync the same document through `backend/`.

## Sources

- [Chess.com Update, December 2026](https://www.chess.com/article/view/chesscom-update-december-2026)
- [Chess.com Update, October 2026](https://www.chess.com/article/view/chesscom-update-october-2026)
- [Chess.com Update, April 2026](https://www.chess.com/article/view/chesscom-update-april-2026)
- [Chess.com's 10 New Year's Resolutions for 2026](https://www.chess.com/blog/chesscom/chess-coms-10-new-years-resolutions-for-2026)
- [Announcing Courses](https://www.chess.com/news/view/announcing-courses)
- [Premium plans on Chess.com (support article)](https://support.chess.com/en/articles/8562418-what-are-the-differences-between-membership-types)
- [Chess.com Fair Play](https://www.chess.com/fair-play)

*An independent study by a happy Chess.com member. Not affiliated with or endorsed by Chess.com.*
