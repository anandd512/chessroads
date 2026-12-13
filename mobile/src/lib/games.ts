// Your games: import from Chess.com, Lichess or PGN, Stockfish analysis, personal puzzles, motifs, time use, the
// repertoire check, measured checkpoints and the skill profile. A port of index.html ("your games" and "checkpoints"
// sections): the progress fields it writes (imp, ig, mine, cp) must match the website exactly, and the pure analysis
// core below is checked against the website's by tests/parity.mjs.
import { useSyncExternalStore } from 'react'
import { router } from 'expo-router'
import { Chess, Move, clampScore } from './chess'
import { GameRec, MineRec, Imported, opCheckWith, gameFindings, fromChesscom, fromLichess } from './gamecore'
import { OPENINGS, LINES, LESSONS, PLAN, SETS, PUZ, THEMES, END, Puzzle, eco } from './content'
import { PR, save } from './store'
import { curSession, taskDone, bump, lineMastery, ratingText, dueReviews, curPlan, course } from './training'
import { think } from './engine'
export * from './gamecore'

export const IG_MAX = 60, MINE_MAX = 200, AN_MS = 140, AN_PLIES = 120, IMPORT_N = 12
export const SITE: Record<string, string> = { chesscom: 'Chess.com', lichess: 'Lichess', pgn: 'PGN' }

const igMap = () => PR().ig as unknown as Record<string, GameRec>
const mineMap = () => PR().mine as unknown as Record<string, MineRec>
export const igList = () => Object.values(igMap()).sort((a, b) => b.t - a.t)
const avgOf = <T,>(L: T[], k: keyof T) => (L.length ? L.reduce((a, g) => a + ((g[k] as unknown as number) || 0), 0) / L.length : null)
const sumOf = <T,>(L: T[], k: keyof T) => L.reduce((a, g) => a + ((g[k] as unknown as number) || 0), 0)
export const shortDate = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
export const fmtClock = (s: number) => { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60), x = s % 60; return m >= 60 ? Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') + ':' + String(x).padStart(2, '0') : m + ':' + String(x).padStart(2, '0') }
export function agoText(t: number) { const s = (Date.now() - t) / 1000; if (s < 90) return 'just now'; if (s < 5400) return Math.round(s / 60) + ' minutes ago'; if (s < 129600) return Math.round(s / 3600) + ' hours ago'; return Math.round(s / 86400) + ' days ago' }

// Personal puzzles use the Lichess puzzle format, so the puzzle screen and review queue work unchanged.
export const MINE_META: Record<string, MineRec> = {}
export function registerMine() {
  const L: Puzzle[] = []
  for (const [id, x] of Object.entries(mineMap())) { const p: Puzzle = [id, x.f, x.m, 1500, 'personal' + (x.mo ? ' ' + x.mo : '')]; MINE_META[id] = x; PUZ[id] = p; L.push(p) }
  L.sort((a, b) => (MINE_META[b[0]].t || 0) - (MINE_META[a[0]].t || 0)); SETS.mine = L
}

let ECO_SANS: string[][] | null = null
export const opCheck = (sans: string[], c: number) => opCheckWith(sans, c, OPENINGS, (id) => !!(PR().lines[id] && PR().lines[id].learned), () => (ECO_SANS = ECO_SANS || eco().rows.map((x) => x[2].split(' '))))

export async function fetchGames(site: string, user: string): Promise<Imported[]> {
  user = String(user || '').trim(); if (!/^[A-Za-z0-9_-]{2,30}$/.test(user)) throw new Error('That doesn’t look like a username. Usernames use letters, numbers, - and _.')
  try {
    if (site === 'lichess') {
      const r = await fetch(`https://lichess.org/api/games/user/${encodeURIComponent(user)}?max=${IMPORT_N * 2}&moves=true&clocks=true&evals=false&opening=false`, { headers: { Accept: 'application/x-ndjson' } })
      if (r.status === 404) throw new Error(`Lichess has no player called “${user}”.`); if (r.status === 429) throw new Error('Lichess asked us to slow down. Try again in a minute.'); if (!r.ok) throw new Error(`Lichess didn’t answer just now (error ${r.status}). Try again, or paste PGN instead.`)
      return (await r.text()).split('\n').filter(Boolean).map((l) => { try { return fromLichess(JSON.parse(l), user) } catch { return null } }).filter(Boolean) as Imported[]
    }
    const r = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(user.toLowerCase())}/games/archives`)
    if (r.status === 404) throw new Error(`Chess.com has no player called “${user}”.`); if (!r.ok) throw new Error(`Chess.com didn’t answer just now (error ${r.status}). Try again, or paste PGN instead.`)
    const months: string[] = ((await r.json()).archives || []).slice(-3).reverse(), out: Imported[] = []
    for (const u of months) { const g = await fetch(u); if (!g.ok) break; out.push(...(((await g.json()).games || []) as unknown[]).map((x) => fromChesscom(x, user)).filter(Boolean) as Imported[]); if (out.length >= IMPORT_N * 2) break }
    return out
  } catch (e) { if (e instanceof TypeError) throw new Error(`Couldn’t reach ${SITE[site]}. Check your connection, or paste PGN instead.`); throw e }
}
function trimIg() { const m = igMap(); for (const g of igList().slice(IG_MAX)) delete m[g.id] }
function trimMine() { const S = PR(), m = mineMap(); for (const [id] of Object.entries(m).sort((a, b) => (b[1].t || 0) - (a[1].t || 0)).slice(MINE_MAX)) { delete m[id]; delete S.review[id] } }
export async function importNow() {
  const I = PR().imp; if (!I || !I.user) throw new Error('Link your Chess.com or Lichess username first.')
  const L = await fetchGames(I.site, I.user); const J = PR().imp; if (J && J.user === I.user) { J.last = J.at = Date.now() }
  return addGames(L)
}
export function linkAccount(site: string, user: string) { PR().imp = { site, user, at: Date.now(), last: 0 }; save() }
export function unlinkAccount() { PR().imp = { site: '', user: '', at: Date.now(), last: 0 }; save() }
export function addGames(list: Imported[]) {
  const now = Date.now(), m = igMap(), S = PR(); list = list.filter((g) => g && !m[g.id]).sort((a, b) => b.t - a.t).slice(0, IMPORT_N)
  for (const g of list) {
    const op = opCheck(g.sans, g.c)
    const rec: GameRec = { id: g.id, site: g.site, url: g.url, t: g.t, c: g.c, res: g.res, tc: g.tc, r: g.r, or: g.or, opp: g.opp, n: g.sans.length, an: 0, fm: g.sans.slice(0, AN_PLIES).join(' '), op, ti: g.ti || 0, tn: g.tn || 0, to: g.to || 0 }
    if (g.clk) rec.fc = g.clk.slice(0, AN_PLIES).map((v) => Math.round(v * 10) / 10).join(' ')
    // Leaving a line you have learned sends it back for drilling, with the same mastery drop as a failed drill.
    if (op.by === 'me' && op.line) { const L = S.lines[op.line]; if (L && L.learned && !(L as { eco?: boolean }).eco) { L.due = now; L.perfect = Math.max(0, (L.perfect || 0) - 1); L.t = now; rec.dm = 1 } }
    m[g.id] = rec
  }
  trimIg()
  if (S.plan.idx < PLAN.length * 7 && list.some((g) => now - g.t < 36 * 36e5)) { const t = curSession().tasks.find((x) => x.k === 'game' && !taskDone(x)); if (t) bump(t.key) }
  save(); analyseQueue(); return list.length
}

// ---- analysis queue (one engine search per position, newest game first) ----
const AN = { busy: false, queue: [] as string[], done: 0, total: 0, cur: null as string | null, failed: false, v: 0 }
const anSubs = new Set<() => void>()
const anTell = () => { AN.v++; anSubs.forEach((f) => f()) }
export function useAnalysis() { useSyncExternalStore((l) => { anSubs.add(l); return () => { anSubs.delete(l) } }, () => AN.v); return AN }
function anEnqueue() { for (const g of igList()) if (!g.an && g.fm && !AN.queue.includes(g.id) && AN.cur !== g.id) { AN.queue.push(g.id); AN.total++ } }
export async function analyseQueue() {
  anEnqueue(); if (AN.busy || !AN.queue.length) { anTell(); return }
  AN.busy = true; AN.done = 0; anTell()
  try { while (AN.queue.length) { const id = AN.queue.shift()!; const G = igMap()[id]; if (G && !G.an && G.fm) { if (!(await analyseGame(G))) { AN.failed = true; break } } AN.done++; anTell() } }
  finally { AN.busy = false; AN.queue = []; AN.total = 0; AN.cur = null; anTell() }
}
async function analyseGame(G0: GameRec) {
  AN.failed = false; AN.cur = G0.id; const g = new Chess(), ms: Move[] = []; for (const s of (G0.fm || '').split(' ')) { const m = g.findSan(s); if (!m) break; ms.push(m); g.make(m) }
  const w = new Chess(), ev: number[] = [], best: (Move | undefined)[] = []
  for (let k = 0; k <= ms.length; k++) {
    if (k) w.make(ms[k - 1]); const st = w.status(); let s = 0
    if (st === 'checkmate') s = -3000; else if (!st) { const r = await think(w, AN_MS); if (!r) { AN.cur = null; return false } s = clampScore(r.score); best[k] = r.move }
    ev[k] = w.turn === G0.c ? s : -s
  }
  const F = gameFindings(G0, ms, ev, best), S = PR(), mine = mineMap()
  for (const p of F.puzzles) { const { id, ...x } = p; mine[id] = { ...x, g: G0.id, t: G0.t, opp: G0.opp, site: G0.site }; if (!S.review[id] && !S.puz[id]) S.review[id] = { box: 0, due: Date.now() } }
  const G = igMap()[G0.id]; if (G) { Object.assign(G, { an: 1, mist: F.mist, blun: F.blun, ob: F.ob, cats: F.cats, mos: F.mos, max: F.max, top: F.top }); if (F.tm) G.tm = F.tm; delete G.fm; delete G.fc }
  trimMine(); save(); registerMine(); AN.cur = null; return true
}

// ---- what your games say ----
export type Act = [label: string, go: () => void]
const toSet = (set: string): Act[1] => () => router.push({ pathname: '/puzzles', params: { kind: 'set', set } })
const MCAT: Record<string, [string, string, string, Act[1]]> = {
  hanging: ['Left material hanging', 'Pieces or pawns left where your opponent could take them for free.', 'Practise: hanging pieces', toSet('hangingPiece')],
  tactic: ['Missed a winning tactic', 'A capture or check that won material, which you didn’t play.', 'Practise: rated puzzles', () => router.push({ pathname: '/puzzles', params: { kind: 'rated' } })],
  mateAllowed: ['Allowed a mating attack', 'Moves that let your opponent force mate.', 'Practise: mate in 2', toSet('mateIn2')],
  mateMissed: ['Missed a mate', 'You had a forced mate and played something else.', 'Practise: mate in 2', toSet('mateIn2')],
  endgame: ['Endgame technique', 'Mistakes once most of the pieces were off the board.', 'Open the endgame lessons', () => router.navigate({ pathname: '/train', params: { tab: 'lessons' } })],
  opening: ['Opening mistakes', 'Costly moves in the first ten moves.', 'Open your openings', () => router.navigate({ pathname: '/train', params: { tab: 'openings' } })],
  plan: ['Positional mistakes', 'Moves that gave ground slowly, without a tactic.', 'Lesson: piece activity', () => router.push({ pathname: '/lesson/[id]', params: { id: 'mg-activity' } })],
}
export function leakInfo(key: string): { name: string; desc: string; act: Act | null } {
  if (MCAT[key]) { const C = MCAT[key]; return { name: C[0], desc: C[1], act: [C[2], C[3]] } }
  const [dir, mo] = String(key).split(':'), T = THEMES[mo]; if (!T) return { name: key, desc: '', act: null }
  return { name: mo === 'hangingPiece' ? 'Left material hanging' : (dir === 'missed' ? 'Missed ' : 'Allowed ') + T[0].toLowerCase(), desc: T[1].split('. ')[0].replace(/\.$/, '') + '.', act: SETS[mo] ? ['Practise: ' + T[0].toLowerCase(), toSet(mo)] : null }
}
export function diagnosis() {
  const an = igList().filter((g) => g.an), recent = an.slice(0, 10), prev = an.slice(10, 20), cats: Record<string, number> = {}
  for (const g of recent) for (const [k, v] of Object.entries(g.mos || g.cats || {})) cats[k] = (cats[k] || 0) + v
  const order = Object.entries(cats).sort((a, b) => b[1] - a[1])
  return { n: recent.length, cats: order, mist: order.reduce((a, x) => a + x[1], 0), bpg: avgOf(recent, 'blun'), bpgPrev: prev.length >= 5 ? avgOf(prev, 'blun') : null }
}
export function timeSummary() {
  const L = igList().filter((g) => g.an && g.tm).slice(0, 10); if (!L.length) return null; const T = L.map((g) => g.tm!)
  const S = { n: L.length, ms: sumOf(T, 'ms'), tt: sumOf(T, 'tt'), fast: sumOf(T, 'fast'), avg: avgOf(T, 'avg') || 0, open: avgOf(T, 'open') || 0, to: L.filter((g) => g.to).length, msp: null as number | null, tip: { h: '', t: '', act: null as Act | null } }
  S.msp = S.ms ? T.reduce((a, t) => a + t.msp * t.ms, 0) / S.ms : null
  const drill: Act = ['Open your openings', () => router.navigate({ pathname: '/train', params: { tab: 'openings' } })]
  S.tip = S.ms >= 3 && S.tt / S.ms >= 0.4 ? { h: 'Time trouble is costing you', t: `${S.tt} of your ${S.ms} mistakes came with less than a tenth of your clock left. Play the opening from memory to bank time for the critical moments.`, act: drill }
    : S.ms >= 3 && S.fast / S.ms >= 0.4 ? { h: 'Slow down on the moves that matter', t: `${S.fast} of your ${S.ms} mistakes were played in under 5 seconds with time to spare. When the position is sharp, run the blunder check before you move.`, act: ['Lesson: the thinking routine', () => router.push({ pathname: '/lesson/[id]', params: { id: 'mg-think' } })] }
      : S.open >= 0.35 ? { h: 'The opening eats your clock', t: `You spend ${Math.round(S.open * 100)}% of your time on the first 10 moves. Knowing your lines well lets you play them quickly.`, act: drill }
        : S.to >= 2 ? { h: 'Games lost on time', t: `You lost ${S.to} of your last ${S.n} games on time. Keep a reserve: aim to have about a third of your clock left at move 25.`, act: null }
          : { h: 'Healthy time use', t: 'You keep enough time for the critical moments, and few of your mistakes come from rushing or time trouble.', act: null }
  return S
}
export function repSummary() {
  const L = igList().filter((g) => g.op && g.op.line && (g.op.by === 'me' || g.op.by === 'end')), depth = (x: GameRec[]) => (x.length ? x.reduce((a, g) => a + Math.ceil(g.op.k / 2), 0) / x.length : null)
  const gaps: Record<string, { eco: number; c: number; n: number }> = {}
  for (const g of igList()) if (g.op && g.op.by === 'opp' && g.op.eco >= 0) { const k = g.op.eco + '|' + g.c; (gaps[k] = gaps[k] || { eco: g.op.eco, c: g.c, n: 0 }).n++ }
  return { depth: depth(L.slice(0, 10)), prev: L.length >= 15 ? depth(L.slice(10, 20)) : null, mine: igList().filter((g) => g.op && g.op.by === 'me' && g.op.line).slice(0, 5), gaps: Object.values(gaps).sort((a, b) => b.n - a.n).slice(0, 4) }
}
const lineName = (id: string) => { const L = LINES[id]; return (L.group || L.title).split(': ').pop() }
export function opText(g: GameRec) {
  const o = g.op; if (!o) return ''; const mv = Math.floor(o.k / 2) + 1, dots = (o.k % 2) ? '…' : '.'
  if (o.by === 'end') return `Followed your ${lineName(o.line!)} line to the end`
  if (o.by === 'me') return o.line ? `You left your ${lineName(o.line)} line at move ${mv}: ${mv}${dots}${o.got} instead of ${o.exp}` : `Your first move ${o.got} isn’t in your repertoire`
  return o.k ? `Your opponent left your book at move ${mv} with ${mv}${dots}${o.got}` : `Your opponent opened ${o.got}, which your repertoire doesn’t cover yet`
}
export const minePuzzleCount = () => (SETS.mine || []).length
export const mineDueCount = () => dueReviews().filter((id) => id.startsWith('me:')).length

// ---- checkpoints and skill profile (same rules as the website) ----
const lessonDrillFen = (l: string, i: number) => (LESSONS[l].sections[i] as { fen?: string }).fen || ''
function weekStart(wi: number) { if (wi <= 0) return 0; const e = (PR().plan.log || []).find((x) => x.idx === wi * 7 - 1); return e ? e.t : 0 }
function gamesInWeek(wi: number) { const a = weekStart(wi), b = wi + 1 < curPlan().length ? weekStart(wi + 1) : 0; return igList().filter((g) => g.an && g.t >= a && (!b || g.t < b || wi >= Math.floor(PR().plan.idx / 7))) }
function ratingAt(t: number) { let v: number | null = null; for (const [ts, r] of PR().rhist) { if (ts <= t) v = r; else break } return v }
function rapidNow() { const g = igList().find((x) => x.tc === 'rapid' && x.r); return g ? { r: g.r!, site: g.site } : null }
export interface CpStatus { st: 'pass' | 'todo' | 'need'; d: string; act: Act | null }
const ACT_IMPORT: Act = ['Import your games', () => router.push('/games')], ACT_RATED: Act = ['Rated puzzles', () => router.push({ pathname: '/puzzles', params: { kind: 'rated' } })]
const learned = (id: string) => !!(PR().lines[id] && PR().lines[id].learned)
const openLine = (id: string, mode: 'learn' | 'drill'): Act[1] => () => router.push({ pathname: '/line', params: { id, mode } })
const CK = {
  lines: (ids: string[], n: number, label: string) => (): CpStatus => {
    const ok = ids.filter((id) => (n ? lineMastery(id) >= n : learned(id))).length, miss = ids.find((id) => (n ? lineMastery(id) < n : !learned(id)))
    return { st: ok === ids.length ? 'pass' : 'todo', d: `${ok} of ${ids.length} ${label}`, act: miss ? [(n ? 'Drill: ' : 'Learn: ') + LINES[miss].title.replace(/^(White|Black): /, ''), openLine(miss, n && learned(miss) ? 'drill' : 'learn')] : null }
  },
  drills: (list: [string, number][], label: string) => (): CpStatus => {
    const done = ([l, i]: [string, number]) => !!PR().items['drill:' + lessonDrillFen(l, i)]; const ok = list.filter(done).length, miss = list.find((x) => !done(x))
    return { st: ok === list.length ? 'pass' : 'todo', d: `${ok} of ${list.length} ${label} passed`, act: miss ? ['Open the lesson', () => router.push({ pathname: '/lesson/[id]', params: { id: miss[0] } })] : null }
  },
  rapid: (target: number) => (): CpStatus => {
    const R = rapidNow(); if (!R) return { st: 'need', d: 'Import your games so ChessRoads can see your rapid rating.', act: ACT_IMPORT }
    return { st: R.r >= target ? 'pass' : 'todo', d: `Latest rapid rating on ${SITE[R.site]}: ${R.r}. Target ${target}${R.site === 'lichess' ? ' (Lichess ratings run higher than Chess.com’s)' : ''}.`, act: ['Open your games', () => router.push('/games')] }
  },
  puzzle: (target: number) => (): CpStatus => { const S = PR(); if ((S.rcount || 0) < 10) return { st: 'todo', d: 'Play 10 rated puzzles to get a puzzle rating.', act: ACT_RATED }; const r = Math.round(S.rating); return { st: r >= target ? 'pass' : 'todo', d: `Puzzle rating ${r}. Target ${target}.`, act: ACT_RATED } },
  set: (k: string, min: number, rate: number) => (): CpStatus => {
    const S = PR(); const a = SETS[k].filter((p) => S.puz[p[0]]), ok = a.filter((p) => { const x = S.puz[p[0]]; return x.first != null ? x.first : x.ok }).length; const act: Act = ['Practise: ' + THEMES[k][0].toLowerCase(), toSet(k)]
    if (a.length < min) return { st: 'todo', d: `${a.length} of ${min} ${THEMES[k][0].toLowerCase()} puzzles tried. Then ${Math.round(rate * 100)}% first try passes.`, act }
    return { st: ok / a.length >= rate ? 'pass' : 'todo', d: `${Math.round(ok / a.length * 100)}% of ${a.length} ${THEMES[k][0].toLowerCase()} puzzles solved first try. Target ${Math.round(rate * 100)}%.`, act }
  },
  games: (min: number, fn: (L: GameRec[]) => CpStatus) => (wi: number): CpStatus => { const L = gamesInWeek(wi); if (L.length < min) return { st: 'need', d: `Play ${min} games this week, then import them (${L.length} so far).`, act: ACT_IMPORT }; return fn(L) },
  blunders: (max: number) => CK.games(3, (L) => { const b = avgOf(L, 'blun') || 0; return { st: b <= max ? 'pass' : 'todo', d: `${b.toFixed(1)} blunders per game in ${L.length} games this week. Target: ${max} or fewer.`, act: ['Lesson: the thinking routine', () => router.push({ pathname: '/lesson/[id]', params: { id: 'mg-think' } })] } }),
  total: (max: number) => CK.games(3, (L) => { const n = sumOf(L, 'blun'); return { st: n <= max ? 'pass' : 'todo', d: `${n} blunder${n === 1 ? '' : 's'} in ${L.length} games this week. Target: at most ${max}.`, act: ['Lesson: calculation', () => router.push({ pathname: '/lesson/[id]', params: { id: 'mg-calc' } })] } }),
  oneMove: () => CK.games(3, (L) => { const n = sumOf(L, 'ob'); return { st: n ? 'todo' : 'pass', d: n ? `${n} one-move blunder${n > 1 ? 's' : ''} in ${L.length} games this week.` : `No one-move blunders in ${L.length} games this week.`, act: ['Practise: hanging pieces', toSet('hangingPiece')] } }),
  named: (sets: string[]) => (): CpStatus => {
    const S = PR(), solved = (k: string) => (SETS[k] || []).some((p) => { const x = S.puz[p[0]]; return x && (x.first != null ? x.first : x.ok) }); const ok = sets.filter(solved).length, miss = sets.find((k) => !solved(k))
    return { st: ok === sets.length ? 'pass' : 'todo', d: `${ok} of ${sets.length} named mates solved first try at least once.`, act: miss ? ['Practise: ' + THEMES[miss][0].toLowerCase(), toSet(miss)] : null }
  },
  convert: () => (): CpStatus => { const G = igList().filter((g) => g.an && (g.max || -3000) >= 300); if (G.length < 3) return { st: 'need', d: `Needs 3 analysed games where you were clearly better (${G.length} so far).`, act: ACT_IMPORT }; const w = G.filter((g) => g.res === 'win').length; return { st: w / G.length >= 0.8 ? 'pass' : 'todo', d: `Won ${w} of ${G.length} games where you were clearly better. Target 80%.`, act: ['Open your games', () => router.push('/games')] } },
  /** Repertoire depth in real games: of your last 10 games that followed a repertoire line, how many you didn't leave before move 10. */
  depth: () => (): CpStatus => {
    const G = igList().filter((g) => g.op && g.op.line).slice(0, 10); if (G.length < 4) return { st: 'need', d: `Needs 4 imported games that follow your repertoire (${G.length} so far).`, act: ACT_IMPORT }
    const ok = G.filter((g) => g.op.by !== 'me' || g.op.k >= 19).length; return { st: ok / G.length >= 0.75 ? 'pass' : 'todo', d: `In ${ok} of your last ${G.length} repertoire games you didn’t leave your book before move 10. Target 75%.`, act: ['Open your games', () => router.push('/games')] }
  },
  allDrills: () => (): CpStatus => { const L: [string, number][] = []; for (const l of END) l.sections.forEach((x, i) => { if (x.type === 'drill') L.push([l.id, i]) }); return CK.drills(L, 'endgame drills')() },
  clock: () => CK.games(3, (L) => {
    const T = L.filter((g) => g.tm); if (T.length < 3) return { st: 'need', d: `Needs 3 games this week with clock data (${T.length} so far). Games imported from Chess.com and Lichess include it.`, act: ACT_IMPORT }
    const tt = sumOf(T.map((g) => g.tm!), 'tt'), to = T.filter((g) => g.to).length; return { st: tt || to ? 'todo' : 'pass', d: `${tt} mistake${tt === 1 ? '' : 's'} in time trouble and ${to} game${to === 1 ? '' : 's'} lost on time in ${T.length} games this week. Target: none.`, act: ['Open your games', () => router.push('/games')] }
  }),
}
const WHITE_IDS = () => OPENINGS.filter((l) => l.side === 'w').map((l) => l.id)
const CP_2000: ((wi: number) => CpStatus)[] = [
  CK.blunders(1),
  CK.drills([['eg-mates', 2], ['eg-mates', 3]], 'mating drills (queen, rook)'),
  CK.oneMove(),
  CK.rapid(1650),
  (wi) => { const S = PR(); if ((S.rcount || 0) < 10) return CK.puzzle(0)(); const b = ratingAt(weekStart(wi)), d = b == null ? 0 : Math.round(S.rating - b); return { st: d >= 75 ? 'pass' : 'todo', d: `Puzzle rating ${d >= 0 ? '+' : ''}${d} since the week began. Target +75.`, act: ACT_RATED } },
  CK.lines(['b-caro-classical', 'b-caro-advance', 'b-caro-short'], 1, 'Caro-Kann main lines drilled cleanly'),
  () => {
    const G = igList().filter((g) => g.op && g.op.line && g.op.line.startsWith('b-caro'))
    if (G.length < 2) return CK.lines(['b-caro-classical', 'b-caro-advance', 'b-caro-exchange', 'b-caro-panov', 'b-caro-twoknights', 'b-caro-short'], 1, 'Caro-Kann lines drilled cleanly. Or import games: 2 Caro-Kanns that stay in book to move 10 also count.')()
    const ok = G.filter((g) => g.op.by === 'end' || g.op.k >= 19).length; return { st: ok / G.length >= 0.75 ? 'pass' : 'todo', d: `In ${ok} of ${G.length} Caro-Kann games you stayed in your repertoire to move 10 or the end of the line.`, act: ['Open your games', () => router.push('/games')] }
  },
  CK.rapid(1725),
  () => { const S = PR(); const a = learned('b-qgd-exchange'), b = !!(S.lessons['mg-pawns'] && S.lessons['mg-pawns'].complete); return { st: a && b ? 'pass' : 'todo', d: `${a ? '✓' : '○'} QGD Exchange line learned · ${b ? '✓' : '○'} Pawn structures lesson complete`, act: !a ? ['Learn the QGD Exchange', openLine('b-qgd-exchange', 'learn')] : !b ? ['Lesson: pawn structures', () => router.push({ pathname: '/lesson/[id]', params: { id: 'mg-pawns' } })] : null } },
  CK.set('intermezzo', 8, 0.7),
  CK.lines(['b-qgd-exchange', 'b-qgd-main', 'b-qgd-catalan', 'b-london', 'b-colle'], 0, 'lines against 1.d4 learned'),
  CK.rapid(1800),
  CK.lines(['w-alapin-1', 'w-alapin-2', 'w-alapin-3', 'w-alapin-4'], 1, 'Alapin lines drilled cleanly'),
  CK.puzzle(1900),
  () => CK.lines(WHITE_IDS(), 0, 'White lines learned (one for every common reply to 1.e4)')(),
  () => { const a = CK.rapid(1875)(), b = CK.lines(WHITE_IDS(), 0, 'White lines learned')(); return { st: a.st === 'pass' && b.st === 'pass' ? 'pass' : b.st === 'pass' && a.st === 'need' ? 'need' : 'todo', d: b.d + '. ' + a.d, act: b.st !== 'pass' ? b.act : a.act } },
  CK.drills([['eg-rook', 1]], 'Lucena drill'),
  CK.drills([['eg-rook', 2]], 'Philidor drill'),
  CK.drills([['eg-breaks', 1], ['eg-breaks', 2]], 'pawn-ending drills'),
  CK.rapid(1950),
  CK.named(PLAN[20].sets),
  CK.puzzle(2000),
  CK.convert(),
  CK.rapid(2000),
]
const CP_1600: ((wi: number) => CpStatus)[] = [
  CK.blunders(2),
  CK.lines(['t-scholar', 't-legal'], 0, 'traps played through'),
  CK.drills([['eg-mates', 1], ['eg-mates', 2]], 'mating drills (two rooks, queen)'),
  CK.rapid(1250),
  CK.set('pin', 8, 0.7),
  CK.drills([['eg-mates', 3]], 'rook-mate drill'),
  CK.rapid(1300),
  CK.lines(['b-caro-classical', 'b-caro-advance'], 1, 'Caro-Kann lines drilled cleanly'),
  CK.drills([['eg-kpk', 1], ['eg-kpk', 2]], 'king-and-pawn drills'),
  CK.rapid(1350),
  CK.puzzle(1500),
  CK.lines(['b-london', 'b-qgd-exchange'], 0, 'lines against 1.d4 learned'),
  CK.rapid(1400),
  CK.oneMove(),
  CK.lines(['w-alapin-1', 'w-alapin-2', 'w-french', 'w-caro'], 0, 'White lines learned'),
  CK.rapid(1450),
  CK.drills([['eg-breaks', 1], ['eg-breaks', 2]], 'pawn-ending drills'),
  CK.puzzle(1650),
  CK.drills([['eg-rook', 2]], 'Philidor drill'),
  CK.rapid(1500),
  CK.drills([['eg-rook', 1]], 'Lucena drill'),
  CK.convert(),
  CK.puzzle(1800),
  CK.rapid(1600),
]
const CP_2400: ((wi: number) => CpStatus)[] = [
  CK.total(1),
  CK.set('quietMove', 8, 0.6),
  CK.puzzle(2100),
  CK.lines(['w-ital-1', 'w-ital-2', 'w-alapin-1'], 3, 'lines mastered (three clean drills each)'),
  CK.drills([['eg-rook2', 3]], 'Vancura drill'),
  CK.rapid(2100),
  CK.lines(['b-caro-classical', 'b-caro-advance', 'b-caro-short'], 3, 'Caro-Kann main lines mastered'),
  CK.puzzle(2200),
  CK.drills([['eg-minor', 1]], 'triangulation drill'),
  CK.lines(['b-qgd-exchange', 'b-qgd-main', 'b-qgd-catalan', 'b-london', 'b-colle'], 2, 'lines against 1.d4 drilled cleanly twice'),
  CK.rapid(2200),
  CK.drills([['eg-ocb', 3]], 'opposite-bishops drill'),
  CK.drills([['eg-bn', 2]], 'bishop-and-knight mate drill'),
  CK.puzzle(2300),
  CK.depth(),
  CK.rapid(2250),
  CK.set('kingsideAttack', 10, 0.7),
  CK.convert(),
  () => CK.lines(WHITE_IDS(), 2, 'White lines drilled cleanly twice')(),
  CK.rapid(2300),
  CK.puzzle(2400),
  CK.allDrills(),
  CK.clock(),
  CK.rapid(2400),
]
const CP_CHECKS: Record<string, ((wi: number) => CpStatus)[]> = { 1600: CP_1600, 2000: CP_2000, 2400: CP_2400 }
/** A checkpoint's status. A first pass is remembered in PR().cp (saved after the current render). */
export function cpStatus(wi: number): CpStatus {
  const S = PR(); if (S.cp && S.cp[wi]) return { st: 'pass', d: 'Passed on ' + shortDate(S.cp[wi]) + '.', act: null }
  const f = CP_CHECKS[course().id][wi]; if (!f) return { st: 'todo', d: '', act: null }
  let r: CpStatus; try { r = f(wi) } catch { r = { st: 'todo', d: '', act: null } }
  if (r.st === 'pass') { S.cp[wi] = Date.now(); setTimeout(save, 0); r.d += ' Passed today.' }
  return r
}
export interface Skill { name: string; val: string; unit: string; meter?: number; tr: number; trTxt: string; sub: string; act: Act }
export function skillProfile(): Skill[] {
  const S = PR(), now = Date.now(), r30 = ratingAt(now - 30 * 864e5), dT = (S.rcount || 0) >= 10 && r30 != null ? Math.round(S.rating - r30) : null
  const th = Object.keys(THEMES).filter((k) => SETS[k] && k !== 'mine').map((k) => { const a = SETS[k].filter((p) => S.puz[p[0]]); return [k, a.length, a.length ? a.filter((p) => S.puz[p[0]].ok).length / a.length : 0] as [string, number, number] }).filter((x) => x[1] >= 5).sort((a, b) => b[2] - a[2])
  const mastered = OPENINGS.filter((l) => lineMastery(l.id) >= 3).length, R = repSummary()
  const drills: boolean[] = []; for (const L of END) L.sections.forEach((s) => { if (s.type === 'drill') drills.push(!!S.items['drill:' + s.fen]) }); const dOk = drills.filter(Boolean).length
  const an = igList().filter((g) => g.an), b1 = an.length ? avgOf(an.slice(0, 10), 'blun') : null, b0 = an.length >= 15 ? avgOf(an.slice(10, 20), 'blun') : null, conv = an.filter((g) => (g.max || -3000) >= 300), cw = conv.filter((g) => g.res === 'win').length
  const weakest = th.length >= 2 ? th[th.length - 1][0] : null
  return [
    { name: 'Tactics', val: S.rcount ? ratingText() : '–', unit: 'puzzle rating', tr: dT == null ? 0 : Math.sign(dT), trTxt: dT == null ? '' : `${dT >= 0 ? '+' : ''}${dT} in 30 days`, sub: weakest ? `Strongest: ${THEMES[th[0][0]][0]}. Weakest: ${THEMES[weakest][0]}.` : 'Solve 5 puzzles in a few themes to see your strongest and weakest.', act: weakest ? ['Practise: ' + THEMES[weakest][0].toLowerCase(), toSet(weakest)] : ACT_RATED },
    { name: 'Openings', val: `${mastered}/${OPENINGS.length}`, unit: 'lines mastered', meter: mastered / OPENINGS.length, tr: R.depth != null && R.prev != null ? Math.sign(R.depth - R.prev) : 0, trTxt: R.prev != null ? `was move ${Math.round(R.prev)}` : '', sub: R.depth != null ? `In real games you stay in your repertoire to about move ${Math.round(R.depth)}.` : 'Import games to see how far your repertoire holds in real play.', act: ['Openings', () => router.navigate({ pathname: '/train', params: { tab: 'openings' } })] },
    { name: 'Endgames', val: `${dOk}/${drills.length}`, unit: 'drills passed', meter: dOk / drills.length, tr: 0, trTxt: '', sub: 'Drills against Stockfish: mates, king and pawn, the Lucena and the Philidor.', act: ['Endgame lessons', () => router.navigate({ pathname: '/train', params: { tab: 'lessons' } })] },
    { name: 'Your games', val: b1 == null ? '–' : b1.toFixed(1), unit: 'blunders per game', tr: b1 != null && b0 != null ? Math.sign(b0 - b1) : 0, trTxt: b0 != null ? `was ${b0.toFixed(1)}` : '', sub: conv.length ? `Won ${cw} of ${conv.length} games where you were clearly better.` : an.length ? 'Converting won positions shows up here once you have some.' : 'Import your games to measure real play.', act: an.length ? ['Your games', () => router.push('/games')] : ACT_IMPORT },
  ]
}
