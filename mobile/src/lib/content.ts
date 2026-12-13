// Typed access to the training content generated from index.html (see scripts/extract-content.mjs).
import core from '../content/core.json'
import statics from '../content/static.json'

export type Side = 'w' | 'b'
export interface Line { id: string; group: string; title: string; side: Side; intro: string; moves: [string, string][]; lesson?: string; eco?: boolean }
export type Puzzle = [id: string, fen: string, solution: string, rating: number, themes: string]
export type Section =
  | { type: 'text'; html: string }
  | { type: 'quiz'; q: string; options: string[]; correct: number; explain: string }
  | { type: 'demo'; fen?: string | null; start?: string; caption: string; moves: [string, string][] }
  | { type: 'find'; fen?: string | null; start?: string; prompt: string; accept: string[]; best: string; explain: string }
  | { type: 'drill'; fen: string; prompt: string; goal: 'mate' | 'promote' | 'winpawn' | 'hold'; user: Side; limit: number; tip: string; done: string; winSq?: string }
  | { type: 'sets'; label: string; sets: string[] }
export interface Lesson { id: string; title: string; sections: Section[] }
export interface Week { title: string; sets: string[]; study: [string, string][]; cp: string }
/** A road. themeMin: theme puzzles start at this rating. tc: time controls for the game sessions and the long-game session. */
export interface Course { id: string; name: string; from: string; desc: string; tc: [string, string]; themeMin?: number }
/** [name, first-move group, moves, row indexes] */
export type Feat = [string, string, string, number[]]
/** [eco code, name, moves] */
export type EcoRow = [string, string, string]

const C = core as unknown as { openings: Line[]; traps: Line[]; basics: Lesson[]; mid: Lesson[]; end: Lesson[]; alts: Record<string, [number, string[]][]>; puzzles: Record<string, Puzzle[]> }
const S = statics as unknown as {
  THEMES: Record<string, [string, string, string]>
  THEME_GROUPS: [string, string[]][]
  OPENING_SETS: Record<string, string>
  OPENING_NAMES: [string, string, string][]
  PLANS: Record<string, Week[]>
  COURSES: Course[]
  FEAT_IDEAS: string[]
}

export const OPENINGS = C.openings
export const TRAPS = C.traps
export const BASICS = C.basics
export const MID = C.mid
export const END = C.end
export const ALTS = C.alts
export const THEMES = S.THEMES
export const THEME_GROUPS = S.THEME_GROUPS
export const OPENING_SETS = S.OPENING_SETS
export const OPENING_NAMES = S.OPENING_NAMES
/** One 24-week plan per road, keyed by course id ('1600', '2000', '2400'). The road you are on: curPlan() in training.ts. */
export const PLANS = S.PLANS
export const COURSES = S.COURSES
/** Road to 2000's plan (its week-21 checkpoint names the mating patterns of that week). */
export const PLAN = PLANS['2000']
export const FEAT_IDEAS = S.FEAT_IDEAS
export const WEEKS = 24
export const SESSIONS = WEEKS * 7

export const LINES: Record<string, Line> = {}
;[...OPENINGS, ...TRAPS].forEach((l) => (LINES[l.id] = l))
export const LESSONS: Record<string, Lesson> = {}
;[...BASICS, ...MID, ...END].forEach((l) => (LESSONS[l.id] = l))

// Puzzle sets. The encyclopedia's opening puzzles ("feat0", "feat1" …) are added when it loads.
export const SETS: Record<string, Puzzle[]> = { ...C.puzzles }
export const PUZ: Record<string, Puzzle> = {}
Object.values(SETS).forEach((a) => a.forEach((p) => (PUZ[p[0]] = p)))
export const PUZZLE_TOTAL = Object.entries(C.puzzles).filter(([k]) => k !== 'rated').reduce((a, [, v]) => a + v.length, 0)

// ---- Opening encyclopedia (≈470 KB): loaded the first time something needs it. ----
interface EcoData { rows: EcoRow[]; feat: Feat[]; puz: Record<string, Puzzle[]> }
let ECO: null | {
  rows: EcoRow[]; feat: Feat[]; fams: Record<string, number[]>; featOf: Record<number, number>; fold: string[]
} = null

export const ecoFam = (n: string) => n.split(':')[0].split(',')[0].trim()
export const fold = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’'`]/g, '').replace(/[-–—,:.()]/g, ' ').replace(/\s+/g, ' ').trim().replace(/\bdefen[cs]e\b/g, 'defense')
export const SYN: [RegExp, string][] = [[/\bspanish\b/g, 'ruy lopez'], [/\bkid\b/g, 'kings indian defense'], [/\bkia\b/g, 'kings indian attack'], [/\bqgd\b/g, 'queens gambit declined'], [/\bqga\b/g, 'queens gambit accepted'], [/\bqid\b/g, 'queens indian'], [/\bcaro\b(?! kann)/g, 'caro kann']]

export function eco() {
  if (!ECO) {
    const d = require('../content/eco.json') as EcoData
    const fams: Record<string, number[]> = {}
    d.rows.forEach((r, i) => (fams[ecoFam(r[1])] = fams[ecoFam(r[1])] || []).push(i))
    const featOf: Record<number, number> = {}
    d.feat.forEach((f, k) => f[3].forEach((i) => { if (!(i in featOf)) featOf[i] = k }))
    d.feat.forEach((_, k) => { SETS['feat' + k] = d.puz[k] || []; (d.puz[k] || []).forEach((p) => (PUZ[p[0]] = p)) })
    ECO = { rows: d.rows, feat: d.feat, fams, featOf, fold: d.rows.map((r) => fold(r[1])) }
  }
  return ECO
}

export const ECO_GROUPS: [string, string, string][] = [
  ['1.e4', 'Openings with 1.e4', 'The most popular first move: fast development, open lines and attacking chances.'],
  ['1.d4', 'Openings with 1.d4', 'Queen’s pawn openings: more strategic, often closed centres and long-term plans.'],
  ['1.c4', 'Openings with 1.c4', 'The English Opening: control d5 from the flank, very flexible.'],
  ['1.Nf3', 'Openings with 1.Nf3', 'Réti and King’s Indian Attack set-ups: develop first, decide the centre later.'],
  ['Other first moves', 'Other first moves', 'Flank and offbeat openings: 1.f4, 1.b3, 1.g3 and many surprise weapons.'],
]
export const ecoGroup = (r: EcoRow) => ({ e4: '1.e4', d4: '1.d4', c4: '1.c4', Nf3: '1.Nf3' } as Record<string, string>)[r[2].split(' ')[0]] || 'Other first moves'
/** Progress key: the move sequence (unique per line) plus the side you play. Same as the web app. */
export const ecoId = (r: EcoRow, side: Side) => 'eco2|' + r[2] + '|' + (side === 'b' ? 'b' : 'w')
export const plies = (i: number) => eco().rows[i][2].split(' ').length
export const ecoSideOK = (i: number, side: Side) => side === 'w' || plies(i) >= 2

export function ecoLine(i: number, side: Side): Line {
  const E = eco(); const r = E.rows[i]; const k = E.featOf[i]
  return {
    id: ecoId(r, side), title: r[1], group: 'ECO ' + r[0] + ' · ' + (side === 'w' ? 'as White' : 'as Black'), side, eco: true,
    intro: (k != null ? FEAT_IDEAS[k] + ' ' : '') + 'Play your side of every move; your opponent’s moves are played for you.',
    moves: r[2].split(' ').map((s) => [s, ''] as [string, string]),
  }
}

/** Title for any puzzle set key, as the web app names it. */
export function setTitle(k: string) {
  if (THEMES[k]) return THEMES[k][0]
  if (OPENING_SETS[k]) return OPENING_SETS[k]
  if (k.startsWith('feat')) { const f = eco().feat[+k.slice(4)]; return f ? f[0] + ' puzzles' : k }
  return k
}
