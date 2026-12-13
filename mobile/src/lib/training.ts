// Plan, sessions, spaced repetition and puzzle rating. Ports of index.html: the rules, intervals and task keys
// must match the website exactly, because both edit the same synced progress document.
import { DAY, MAX_CARRY, Task, CarryTask } from './progress'
import { PR, save } from './store'
import { PLANS, COURSES, Course, Week, SETS, PUZ, THEMES, LINES, LESSONS, Line, Puzzle, SESSIONS, eco, ecoId, OPENINGS } from './content'

// ---- puzzle rating ----
export function ratingText() { const p = PR(); return p.rcount ? String(Math.round(p.rating)) + (p.rcount < 10 ? '?' : '') : '–' }
export function ratingLabel() { const p = PR(); return p.rcount ? (p.rcount < 10 ? 'Puzzle rating (provisional)' : 'Puzzle rating') : 'Play 10 rated puzzles' }

export function dueReviews() { const now = Date.now(); const r = PR().review; return Object.keys(r).filter((id) => r[id].due <= now && PUZ[id]) }
export function pickRated(): Puzzle {
  const r = PR().rating, seen = PR().puz; let best: Puzzle | null = null
  for (let w = 60; w < 800 && !best; w += 60) { const c = SETS.rated.filter((p) => !seen[p[0]] && Math.abs(p[3] - r) <= w); if (c.length) best = c[Math.floor(Math.random() * c.length)] }
  return best || SETS.rated[Math.floor(Math.random() * SETS.rated.length)]
}
/** Next puzzle of a themed set, continuing where you left off (PR.setPos). */
export function nextInSet(set: string, restart: boolean): Puzzle {
  const p = PR(); const list = SETS[set]; const pos = p.setPos[set] || 0
  for (let k = 0; k < list.length; k++) { const z = list[(pos + k) % list.length]; if (!p.puz[z[0]] || restart) { p.setPos[set] = (pos + k + 1) % list.length; return z } }
  const z = list[pos % list.length]; p.setPos[set] = (pos + 1) % list.length; return z
}

/** Records the first result of a puzzle attempt. Same Elo, review boxes and session counters as the website. */
export function recordPuzzle(p: Puzzle, ok: boolean, rated: boolean) {
  const S = PR()
  if (S.plan.sR == null) S.plan.sR = S.rating
  if (rated) {
    const e = 1 / (1 + Math.pow(10, (p[3] - S.rating) / 400)); const Kf = S.rcount < 30 ? 40 : 20
    S.rating = Math.max(400, S.rating + Kf * ((ok ? 1 : 0) - e)); S.rcount++
    S.rhist.push([Date.now(), Math.round(S.rating)]); if (S.rhist.length > 400) S.rhist.shift()
  }
  const prev = S.puz[p[0]]
  S.puz[p[0]] = { ok, n: (prev ? prev.n : 0) + 1, first: prev ? (prev.first != null ? prev.first : prev.ok) : ok }
  const rv = S.review[p[0]]
  if (!ok) S.review[p[0]] = { box: 0, due: Date.now() + DAY * 0.5 }
  else if (rv) { rv.box++; if (rv.box >= 4) delete S.review[p[0]]; else rv.due = Date.now() + [1, 3, 7, 21][rv.box] * DAY }
  S.plan.sPuz = (S.plan.sPuz || 0) + 1; if (ok) S.plan.sOk = (S.plan.sOk || 0) + 1
  save()
}

// ---- opening lines ----
export function lineMastery(id: string) { const r = PR().lines[id]; return r ? Math.min(3, r.perfect || 0) : 0 }
export function dueLines() { const now = Date.now(); const L = PR().lines; return Object.keys(L).filter((id) => L[id].learned && (L[id].due || 0) <= now && LINES[id] && LINES[id].group !== 'Traps') }
export function dueEco(): [number, 'w' | 'b'][] {
  const now = Date.now(); const out: [number, 'w' | 'b'][] = []; const L = PR().lines
  if (!Object.keys(L).some((k) => k.startsWith('eco2|'))) return out
  eco().rows.forEach((r, i) => { for (const sd of ['w', 'b'] as const) { const x = L[ecoId(r, sd)]; if (x && x.learned && (x.due || 0) <= now) out.push([i, sd]) } })
  return out
}
export const INTERVALS = [1, 3, 7, 14, 30]

/** Stores the result of a learn or drill run and returns the coach's closing message. */
export function finishLine(line: Line, mode: 'learn' | 'drill', mistakes: number): string {
  const S = PR(); const r = S.lines[line.id] || (S.lines[line.id] = { learned: false, perfect: 0, fails: 0, due: 0 }); const isTrap = line.group === 'Traps'
  if (line.eco) r.side = line.side
  r.t = Date.now()
  if (mode === 'learn') { r.learned = true; r.due = Date.now() + DAY }
  else if (mistakes === 0) { r.learned = true; r.perfect = (r.perfect || 0) + 1; r.due = Date.now() + INTERVALS[Math.min(r.perfect, 5) - 1] * DAY }
  else { r.fails = (r.fails || 0) + 1; r.perfect = Math.max(0, (r.perfect || 0) - 1); r.due = Date.now() } // a failed drill drops a mastery level
  save()
  if (isTrap) return line.lesson || ''
  if (mode === 'learn') return 'Line learned. Drill it from memory next – three clean drills master it.'
  if (mistakes) return `${mistakes} slip${mistakes > 1 ? 's' : ''}. Mastery drops to ${Math.min(3, r.perfect)}/3 and the line is due again now – drill it until it’s clean.`
  return `Clean drill! Mastery ${Math.min(3, r.perfect)}/3. Next review in ${INTERVALS[Math.min(r.perfect, 5) - 1]} day${INTERVALS[Math.min(r.perfect, 5) - 1] > 1 ? 's' : ''}.`
}
export const repertoireMastered = () => OPENINGS.filter((l) => lineMastery(l.id) >= 3).length

// ---- plan and sessions ----
/** The road you are on. Each course has its own 24-week plan; PR().plan and PR().cp hold your place in it. */
export function course(): Course { const id = PR().course; return COURSES.find((c) => c.id === id) || COURSES[1] }
export function curPlan(): Week[] { return PLANS[course().id] }
/** What the current road's plan uses, in plan order: "now" is weeks 1 to the current week, "later" the weeks after it. Same as the website. */
export interface RoadItems { sets: string[]; lines: string[]; lessons: string[] }
export function roadUse(): { now: RoadItems; later: RoadItems; all: RoadItems; week: number } {
  const cur = Math.min(Math.floor(PR().plan.idx / 7), 23), P = curPlan()
  const pick = (from: number, to: number): RoadItems => {
    const r: RoadItems = { sets: [], lines: [], lessons: [] }; const add = (a: string[], x?: string) => { if (x && !a.includes(x)) a.push(x) }
    for (const w of P.slice(from, to)) { w.sets.forEach((s) => add(r.sets, s)); for (const [t, x] of w.study) { if (t === 'line' || t === 'drill') add(r.lines, x); if (t === 'lesson') add(r.lessons, x) } }
    return r
  }
  const now = pick(0, cur + 1), all = pick(0, 24)
  const later: RoadItems = { sets: all.sets.filter((x) => !now.sets.includes(x)), lines: all.lines.filter((x) => !now.lines.includes(x)), lessons: all.lessons.filter((x) => !now.lessons.includes(x)) }
  return { now, later, all, week: cur + 1 }
}
export const firstSentence = (t: string) => t.split('. ')[0].replace(/\.$/, '') + '.'
export function hasPlanProgress() { const S = PR(); return S.plan.idx > 0 || Object.values(S.shelf).some((k) => k.plan.idx > 0) }
/** Switching roads parks your place (plan and checkpoints) on the shelf, so you can come back to it later. Same as the website. */
export function switchCourse(id: string) {
  const S = PR(); if (id === S.course || !PLANS[id]) return
  S.shelf[S.course!] = { plan: S.plan, cp: S.cp }; const k = S.shelf[id]; delete S.shelf[id]
  S.plan = k ? k.plan : { idx: 0, tasks: {}, carry: [], log: [] }; S.cp = k ? k.cp : {}; S.course = id; S.setAt = Date.now(); save()
}
/** Road to 2400 starts theme sets at its themeMin rating: a set continues from there unless you are already past it. */
export function themeFloor(t: Pick<Task, 'ref' | 'min'>) {
  if (!t.min) return; const S = PR(); const L = SETS[t.ref!] || [], i = L.findIndex((p) => p[3] >= t.min!)
  if (i > 0 && (S.setPos[t.ref!] || 0) < i) { S.setPos[t.ref!] = i; save() }
}
const DAYS: [string, string][] = [['train', 'Tactics + study'], ['game', 'Game + review'], ['train', 'Tactics + study'], ['game', 'Game + review'], ['train', 'Tactics + study'], ['long', 'Long game + review'], ['review', 'Review + study']]

function studyFor(wi: number, slot: number): [string, string] {
  const st = curPlan()[wi].study; if (slot < st.length) return st[slot]
  const ln = st.find((x) => x[0] === 'line'); return ln ? ['drill', ln[1]] : ['due', '']
}

export interface Session { idx: number; wi: number; di: number; kind: string; title: string; tasks: Task[] }

function buildSession(idx: number): Session {
  const wi = Math.floor(idx / 7), di = idx % 7; const wk = curPlan()[wi]; const kind = DAYS[di][0]; const T: Omit<Task, 'key'>[] = []
  const slot = [0, null, 1, null, 2, null, 3][di]; const sets = wk.sets.length ? wk.sets : null; const C = course(), min = C.themeMin
  if (kind === 'train') {
    const td = (di / 2) | 0
    if (sets && sets.length > 3) sets.forEach((s, k) => { if (k % 3 === td) T.push(min ? { k: 'theme', ref: s, n: 3, min } : { k: 'theme', ref: s, n: 3 }) })
    else if (sets) { const s = sets[(td + wi) % sets.length]; T.push(min ? { k: 'theme', ref: s, n: 8, min } : { k: 'theme', ref: s, n: 8 }) }
    T.push({ k: 'rated', n: sets ? 10 : 18 })
  }
  if (kind === 'game' || kind === 'long') T.push({ k: 'game', tc: C.tc[kind === 'long' ? 1 : 0] })
  if (kind === 'review') T.push({ k: 'review', n: 10 })
  if (slot !== null) { const [t, r] = studyFor(wi, slot); const o: Omit<Task, 'key'> = { k: t, ref: r, study: true }; if (t === 'traps') o.n = 4; if (t === 'calc') o.n = 6; T.push(o) }
  if (kind === 'review') T.push({ k: 'eco', n: 3 })
  return { idx, wi, di, kind, title: DAYS[di][1], tasks: T as Task[] }
}

export function curSession(): Session {
  const S = PR(); const s = buildSession(Math.min(S.plan.idx, SESSIONS - 1))
  const carry = (S.plan.carry || []).map((t) => Object.assign({}, t, { carried: true }) as Task)
  s.tasks = [...carry, ...s.tasks]
  s.tasks.forEach((t, i) => { if (t.carried) t.ci = i; t.key = s.idx + ':' + (t.carried ? 'c' + i : i) + ':' + t.k + ':' + (t.ref || '') })
  return s
}
export function planComplete() { return PR().plan.idx >= SESSIONS }

export function taskProg(key: string) { return PR().plan.tasks[key] || 0 }
export function taskDone(t: Task) {
  if (t.k === 'review' && dueReviews().length === 0 && taskProg(t.key) === 0) return true
  if (t.k === 'due' && dueLines().length === 0 && taskProg(t.key) === 0) return true
  const p = taskProg(t.key); return t.n ? p >= t.n : p >= 1
}
export function bump(taskKey: string | undefined, amount = 1) { if (!taskKey) return; const S = PR(); S.plan.tasks[taskKey] = (S.plan.tasks[taskKey] || 0) + amount; save() }
/** Finishing a lesson ticks every open task for it in today's session – also when the lesson was completed before
 *  (eg-mates is set in weeks 1 and 2, eg-rook in 17 and 18) or was opened from the Lessons tab. Same rule as the website. */
export function creditLesson(id: string) { if (planComplete()) return; for (const t of curSession().tasks) if (t.k === 'lesson' && t.ref === id && !taskProg(t.key)) bump(t.key) }
export function lessonTaskOpen(id: string) { return !planComplete() && curSession().tasks.some((t) => t.k === 'lesson' && t.ref === id && !taskDone(t)) }

export function taskLabel(t: Pick<Task, 'k' | 'ref' | 'n' | 'tc'>): [string, string] {
  switch (t.k) {
    case 'theme': return [`${t.n} ${THEMES[t.ref!][0].toLowerCase()} puzzles`, firstSentence(THEMES[t.ref!][1])]
    case 'rated': return [`${t.n} rated puzzles`, 'Picked for your level']
    case 'review': return ['Re-solve missed puzzles', 'Up to 10 from your review queue']
    case 'game': return [`Play one ${t.tc} game, then import it`, 'On Chess.com or Lichess. ChessRoads finds your mistakes']
    case 'line': return ['Learn: ' + LINES[t.ref!].title, LINES[t.ref!].group]
    case 'drill': return ['Drill from memory: ' + LINES[t.ref!].title, LINES[t.ref!].group]
    case 'lesson': return [LESSONS[t.ref!].title, t.ref!.startsWith('fd') ? 'Foundations lesson' : t.ref!.startsWith('mg') ? 'Middlegame lesson' : 'Endgame lesson']
    case 'calc': return [`Calculation: ${t.n} rated puzzles`, 'Play the whole line, replies included, before it is checked']
    case 'traps': return ['Opening traps: play through 4', 'Spring them, and avoid falling for them']
    case 'name': return ['Name that opening: 10 questions', 'Recognise what your opponents play']
    case 'due': return ['Repertoire review: drill lines that are due', 'Spaced repetition keeps them fresh']
    case 'eco': return ['Opening explorer: practise 3 openings', 'Main openings your opponents play, from both sides']
  }
  return [t.k, '']
}
/** Short kind label + SF Symbol for the task list. */
export function taskKind(k: string): [string, string] {
  switch (k) {
    case 'theme': case 'rated': case 'calc': return ['Tactics', 'bolt.fill']
    case 'review': return ['Review', 'arrow.counterclockwise']
    case 'game': return ['Game', 'clock.fill']
    case 'line': case 'drill': case 'due': case 'traps': case 'name': case 'eco': return ['Openings', 'book.fill']
    case 'lesson': return ['Lesson', 'graduationcap.fill']
  }
  return ['Task', 'circle']
}

export interface Summary { title: string; tasks: [string, boolean, boolean][]; puz: number; ok: number; dr: number | null; allDone: boolean }

/** Ends the current session (force = ended early: unfinished study tasks carry over, at most MAX_CARRY). */
export function endSession(force: boolean): Summary {
  const S = PR(); const s = curSession()
  const dr = S.plan.sR != null ? Math.round(S.rating - S.plan.sR) : null
  let carry: CarryTask[] = s.tasks.filter((t) => t.study && !taskDone(t)).map((t) => ({ k: t.k, ref: t.ref, study: true, n: t.n }))
  const seenC = new Set<string>()
  carry = carry.filter((t) => { const k = t.k + ':' + (t.ref || ''); if (seenC.has(k)) return false; seenC.add(k); return true }).slice(-MAX_CARRY)
  S.plan.carry = force ? carry : []
  const carriedKey = new Set(S.plan.carry.map((t) => t.k + ':' + (t.ref || '')))
  const sum: Summary = {
    title: `Week ${s.wi + 1}, session ${s.di + 1}`,
    tasks: s.tasks.map((t) => [taskLabel(t)[0], taskDone(t), !!t.study && carriedKey.has(t.k + ':' + (t.ref || ''))]),
    puz: S.plan.sPuz || 0, ok: S.plan.sOk || 0, dr, allDone: s.tasks.every(taskDone),
  }
  s.tasks.forEach((t) => { if (taskDone(t)) S.doneTasks[`${S.course === '2000' ? '' : 'c' + S.course + ':'}w${s.wi + 1}d${s.di + 1}:${t.k}:${t.ref || ''}`] = Date.now() })
  S.plan.log.push({ idx: s.idx, t: Date.now(), carried: carry.length })
  S.plan.idx = Math.min(S.plan.idx + 1, SESSIONS); S.plan.tasks = {}; S.plan.sPuz = 0; S.plan.sOk = 0; S.plan.sR = null
  save()
  return sum
}

export function jumpToWeek(n: number) { const S = PR(); S.plan.idx = n * 7; S.plan.tasks = {}; S.plan.carry = []; save() }
export function skipCarried(ci: number) { PR().plan.carry.splice(ci, 1); save() }

/** [label, starting puzzle rating, suggested course]. Same as the website. */
export const LEVELS: [string, number, string][] = [['Under 1000 (new to chess)', 900, '1600'], ['1000–1400', 1200, '1600'], ['1400–1800', 1600, '2000'], ['1800–2000', 1900, '2000'], ['2000 or more', 2150, '2400']]
