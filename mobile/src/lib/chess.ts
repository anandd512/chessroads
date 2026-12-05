// Chess rules: a faithful TypeScript port of the web app's core (index.html, <script id="core">).
// 0x88 board, legal moves, SAN/UCI. Keep this in step with the web version: content (repertoire
// lines, puzzles, lessons) is validated against that code, so the two must agree on every move.

export const EMPTY = 0, P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6, BLACK = 8
const PCH = ' pnbrqk'
const NOFF = [-33, -31, -18, -14, 14, 18, 31, 33]
const KOFF = [-17, -16, -15, -1, 1, 15, 16, 17]
const BOFF = [-17, -15, 15, 17]
const ROFF = [-16, -1, 1, 16]
export const sqName = (s: number) => 'abcdefgh'[s & 7] + (8 - (s >> 4))
export const sqFrom = (n: string) => (8 - parseInt(n[1], 10)) * 16 + 'abcdefgh'.indexOf(n[0])
export const colorOf = (p: number) => (p & 8 ? 1 : 0)
export const typeOf = (p: number) => p & 7

// Zobrist keys, seeded exactly like the web app.
let seed = 1234567
function rnd() { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed >>> 0 }
const ZP: number[][][] = []
for (let p = 0; p < 16; p++) { ZP[p] = []; for (let s = 0; s < 128; s++) ZP[p][s] = [rnd(), rnd()] }
const ZSIDE = [rnd(), rnd()], ZC: number[][] = [], ZE: number[][] = []
for (let i = 0; i < 16; i++) ZC[i] = [rnd(), rnd()]
for (let i = 0; i < 8; i++) ZE[i] = [rnd(), rnd()]

export type Flag = '' | 'b' | 'c' | 'e' | 'k' | 'q'
export interface Move { from: number; to: number; piece: number; cap: number; flag: Flag; promo: number }
interface Hist { m: Move; castle: number; ep: number; half: number; k0: number; k1: number }
export type Status = 'checkmate' | 'stalemate' | 'fifty' | 'insufficient' | 'repetition' | null

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const CMASK: Record<number, number> = { 0x74: 1 | 2, 0x77: 1, 0x70: 2, 0x04: 4 | 8, 0x07: 4, 0x00: 8 }

export class Chess {
  b!: Int8Array
  ks!: number[]
  turn!: number
  castle!: number
  ep!: number
  half!: number
  full!: number
  hist!: Hist[]
  keys!: string[]
  k0 = 0
  k1 = 0

  constructor(fen?: string | null) { this.load(fen || START_FEN) }

  load(fen: string) {
    const f = fen.trim().split(/\s+/); this.b = new Int8Array(128); this.ks = [-1, -1]
    let r = 0, c = 0
    for (const ch of f[0]) {
      if (ch === '/') { r++; c = 0; continue }
      if (ch >= '1' && ch <= '8') { c += +ch; continue }
      const lo = ch.toLowerCase(); const t = PCH.indexOf(lo); const p = t | (ch === lo ? BLACK : 0); const s = r * 16 + c
      this.b[s] = p; if (t === K) this.ks[colorOf(p)] = s; c++
    }
    this.turn = f[1] === 'b' ? 1 : 0; this.castle = 0; const cs = f[2] || '-'
    if (cs.includes('K')) this.castle |= 1; if (cs.includes('Q')) this.castle |= 2
    if (cs.includes('k')) this.castle |= 4; if (cs.includes('q')) this.castle |= 8
    this.ep = f[3] && f[3] !== '-' ? sqFrom(f[3]) : -1; this.half = +(f[4] || 0); this.full = +(f[5] || 1)
    this.hist = []; this.keys = []; this.computeKey(); this.keys.push(this.k0 + '_' + this.k1)
  }

  computeKey() {
    let a = 0, b = 0
    for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue } const p = this.b[s]; if (p) { a ^= ZP[p][s][0]; b ^= ZP[p][s][1] } }
    if (this.turn) { a ^= ZSIDE[0]; b ^= ZSIDE[1] }
    a ^= ZC[this.castle][0]; b ^= ZC[this.castle][1]
    if (this.ep >= 0) { a ^= ZE[this.ep & 7][0]; b ^= ZE[this.ep & 7][1] }
    this.k0 = a >>> 0; this.k1 = b >>> 0
  }

  fen() {
    let o = ''
    for (let r = 0; r < 8; r++) {
      let e = 0
      for (let c = 0; c < 8; c++) { const p = this.b[r * 16 + c]; if (!p) { e++; continue } if (e) { o += e; e = 0 } const ch = PCH[typeOf(p)]; o += p & 8 ? ch : ch.toUpperCase() }
      if (e) o += e; if (r < 7) o += '/'
    }
    let cs = ''
    if (this.castle & 1) cs += 'K'; if (this.castle & 2) cs += 'Q'; if (this.castle & 4) cs += 'k'; if (this.castle & 8) cs += 'q'
    return o + ' ' + (this.turn ? 'b' : 'w') + ' ' + (cs || '-') + ' ' + (this.ep >= 0 ? sqName(this.ep) : '-') + ' ' + this.half + ' ' + this.full
  }

  attacked(s: number, by: number) {
    const b = this.b, bc = by ? BLACK : 0
    if (by === 0) { if (!((s + 15) & 0x88) && b[s + 15] === P) return true; if (!((s + 17) & 0x88) && b[s + 17] === P) return true }
    else { if (!((s - 15) & 0x88) && b[s - 15] === (P | BLACK)) return true; if (!((s - 17) & 0x88) && b[s - 17] === (P | BLACK)) return true }
    for (const o of NOFF) { const t = s + o; if (!(t & 0x88) && b[t] === (N | bc)) return true }
    for (const o of KOFF) { const t = s + o; if (!(t & 0x88) && b[t] === (K | bc)) return true }
    for (const o of BOFF) { let t = s + o; while (!(t & 0x88)) { const p = b[t]; if (p) { if (p === (B | bc) || p === (Q | bc)) return true; break } t += o } }
    for (const o of ROFF) { let t = s + o; while (!(t & 0x88)) { const p = b[t]; if (p) { if (p === (R | bc) || p === (Q | bc)) return true; break } t += o } }
    return false
  }

  inCheck(c?: number) { if (c === undefined) c = this.turn; return this.attacked(this.ks[c], c ^ 1) }

  pseudo(capsOnly?: boolean): Move[] {
    const b = this.b, us = this.turn, mv: Move[] = []
    const add = (f: number, t: number, fl?: Flag, pr?: number) =>
      mv.push({ from: f, to: t, piece: b[f], cap: fl === 'e' ? P | (us ? 0 : BLACK) : b[t], flag: fl || '', promo: pr || 0 })
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue }
      const p = b[s]; if (!p || colorOf(p) !== us) continue; const t = typeOf(p)
      if (t === P) {
        const dir = us ? 16 : -16, start = us ? 1 : 6, last = us ? 7 : 0; const one = s + dir
        const pushP = (f: number, to: number, fl: Flag) => { if (to >> 4 === last) { for (const pr of [Q, N, R, B]) add(f, to, fl, pr) } else add(f, to, fl) }
        if (!capsOnly || one >> 4 === last) { if (!(one & 0x88) && !b[one]) { pushP(s, one, ''); if (!capsOnly && s >> 4 === start && !b[one + dir]) add(s, one + dir, 'b') } }
        for (const d of [dir - 1, dir + 1]) { const to = s + d; if (to & 0x88) continue; if (b[to] && colorOf(b[to]) !== us) pushP(s, to, 'c'); else if (to === this.ep) add(s, to, 'e') }
      } else {
        const offs = t === N ? NOFF : t === B ? BOFF : t === R ? ROFF : KOFF
        const slide = t === B || t === R || t === Q; const os = t === Q ? KOFF : offs
        for (const o of os) { let to = s + o; while (!(to & 0x88)) { const q = b[to]; if (q) { if (colorOf(q) !== us) add(s, to, 'c'); break } if (!capsOnly) add(s, to, ''); if (!slide) break; to += o } }
        if (t === K && !capsOnly) {
          const r = us ? 0 : 7 * 16
          if (s === r + 4) {
            if (this.castle & (us ? 4 : 1) && !b[r + 5] && !b[r + 6] && b[r + 7] === (R | (us ? BLACK : 0)) && !this.attacked(r + 4, us ^ 1) && !this.attacked(r + 5, us ^ 1) && !this.attacked(r + 6, us ^ 1)) add(s, r + 6, 'k')
            if (this.castle & (us ? 8 : 2) && !b[r + 3] && !b[r + 2] && !b[r + 1] && b[r] === (R | (us ? BLACK : 0)) && !this.attacked(r + 4, us ^ 1) && !this.attacked(r + 3, us ^ 1) && !this.attacked(r + 2, us ^ 1)) add(s, r + 2, 'q')
          }
        }
      }
    }
    return mv
  }

  make(m: Move) {
    const b = this.b, us = this.turn
    this.hist.push({ m, castle: this.castle, ep: this.ep, half: this.half, k0: this.k0, k1: this.k1 })
    b[m.to] = m.promo ? m.promo | (us ? BLACK : 0) : m.piece; b[m.from] = 0
    if (m.flag === 'e') b[m.to + (us ? -16 : 16)] = 0
    if (m.flag === 'k') { b[m.to - 1] = b[m.to + 1]; b[m.to + 1] = 0 }
    if (m.flag === 'q') { b[m.to + 1] = b[m.to - 2]; b[m.to - 2] = 0 }
    if (typeOf(m.piece) === K) this.ks[us] = m.to
    this.castle &= ~((CMASK[m.from] || 0) | (CMASK[m.to] || 0))
    this.ep = m.flag === 'b' ? (m.from + m.to) >> 1 : -1
    this.half = typeOf(m.piece) === P || m.cap ? 0 : this.half + 1
    if (us) this.full++
    this.turn ^= 1; this.computeKey(); this.keys.push(this.k0 + '_' + this.k1)
  }

  undo(): Move | null {
    const h = this.hist.pop(); if (!h) return null
    const m = h.m, b = this.b; this.turn ^= 1; const us = this.turn; this.keys.pop()
    b[m.from] = m.piece; b[m.to] = m.flag === 'e' ? 0 : m.cap
    if (m.flag === 'e') b[m.to + (us ? -16 : 16)] = m.cap
    if (m.flag === 'k') { b[m.to + 1] = b[m.to - 1]; b[m.to - 1] = 0 }
    if (m.flag === 'q') { b[m.to - 2] = b[m.to + 1]; b[m.to + 1] = 0 }
    if (typeOf(m.piece) === K) this.ks[us] = m.from
    this.castle = h.castle; this.ep = h.ep; this.half = h.half; this.k0 = h.k0; this.k1 = h.k1
    if (us) this.full--
    return m
  }

  moves(capsOnly?: boolean): Move[] {
    const out: Move[] = []
    for (const m of this.pseudo(capsOnly)) { this.make(m); if (!this.attacked(this.ks[this.turn ^ 1], this.turn)) out.push(m); this.undo() }
    return out
  }

  san(m: Move, legal?: Move[]) {
    legal = legal || this.moves(); let s: string; const t = typeOf(m.piece)
    if (m.flag === 'k') s = 'O-O'
    else if (m.flag === 'q') s = 'O-O-O'
    else if (t === P) { s = m.cap ? 'abcdefgh'[m.from & 7] + 'x' : ''; s += sqName(m.to); if (m.promo) s += '=' + PCH[m.promo].toUpperCase() }
    else {
      s = PCH[t].toUpperCase()
      const amb = legal.filter((o) => o.to === m.to && o.piece === m.piece && o.from !== m.from)
      if (amb.length) {
        const sf = amb.some((o) => (o.from & 7) === (m.from & 7)), sr = amb.some((o) => o.from >> 4 === m.from >> 4)
        if (!sf) s += 'abcdefgh'[m.from & 7]; else if (!sr) s += 8 - (m.from >> 4); else s += sqName(m.from)
      }
      if (m.cap) s += 'x'; s += sqName(m.to)
    }
    this.make(m); if (this.inCheck()) s += this.moves().length ? '+' : '#'; this.undo()
    return s
  }

  findSan(str: string): Move | null {
    const clean = (x: string) => x.replace(/[+#!?]/g, '').replace(/0/g, 'O').replace(/=/, '')
    const c = clean(str); const L = this.moves()
    for (const m of L) if (clean(this.san(m, L)) === c) return m
    // Tolerate over-specified or loosely written piece moves (e.g. "Nge7" when the other knight is pinned, "Nd5" for "Nxd5").
    const mm = /^([NBRQK])([a-h])?([1-8])?x?([a-h][1-8])$/.exec(c)
    if (mm) {
      const t = PCH.indexOf(mm[1].toLowerCase()), to = sqFrom(mm[4])
      const hits = L.filter((m) => typeOf(m.piece) === t && m.to === to && (!mm[2] || 'abcdefgh'[m.from & 7] === mm[2]) && (!mm[3] || String(8 - (m.from >> 4)) === mm[3]))
      if (hits.length === 1) return hits[0]
    }
    return null
  }

  findUci(u: string): Move | null {
    const f = sqFrom(u.slice(0, 2)), t = sqFrom(u.slice(2, 4)), pr = u[4] ? PCH.indexOf(u[4]) : 0
    return this.moves().find((m) => m.from === f && m.to === t && (m.promo || 0) === pr) || null
  }

  uci(m: Move) { return sqName(m.from) + sqName(m.to) + (m.promo ? PCH[m.promo] : '') }

  repetitions() { const k = this.keys[this.keys.length - 1]; let n = 0; for (const x of this.keys) if (x === k) n++; return n }

  insufficient() {
    const pcs: [number, number][] = []
    for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue } const p = this.b[s]; if (p && typeOf(p) !== K) pcs.push([typeOf(p), s]) }
    if (!pcs.length) return true
    if (pcs.length === 1 && (pcs[0][0] === N || pcs[0][0] === B)) return true
    if (pcs.every((x) => x[0] === B)) { const c = pcs.map((x) => ((x[1] >> 4) + (x[1] & 7)) & 1); return c.every((v) => v === c[0]) }
    return false
  }

  status(): Status {
    const L = this.moves()
    if (!L.length) return this.inCheck() ? 'checkmate' : 'stalemate'
    if (this.half >= 100) return 'fifty'
    if (this.insufficient()) return 'insufficient'
    if (this.repetitions() >= 3) return 'repetition'
    return null
  }

  lastMove(): Move | null { return this.hist.length ? this.hist[this.hist.length - 1].m : null }
}

// Piece values (used to judge exchanges) and the score used for mates.
export const VAL = [0, 100, 320, 330, 500, 900, 0]
export const MATE = 100000
export const PNAME: Record<number, string> = { 1: 'pawn', 2: 'knight', 3: 'bishop', 4: 'rook', 5: 'queen', 6: 'king' }

export function moveText(sans: string[], startPly: number) {
  const o: string[] = []
  sans.forEach((s, i) => {
    const ply = startPly + i
    if (ply % 2 === 0) o.push(ply / 2 + 1 + '.' + s)
    else o.push(i === 0 ? Math.floor(ply / 2) + 1 + '...' + s : s)
  })
  return o.join(' ')
}

// Static exchange: net material won by the side making `first`, if both sides then recapture sensibly on that square.
export function seeNet(g: Chess, first: Move) {
  const gains = [VAL[typeOf(first.cap)] || 0]; let n = 0; g.make(first); n++; const sq = first.to
  for (let d = 1; d < 32; d++) {
    const caps = g.moves(true).filter((m) => m.to === sq && m.cap); if (!caps.length) break
    caps.sort((a, b) => (VAL[typeOf(a.piece)] || 2e3) - (VAL[typeOf(b.piece)] || 2e3))
    const m = caps[0]; gains[d] = (VAL[typeOf(m.cap)] || 0) - gains[d - 1]; g.make(m); n++
  }
  while (n--) g.undo()
  for (let d = gains.length - 1; d > 0; d--) gains[d - 1] = -Math.max(-gains[d - 1], gains[d])
  return gains[0]
}

// g: position after the user's move (opponent to move). score: engine score from the opponent's point of view.
// Only claims material is lost when the exchange really loses material. Same wording as the web coach.
export function replyVerdict(g: Chess, reply: Move, score: number): { serious: boolean; text: string } {
  const pre = (g.turn ? '…' : '') + g.san(reply)
  if (score > MATE - 200) return { serious: true, text: `That allows mate, starting with ${pre}.` }
  const last = g.lastMove(); const mine = last && last.cap ? VAL[typeOf(last.cap)] : 0
  if (reply.cap) {
    const net = mine - seeNet(g, reply); const v = VAL[typeOf(reply.cap)]
    if (v >= 100 && net <= -(v - 60)) return { serious: true, text: `Your opponent replies ${pre}, winning your ${PNAME[typeOf(reply.cap)]} on ${sqName(reply.to)}.` }
    if (net <= -80) { const p = Math.max(1, Math.round(-net / 100)); return { serious: true, text: `Your opponent replies ${pre}, and you come out about ${p} pawn${p > 1 ? 's' : ''} down.` } }
    if (score >= 250) return { serious: true, text: `Your opponent replies ${pre}. Material stays level for now, but your position falls apart.` }
    return { serious: false, text: `Your opponent replies ${pre}. Material stays level – it isn’t a blunder, but there is a stronger move.` }
  }
  if (score >= 250) return { serious: true, text: `Your opponent replies ${pre}, and you can’t avoid losing material or the advantage.` }
  if (score >= 100) return { serious: true, text: `Your opponent replies ${pre}, and your position gets clearly worse.` }
  return { serious: false, text: `Your opponent would reply ${pre}. Your move isn’t a blunder, but there is a stronger one.` }
}

export function clampScore(s: number) { if (s > MATE - 500) return 3000; if (s < -MATE + 500) return -3000; return s }
