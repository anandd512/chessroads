// The pure part of "Your games": reading games and clocks, the repertoire check, motifs, mistake kinds, time use and
// what an analysed game keeps. A line-for-line port of index.html's "game analysis core"; tests/parity.mjs runs both on
// the same games, evaluations and clocks and checks they agree. Depends only on the chess rules, so it runs in Node.
import { Chess, Move, seeNet } from './chess'

/** A repertoire line, as the repertoire check needs it. */
export interface Line { id: string; side: string; moves: [string, string][] }
const STD_START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w'
export interface OpResult { line: string | null; k: number; by: '' | 'me' | 'opp' | 'end'; exp: string; got: string; eco: number }
export interface TopMistake { mv: number; s: string; b: string; l: number; cat: string; key: string; t?: number; r?: number }
export interface TimeRec { avg: number; n: number; low: number; open: number; ms: number; msp: number; tt: number; fast: number }
export interface GameRec {
  id: string; site: string; url: string; t: number; c: number; res: string; tc: string; r: number | null; or: number | null; opp: string; n: number
  an: number; fm?: string; fc?: string; op: OpResult; ti: number; tn: number; to: number; dm?: number
  mist?: number; blun?: number; ob?: number; cats?: Record<string, number>; mos?: Record<string, number>; max?: number; top?: TopMistake[]; tm?: TimeRec
}
export interface MineRec { f: string; m: string; th: string; mo: string; s: string; b: string; mv: number; l: number; ev: number; g: string; t: number; opp: string; site: string }
export interface Imported { id: string; site: string; url: string; t: number; c: number; res: string; tc: string; r: number | null; or: number | null; opp: string; sans: string[]; ti: number; tn: number; clk: number[] | null; to: number }


export function strHash(s: string) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) } return (x >>> 0).toString(36) }
export function pgnSans(txt: string) {
  const s = String(txt).replace(/\[[^\]]*\]/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' '); let d = 0, o = ''
  for (const ch of s) { if (ch === '(') { d++; continue } if (ch === ')') { d = Math.max(0, d - 1); continue } if (!d) o += ch }
  return o.replace(/\$\d+/g, ' ').replace(/\d+\.(\.\.)?/g, ' ').split(/\s+/).map((x) => x.replace(/[!?]+$/, '')).filter((x) => x && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(x))
}
export function pgnClocks(txt: string) { return [...String(txt).matchAll(/\[%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)\]/g)].map((m) => +m[1] * 3600 + +m[2] * 60 + +m[3]) }
export function parseTC(tc: unknown): [number, number] | null { const m = /^(\d+)(?:\+(\d+))?$/.exec(String(tc || '').trim()); return m ? [+m[1], +(m[2] || 0)] : null }
export function legalPrefix(sans: string[]) { const g = new Chess(); const out: string[] = []; for (const s of sans) { const m = g.findSan(s); if (!m) break; out.push(g.san(m)); g.make(m) } return out }
const clocksFor = (tc: [number, number] | null, clk: number[] | null, n: number) => (tc && clk && clk.length >= n ? clk.slice(0, n) : null)
export function fromChesscom(x: any, user: string): Imported | null {
  const u = user.toLowerCase(); const W = x.white || {}, Bk = x.black || {}; const c = (W.username || '').toLowerCase() === u ? 0 : (Bk.username || '').toLowerCase() === u ? 1 : -1
  if (c < 0 || x.rules !== 'chess' || (x.initial_setup && !x.initial_setup.startsWith(STD_START))) return null
  const me = c ? Bk : W, op = c ? W : Bk; const sans = legalPrefix(pgnSans(x.pgn || '')); if (sans.length < 8) return null
  const draw = ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'].includes(me.result), tc = parseTC(x.time_control)
  return { id: 'cc:' + (x.uuid || String(x.url || '').split('/').pop()), site: 'chesscom', url: x.url || '', t: (x.end_time || 0) * 1000, c, res: me.result === 'win' ? 'win' : draw ? 'draw' : 'loss', tc: x.time_class || '', r: me.rating || null, or: op.rating || null, opp: op.username || 'Opponent', sans,
    ti: tc ? tc[0] : 0, tn: tc ? tc[1] : 0, clk: clocksFor(tc, pgnClocks(x.pgn || ''), sans.length), to: me.result === 'timeout' ? 1 : 0 }
}
export function fromLichess(x: any, user: string): Imported | null {
  const u = user.toLowerCase(), P = x.players || {}; const nm = (p: any) => (p && p.user ? p.user.name : ''); const c = nm(P.white).toLowerCase() === u ? 0 : nm(P.black).toLowerCase() === u ? 1 : -1
  if (c < 0 || x.variant !== 'standard' || x.initialFen || x.status === 'aborted' || x.status === 'noStart') return null; const me = c ? P.black : P.white, op = c ? P.white : P.black
  const sans = legalPrefix(String(x.moves || '').split(' ').filter(Boolean)); if (sans.length < 8) return null
  const res = x.winner ? (x.winner === (c ? 'black' : 'white') ? 'win' : 'loss') : 'draw', tc: [number, number] | null = x.clock ? [x.clock.initial, x.clock.increment] : null
  return { id: 'li:' + x.id, site: 'lichess', url: 'https://lichess.org/' + x.id + (c ? '/black' : ''), t: x.lastMoveAt || x.createdAt || Date.now(), c, res, tc: x.speed || '', r: me.rating || null, or: op.rating || null, opp: nm(op) || (op && op.aiLevel ? 'Stockfish level ' + op.aiLevel : 'Anonymous'), sans,
    ti: tc ? tc[0] : 0, tn: tc ? tc[1] : 0, clk: clocksFor(tc, Array.isArray(x.clocks) ? x.clocks.map((v: number) => v / 100) : null, sans.length), to: x.status === 'outoftime' && res === 'loss' ? 1 : 0 }
}
export function parsePgnGames(text: string, side: string, name?: string, now?: number): Imported[] {
  const out: Imported[] = []; const nmL = (name || '').trim().toLowerCase()
  for (const ch of String(text).replace(/\r/g, '').split(/\n\s*\n(?=\s*\[)/)) {
    const hd: Record<string, string> = {}; ch.replace(/\[(\w+)\s+"([^"]*)"\]/g, (_, k, v) => { hd[k] = v; return '' })
    if ((hd.FEN && !hd.FEN.startsWith(STD_START)) || (hd.Variant && !/standard/i.test(hd.Variant))) continue
    const sans = legalPrefix(pgnSans(ch)); if (sans.length < 8) continue
    const c = side === 'w' ? 0 : side === 'b' ? 1 : nmL && (hd.White || '').toLowerCase() === nmL ? 0 : nmL && (hd.Black || '').toLowerCase() === nmL ? 1 : -1; if (c < 0) continue
    const R = hd.Result || '*', res = R === '1-0' ? (c ? 'loss' : 'win') : R === '0-1' ? (c ? 'win' : 'loss') : 'draw'
    const dm = /^(\d{4})\.(\d{2})\.(\d{2})$/.exec(hd.UTCDate || hd.Date || ''); const t = dm ? Date.UTC(+dm[1], +dm[2] - 1, +dm[3], 12) : (now || Date.now())
    const tcv = parseTC(hd.TimeControl), base = tcv ? tcv[0] : 0, tc = !base ? 'classical' : base < 180 ? 'bullet' : base < 600 ? 'blitz' : base < 1800 ? 'rapid' : 'classical'
    const link = /^https?:\/\//.test(hd.Link || '') ? hd.Link : /^https?:\/\//.test(hd.Site || '') ? hd.Site : ''
    out.push({ id: 'pgn:' + strHash((hd.White || '') + '|' + (hd.Black || '') + '|' + (hd.Date || '') + '|' + sans.join(' ')), site: 'pgn', url: link, t, c, res, tc, r: +(c ? hd.BlackElo : hd.WhiteElo) || null, or: +(c ? hd.WhiteElo : hd.BlackElo) || null, opp: (c ? hd.White : hd.Black) || 'Opponent', sans,
      ti: base, tn: tcv ? tcv[1] : 0, clk: clocksFor(tcv, pgnClocks(ch), sans.length), to: /time/i.test(hd.Termination || '') && res === 'loss' ? 1 : 0 })
  }
  return out
}
/** Repertoire check. `openings` are the repertoire lines, `known(id)` says whether a line is learned, `ecoSans()` gives the
 *  encyclopedia's move lists (only needed when the opponent leaves your book). */
export function opCheckWith(sans: string[], c: number, openings: Line[], known: (id: string) => boolean, ecoSans: () => string[][]): OpResult {
  const side = c ? 'b' : 'w', norm = (s: string) => s.replace(/[+#]/g, ''), G = sans.map(norm); let best: Line | null = null, bk = 0
  for (const L of openings) {
    if (L.side !== side) continue; const M = L.moves.map((x) => norm(x[0])); let k = 0; while (k < M.length && k < G.length && M[k] === G[k]) k++
    if (k > bk || (k === bk && k > 0 && best && known(L.id) && !known(best.id))) { bk = k; best = L }
  }
  const r: OpResult = { line: best ? best.id : null, k: bk, by: '', exp: '', got: sans[bk] || '', eco: -1 }
  if (best && bk >= best.moves.length) { r.by = 'end'; return r }
  r.by = (bk % 2) === c ? 'me' : 'opp'; r.exp = best ? best.moves[bk][0] : ''
  if (r.by === 'opp') { let bl = bk; ecoSans().forEach((E, i) => { if (E.length <= bl || E.length > G.length) return; for (let j = 0; j < E.length; j++) if (norm(E[j]) !== G[j]) return; bl = E.length; r.eco = i }) }
  return r
}
const MV = [0, 1, 3, 3, 5, 9, 100]
const sideOf = (p: number) => (p & 8 ? 1 : 0)
function pieceAttacks(b: Int8Array, s: number) {
  const p = b[s], t = p & 7, out: number[] = []
  const ray = (ds: number[], slide: boolean) => { for (const d of ds) { let x = s + d; while (!(x & 0x88)) { out.push(x); if (!slide || b[x]) break; x += d } } }
  if (t === 1) ray(sideOf(p) ? [15, 17] : [-15, -17], false); else if (t === 2) ray([-33, -31, -18, -14, 14, 18, 31, 33], false); else if (t === 3) ray([-17, -15, 15, 17], true)
  else if (t === 4) ray([-16, -1, 1, 16], true); else if (t === 5) ray([-17, -16, -15, -1, 1, 15, 16, 17], true); else if (t === 6) ray([-17, -16, -15, -1, 1, 15, 16, 17], false)
  return out
}
export function motifOf(g: Chess, m: Move): string {
  const us = g.turn, them = us ^ 1; g.make(m)
  try {
    const b = g.b, mv = b[m.to] & 7
    if (g.inCheck() && !g.moves().length) {
      const k = g.ks[them], back = them ? 0 : 7
      if (mv === 2 && [-17, -16, -15, -1, 1, 15, 16, 17].every((d) => { const x = k + d; return !!(x & 0x88) || (!!b[x] && sideOf(b[x]) === them) })) return 'smotheredMate'
      if ((mv === 4 || mv === 5) && (k >> 4) === back && (m.to >> 4) === back) return 'backRankMate'
      return 'mateIn1'
    }
    if (g.inCheck()) { const k = g.ks[them]; for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue } if (s !== m.to && b[s] && sideOf(b[s]) === us && pieceAttacks(b, s).includes(k)) return 'discoveredAttack' } }
    if (mv !== 6) {
      const tg = pieceAttacks(b, m.to).filter((x) => b[x] && sideOf(b[x]) === them && ((b[x] & 7) === 6 || MV[b[x] & 7] > MV[mv] || !g.attacked(x, them)))
      if (tg.length >= 2 && tg.some((x) => (b[x] & 7) === 6 || MV[b[x] & 7] > MV[mv])) return 'fork'
    }
    if (mv >= 3 && mv <= 5) {
      const ds = mv === 3 ? [-17, -15, 15, 17] : mv === 4 ? [-16, -1, 1, 16] : [-17, -16, -15, -1, 1, 15, 16, 17]
      for (const d of ds) {
        let first = -1
        for (let x = m.to + d; !(x & 0x88); x += d) {
          if (!b[x]) continue; if (sideOf(b[x]) !== them) break; if (first < 0) { first = x; continue }
          const a = MV[b[first] & 7], z = MV[b[x] & 7]; if (z > a && z >= 3) return 'pin'; if (a > z && z >= 3 && (a === 100 || z >= MV[mv] || !g.attacked(x, them))) return 'skewer'; break
        }
      }
    }
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue } const p = b[s]; if (!p || s === m.to || sideOf(p) !== us || (p & 7) < 3 || (p & 7) > 5) continue
      const hits = pieceAttacks(b, s).filter((x) => b[x] && sideOf(b[x]) === them && MV[b[x] & 7] >= 5 && MV[b[x] & 7] > MV[p & 7]); if (!hits.length) continue
      g.undo(); const before = pieceAttacks(g.b, s).some((x) => hits.includes(x)); g.make(m); if (!before) return 'discoveredAttack'
    }
    return ''
  } finally { g.undo() }
}
export function mistakeCat(c: Chess, pm: Move, bm: Move, reply: Move | undefined, e0: number, e1: number, k: number) {
  if (e1 <= -2500) return 'mateAllowed'; if (e0 >= 2500) return 'mateMissed'
  c.make(pm); let hang = false; if (reply && reply.cap) { try { hang = seeNet(c, reply) >= 150 } catch { /* ignore */ } } c.undo(); if (hang) return 'hanging'
  c.make(bm); const chk = c.inCheck(); c.undo(); if (bm.cap || chk) return 'tactic'
  let mat = 0; for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue } const t = c.b[s] & 7; if (t >= 2 && t <= 5) mat += [0, 0, 3, 3, 5, 9][t] } if (mat <= 26) return 'endgame'
  return k < 20 ? 'opening' : 'plan'
}
export function mistakeMotif(c: Chess, pm: Move, bm: Move, reply: Move | undefined, cat: string): { mo: string; dir: string } {
  let missed = '', allowed = ''; try { missed = motifOf(c, bm) } catch { /* ignore */ } if (reply) { c.make(pm); try { allowed = motifOf(c, reply) } catch { /* ignore */ } c.undo() }
  if (cat === 'hanging') return { mo: allowed && allowed !== 'mateIn1' ? allowed : 'hangingPiece', dir: 'allowed' }
  if (cat === 'mateAllowed') return { mo: allowed || 'mateIn2', dir: 'allowed' }
  if (cat === 'mateMissed') return { mo: missed || 'mateIn2', dir: 'missed' }
  if (missed) return { mo: missed, dir: 'missed' }; if (allowed) return { mo: allowed, dir: 'allowed' }; return { mo: '', dir: '' }
}
interface Found { k: number; loss: number; cat: string; mo: string; key: string; san: string; bsan: string; bm: Move }
export function timeStats(c0: number, clk: number[] | null, ti: number, tn: number, found: { k: number }[]): (TimeRec & { sp: Record<number, number> }) | null {
  if (!clk || !clk.length || !ti) return null; const low = Math.max(ti * 0.1, 5), sp: Record<number, number> = {}; let n = 0, sum = 0, open = 0, lowN = 0
  for (let k = c0; k < clk.length; k += 2) { const before = k >= 2 ? clk[k - 2] : ti, s = Math.max(0, before + tn - clk[k]); sp[k] = s; n++; sum += s; if (k < 20) open += s; if (clk[k] < low) lowN++ }
  if (!n) return null; const fm = found.filter((f) => sp[f.k] != null)
  return { avg: Math.round(sum / n * 10) / 10, n, low: lowN, open: sum ? Math.round(open / sum * 100) / 100 : 0, ms: fm.length, msp: fm.length ? Math.round(fm.reduce((a, f) => a + sp[f.k], 0) / fm.length * 10) / 10 : 0,
    tt: fm.filter((f) => clk[f.k] < low).length, fast: fm.filter((f) => sp[f.k] < 5 && clk[f.k] >= low).length, sp }
}
export function gameFindings(G: { id: string; c: number; fc?: string; ti?: number; tn?: number }, ms: Move[], ev: number[], best: (Move | undefined)[]) {
  const c = new Chess(), c0 = G.c, fens: string[] = [], found: Found[] = [], cats: Record<string, number> = {}, mos: Record<string, number> = {}; let blun = 0, ob = 0, max = -3000
  for (let k = 0; k < ms.length; k++) {
    fens[k] = c.fen(); const pm = ms[k]
    if (k % 2 === c0) {
      max = Math.max(max, ev[k]); const loss = ev[k] - ev[k + 1], bm = best[k]
      if (bm && loss >= 150 && ev[k] > -400 && !(ev[k] > 700 && ev[k + 1] > 400) && c.uci(bm) !== c.uci(pm)) {
        const cat = mistakeCat(c, pm, bm, best[k + 1], ev[k], ev[k + 1], k), M = mistakeMotif(c, pm, bm, best[k + 1], cat), key = M.mo ? M.dir + ':' + M.mo : cat
        cats[cat] = (cats[cat] || 0) + 1; mos[key] = (mos[key] || 0) + 1; if (loss >= 300) { blun++; if (cat === 'hanging' || cat === 'mateAllowed') ob++ }
        found.push({ k, loss, cat, mo: M.mo, key, san: c.san(pm), bsan: c.san(bm), bm })
      }
    }
    c.make(pm)
  }
  const clk = G.fc ? G.fc.split(' ').map(Number) : null, tm = timeStats(c0, clk, G.ti || 0, G.tn || 0, found)
  found.sort((a, b) => b.loss - a.loss); const puzzles: (Omit<MineRec, 'g' | 't' | 'opp' | 'site'> & { id: string })[] = []
  for (const f of found) { if (puzzles.length >= 3) break; if (!f.k) continue; puzzles.push({ id: 'me:' + G.id + ':' + f.k, f: fens[f.k - 1], m: c.uci(ms[f.k - 1]) + ' ' + c.uci(f.bm), th: f.cat, mo: f.mo, s: f.san, b: f.bsan, mv: Math.floor(f.k / 2) + 1, l: Math.round(f.loss), ev: Math.round(ev[f.k]) }) }
  const top = found.slice(0, 3).map((f) => { const x: TopMistake = { mv: Math.floor(f.k / 2) + 1, s: f.san, b: f.bsan, l: Math.round(f.loss), cat: f.cat, key: f.key }; if (tm && tm.sp[f.k] != null) { x.t = Math.round(tm.sp[f.k]); x.r = Math.round(clk![f.k]) } return x })
  let tmOut: TimeRec | null = null; if (tm) { const { sp, ...rest } = tm; void sp; tmOut = rest }
  return { mist: found.length, blun, ob, cats, mos, max, top, puzzles, tm: tmOut }
}
