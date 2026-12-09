// The progress document. It is the same JSON the website keeps in localStorage ('chessroads_v1') and the
// backend stores per account (backend/src/lib/progress.ts), so the web app and this app merge each other's
// work. blank(), migrate() and mergeState() are line-for-line ports of index.html. Change them together.
import { eco, ecoId } from './content'

export const SCHEMA = 4
export const MAX_CARRY = 2
export const DAY = 864e5

export interface PuzRec { ok: boolean; n: number; first?: boolean }
export interface LineRec { learned: boolean; perfect: number; fails: number; due: number; side?: 'w' | 'b'; t?: number }
export interface LessonRec { done: number[]; complete: boolean }
export interface Task { k: string; ref?: string; n?: number; tc?: string; study?: boolean; carried?: boolean; ci?: number; key: string }
export interface CarryTask { k: string; ref?: string; study: true; n?: number }
export interface Plan {
  idx: number; tasks: Record<string, number>; carry: CarryTask[]; log: { idx: number; t: number; carried: number }[]
  sPuz?: number; sOk?: number; sR?: number | null
}
export interface Progress {
  set: { sound: boolean; auto: boolean; calc: boolean; [k: string]: unknown }
  puz: Record<string, PuzRec>
  setPos: Record<string, number>
  rating: number
  rcount: number
  rhist: [number, number][]
  review: Record<string, { box: number; due: number }>
  lines: Record<string, LineRec>
  lessons: Record<string, LessonRec>
  items: Record<string, boolean>
  plan: Plan
  games: unknown[]
  /** Linked Chess.com or Lichess account; at = last change or import (used to merge), last = last import. */
  imp: { site: string; user: string; at: number; last?: number } | null
  /** Imported game summaries, keyed by game id (website: gamesScreen). */
  ig: Record<string, Record<string, unknown> & { an?: number }>
  /** Personal puzzles built from mistakes in imported games. */
  mine: Record<string, Record<string, unknown>>
  /** Week index â†’ when its checkpoint was first passed. */
  cp: Record<string, number>
  resetAt: number
  doneTasks: Record<string, number>
  course?: string
  schema?: number
  updatedAt?: number
  setAt?: number
  welcomed?: boolean
  seenVersion?: string
  owner?: string
  nudgeAt?: number
  lastExport?: number
  [k: string]: unknown // fields the website adds later survive a round trip through this app
}

export function blank(): Progress {
  return { set: { sound: true, auto: false, calc: false }, puz: {}, setPos: {}, rating: 1500, rcount: 0, rhist: [], review: {}, lines: {}, lessons: {}, items: {}, plan: { idx: 0, tasks: {}, carry: [], log: [] }, games: [], resetAt: 0, imp: null, ig: {}, mine: {}, cp: {}, doneTasks: {} }
}

// Encyclopedia progress used to be keyed by ECO code + name. Map old keys to the per-line, per-colour keys.
let ECO_OLD: Record<string, number[]> | null = null
function ecoOldIndex() {
  if (!ECO_OLD) { ECO_OLD = {}; eco().rows.forEach((r, i) => { const k = 'eco|' + r[0] + '|' + r[1]; (ECO_OLD![k] = ECO_OLD![k] || []).push(i) }) }
  return ECO_OLD
}

export function migrate(input: unknown): Progress {
  const S = Object.assign(blank(), (input as object) || {}) as Progress
  S.set = Object.assign({ sound: true, auto: false, calc: false }, S.set || {})
  S.plan = Object.assign({ idx: 0, tasks: {}, carry: [], log: [] }, S.plan || {})
  if (!S.doneTasks) S.doneTasks = {}
  if (!S.course) S.course = '2000'
  if (!S.lines) S.lines = {}
  if (!S.lessons) S.lessons = {}
  if (!S.items) S.items = {}
  if (!S.review) S.review = {}
  if (!S.puz) S.puz = {}
  if (!S.ig) S.ig = {}
  if (!S.mine) S.mine = {}
  if (!S.cp) S.cp = {}
  if (S.imp === undefined) S.imp = null
  for (const k in S.puz) { const v = S.puz[k] as PuzRec & { t?: unknown }; if (v && 't' in v) delete v.t }
  for (const k of Object.keys(S.lines)) {
    if (!k.startsWith('eco|')) continue
    const rec = S.lines[k]; delete S.lines[k]; const idx = ecoOldIndex()[k]; if (!idx || !rec) continue
    const side = rec.side || 'w'; const nk = ecoId(eco().rows[idx[0]], side); const ex = S.lines[nk]
    S.lines[nk] = ex
      ? { learned: !!(ex.learned || rec.learned), perfect: Math.max(ex.perfect || 0, rec.perfect || 0), fails: Math.max(ex.fails || 0, rec.fails || 0), due: Math.max(ex.due || 0, rec.due || 0), side }
      : Object.assign({}, rec, { side })
  }
  if (S.plan.carry && S.plan.carry.length > MAX_CARRY) S.plan.carry = S.plan.carry.slice(-MAX_CARRY)
  S.schema = SCHEMA
  return S
}

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x))

export function mergeState(A: unknown, B: unknown): Progress {
  const a = migrate(A), b = migrate(B)
  const newer = (b.updatedAt || 0) > (a.updatedAt || 0) ? b : a, older = newer === a ? b : a
  const M = migrate(clone(newer))
  // "Reset everything" wins over data saved before the reset.
  const R = Math.max(a.resetAt || 0, b.resetAt || 0); M.resetAt = R
  if ((older.updatedAt || 0) < R) { M.updatedAt = Math.max(a.updatedAt || 0, b.updatedAt || 0); return M }
  for (const [id, o] of Object.entries(older.puz)) { const n = M.puz[id]; M.puz[id] = n ? { ok: !!(n.ok || o.ok), n: Math.max(n.n || 0, o.n || 0), first: o.first != null ? o.first : n.first } : o }
  for (const [id, o] of Object.entries(older.lines)) {
    const n = M.lines[id]; if (!n) { M.lines[id] = o; continue }
    const pick = (o.t || 0) > (n.t || 0) ? o : n // latest practice wins, so a demotion isn't undone by an older copy
    M.lines[id] = Object.assign({}, pick, { learned: !!(n.learned || o.learned), fails: Math.max(n.fails || 0, o.fails || 0) })
  }
  for (const [id, o] of Object.entries(older.lessons)) { const n = M.lessons[id]; M.lessons[id] = !n ? o : { done: [...new Set([...(n.done || []), ...(o.done || [])])], complete: !!(n.complete || o.complete) } }
  for (const [k, v] of Object.entries(older.items)) if (v) M.items[k] = v
  for (const [k, v] of Object.entries(older.doneTasks)) if (v) M.doneTasks[k] = v
  for (const [id, o] of Object.entries(older.review)) if (!M.review[id] && !newer.puz[id]) M.review[id] = o
  for (const [k, v] of Object.entries(older.setPos || {})) M.setPos[k] = Math.max(M.setPos[k] || 0, v)
  // Imported games, personal puzzles and passed checkpoints are kept from both copies; the linked account follows the latest change.
  for (const [id, o] of Object.entries(older.ig || {})) { const n = M.ig[id]; if (!n || (!n.an && o.an)) M.ig[id] = o }
  for (const [id, o] of Object.entries(older.mine || {})) if (!M.mine[id]) M.mine[id] = o
  for (const [k, v] of Object.entries(older.cp || {})) M.cp[k] = M.cp[k] ? Math.min(M.cp[k], v) : v
  { const ia = (a.imp && a.imp.at) || 0, ib = (b.imp && b.imp.at) || 0; M.imp = (ib > ia ? b.imp : ia > ib ? a.imp : (newer.imp || older.imp)) || null }
  if ((older.plan.idx || 0) > (M.plan.idx || 0)) M.plan = clone(older.plan)
  else if (older.plan.idx === M.plan.idx) { for (const [k, v] of Object.entries(older.plan.tasks || {})) M.plan.tasks[k] = Math.max(M.plan.tasks[k] || 0, v) }
  const seen = new Set<string>()
  M.plan.log = [...(a.plan.log || []), ...(b.plan.log || [])].filter((x) => { const k = x.idx + '_' + x.t; if (seen.has(k)) return false; seen.add(k); return true }).sort((x, y) => x.t - y.t)
  const rs = new Set<number>()
  M.rhist = [...a.rhist, ...b.rhist].filter((x) => { if (rs.has(x[0])) return false; rs.add(x[0]); return true }).sort((x, y) => x[0] - y[0]).slice(-400)
  // An earned puzzle rating beats a guessed one; between two earned ratings the most recent rated puzzle wins.
  const lastRated = (s: Progress) => (s.rhist && s.rhist.length ? s.rhist[s.rhist.length - 1][0] : 0)
  const ea = (a.rcount || 0) > 0, eb = (b.rcount || 0) > 0
  M.rating = (ea && !eb ? a : eb && !ea ? b : ea && eb ? (lastRated(b) > lastRated(a) ? b : a) : newer).rating
  // Settings and course follow whichever copy changed them on purpose most recently.
  const sa = a.setAt || 0, sb = b.setAt || 0, sset = sb > sa ? b : sa > sb ? a : newer
  M.set = Object.assign({}, sset.set); M.course = sset.course; M.setAt = Math.max(sa, sb)
  M.rcount = Math.max(a.rcount || 0, b.rcount || 0); M.welcomed = !!(a.welcomed || b.welcomed)
  M.seenVersion = newer.seenVersion || older.seenVersion; M.updatedAt = Math.max(a.updatedAt || 0, b.updatedAt || 0)
  return M
}

export function hasProgress(S: Progress | null | undefined) {
  return !!S && (Object.keys(S.puz || {}).length > 0 || (S.plan && S.plan.idx > 0) || Object.keys(S.lines || {}).length > 0 || Object.values(S.lessons || {}).some((x) => x && (x.complete || (x.done || []).length)))
}
export function progressSummary(S: Progress) {
  const n = Object.keys(S.puz || {}).length, w = Math.min(24, Math.floor(((S.plan && S.plan.idx) || 0) / 7) + 1)
  return 'week ' + w + ', ' + n.toLocaleString() + ' puzzle' + (n === 1 ? '' : 's')
}
