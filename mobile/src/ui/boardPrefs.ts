// Board look and feel: colours, piece set, coordinates and move feedback. Stored in PR().set.board with the same keys
// and defaults as the website (index.html: BOARD_THEMES, BOARD_DEF), so a choice made on one device shows on the other.
import { PR, save, useProgress } from '@/lib/store'
import { PIECE_SETS } from './pieces'

export const BOARD_THEMES: Record<string, [name: string, light: string, dark: string]> = {
  green: ['Green', '#eceed4', '#7a9a5b'], walnut: ['Walnut', '#efdab6', '#b3855f'], slate: ['Slate', '#dde5ea', '#7393a9'],
  sand: ['Sand', '#f2e5c6', '#c39a5c'], graphite: ['Graphite', '#d9dbde', '#878d96'], lavender: ['Lavender', '#e9e4f3', '#9285b6'],
}
export type Coords = 'inside' | 'outside' | 'off'
export type Anim = 'normal' | 'fast' | 'off'
export interface BoardPrefs { theme: string; pieces: string; coords: Coords; legal: boolean; anim: Anim; moves: boolean; fig: boolean }
export const BOARD_DEF: BoardPrefs = { theme: 'green', pieces: 'celtic', coords: 'inside', legal: true, anim: 'normal', moves: true, fig: true }

export function bprefs(): BoardPrefs {
  const raw = (PR().set.board || {}) as Partial<BoardPrefs>; const p: BoardPrefs = { ...BOARD_DEF, ...raw }
  if (!BOARD_THEMES[p.theme]) p.theme = BOARD_DEF.theme
  if (!PIECE_SETS[p.pieces]) p.pieces = BOARD_DEF.pieces
  if (!['inside', 'outside', 'off'].includes(p.coords)) p.coords = 'inside'
  if (!['normal', 'fast', 'off'].includes(p.anim)) p.anim = 'normal'
  return p
}
export function setBprefs(patch: Partial<BoardPrefs>) { const S = PR(); S.set.board = { ...bprefs(), ...patch }; S.setAt = Date.now(); save() }
/** Re-renders when settings change (they live in the progress store). */
export function useBoardPrefs(): BoardPrefs { useProgress(); return bprefs() }
export const animMs = (a: Anim, reduceMotion: boolean) => (a === 'off' || reduceMotion ? 0 : a === 'fast' ? 110 : 200)
/** Square overlays shared by all themes: last move, selection, legal-move dots. */
export const BOARD_FX = { hl: 'rgba(255,255,51,0.42)', sel: 'rgba(255,255,51,0.58)', dot: 'rgba(0,0,0,0.17)', hover: 'rgba(255,255,255,0.8)', hint: 'rgba(70,160,110,0.55)' }
