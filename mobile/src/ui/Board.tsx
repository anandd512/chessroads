// The chess board. Tap a piece then a square, or drag. Touches that start on empty squares fall through, so a board
// inside a scroll view still scrolls (web review B26). With VoiceOver on, every square is a button you can play from.
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { AccessibilityInfo, Animated, LayoutChangeEvent, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native'
import Svg, { Line as SvgLine, Polygon } from 'react-native-svg'
import { Chess, Move, colorOf, typeOf, sqName, PNAME, Q, R, B, N } from '../lib/chess'
import { haptic } from '../lib/device'
import { font, useTheme } from './theme'
import { T } from './kit'

export interface Arrow { from: number; to: number; color?: string }
export interface BoardProps {
  game: Chess
  /** Bump whenever the game changes (Chess is mutated in place). */
  ply: number
  orient: 0 | 1
  movable: null | 0 | 1 | 'any'
  arrows?: Arrow[]
  hintSq?: number
  onMove?: (m: Move) => void
}

// Solid glyphs (the "black" set) give the body; the outline glyphs give white pieces their edge.
const SOLID: Record<number, string> = { 1: '♟︎', 2: '♞︎', 3: '♝︎', 4: '♜︎', 5: '♛︎', 6: '♚︎' }
const OUTLINE: Record<number, string> = { 1: '♙︎', 2: '♘︎', 3: '♗︎', 4: '♖︎', 5: '♕︎', 6: '♔︎' }
const WHITE_FILL = '#fbfbf8', INK = '#1d2433'

export function PieceGlyph({ p, size }: { p: number; size: number }) {
  const t = typeOf(p), black = colorOf(p) === 1
  const st = { fontFamily: font.pieces, fontSize: size * 0.84, lineHeight: size, width: size, height: size, textAlign: 'center' as const, includeFontPadding: false }
  return (
    <View style={{ width: size, height: size }} pointerEvents="none">
      <Text allowFontScaling={false} style={[st, { position: 'absolute', color: black ? INK : WHITE_FILL, textShadowColor: black ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.25)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 0.5 }]}>{SOLID[t]}</Text>
      {!black ? <Text allowFontScaling={false} style={[st, { position: 'absolute', color: INK }]}>{OUTLINE[t]}</Text> : null}
    </View>
  )
}

const squares = Array.from({ length: 64 }, (_, i) => i)

export function Board({ game: g, ply, orient, movable, arrows = [], hintSq = -1, onMove }: BoardProps) {
  const c = useTheme()
  const [size, setSize] = useState(0)
  const [sel, setSel] = useState(-1)
  const [promo, setPromo] = useState<Move[] | null>(null)
  const [dragFrom, setDragFrom] = useState(-1)
  const [sr, setSr] = useState(false)
  const [reduceMotion, setReduceMotion] = useState(false)
  const ghost = useRef(new Animated.ValueXY()).current
  const slide = useRef(new Animated.ValueXY()).current
  const userMoved = useRef(false)
  const sq = size / 8

  useEffect(() => {
    AccessibilityInfo.isScreenReaderEnabled().then(setSr); AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion)
    const a = AccessibilityInfo.addEventListener('screenReaderChanged', setSr)
    const b = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion)
    return () => { a.remove(); b.remove() }
  }, [])

  const canMove = movable !== null && (movable === 'any' || g.turn === movable)
  const legal = useMemo(() => (canMove ? g.moves() : []), [g, ply, canMove]) // eslint-disable-line react-hooks/exhaustive-deps
  const targets = useMemo(() => (sel >= 0 ? legal.filter((m) => m.from === sel).map((m) => m.to) : []), [legal, sel])
  const last = g.lastMove()
  const lastKey = last ? `${ply}:${last.from}-${last.to}` : ''
  const chk = g.inCheck() ? g.ks[g.turn] : -1

  // Reset selection whenever the position changes; animate and buzz for the move that produced it.
  useEffect(() => {
    setSel(-1); setPromo(null)
    if (!last) return
    if (g.inCheck()) haptic.capture(); else if (last.cap) haptic.capture(); else haptic.move()
    const byUser = userMoved.current; userMoved.current = false
    if (!byUser && !reduceMotion && sq > 0) {
      const [fc, fr] = disp(last.from), [tc, tr] = disp(last.to)
      slide.setValue({ x: (fc - tc) * sq, y: (fr - tr) * sq })
      Animated.timing(slide, { toValue: { x: 0, y: 0 }, duration: 200, useNativeDriver: true }).start()
    } else slide.setValue({ x: 0, y: 0 })
    if (!byUser) AccessibilityInfo.announceForAccessibility(describeMove(g, last))
  }, [lastKey]) // eslint-disable-line react-hooks/exhaustive-deps

  function disp(s: number): [number, number] { let col = s & 7, row = s >> 4; if (orient) { col = 7 - col; row = 7 - row } return [col, row] }
  function sqAt(x: number, y: number) {
    const col = Math.floor(x / sq), row = Math.floor(y / sq); if (col < 0 || col > 7 || row < 0 || row > 7) return -1
    return orient ? (7 - row) * 16 + (7 - col) : row * 16 + col
  }
  function tryMove(f: number, t: number) {
    const ms = legal.filter((m) => m.from === f && m.to === t); setSel(-1)
    if (!ms.length) return
    if (ms.length > 1) { setPromo(ms); return }
    userMoved.current = true; onMove?.(ms[0])
  }
  function ownPiece(s: number) { const p = g.b[s]; return !!p && colorOf(p) === g.turn }

  // Gesture handling lives in refs so the responder (created once) always sees current state.
  const st = useRef({ sel, targets, canMove, sq, dragFrom, moved: false, start: { x: 0, y: 0 } })
  st.current.sel = sel; st.current.targets = targets; st.current.canMove = canMove; st.current.sq = sq; st.current.dragFrom = dragFrom
  const fns = useRef({ sqAt, tryMove, ownPiece }); fns.current = { sqAt, tryMove, ownPiece }

  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: (e) => {
      const s0 = st.current; if (!s0.canMove || promo) return false
      const s = fns.current.sqAt(e.nativeEvent.locationX, e.nativeEvent.locationY)
      return s >= 0 && (fns.current.ownPiece(s) || (s0.sel >= 0 && s0.targets.includes(s)))
    },
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      const { locationX: x, locationY: y } = e.nativeEvent; const s0 = st.current; s0.moved = false; s0.start = { x, y }
      const s = fns.current.sqAt(x, y)
      if (s0.sel >= 0 && s0.targets.includes(s)) { fns.current.tryMove(s0.sel, s); return }
      if (fns.current.ownPiece(s)) { haptic.select(); setSel(s); setDragFrom(s); ghost.setValue({ x: x - s0.sq / 2, y: y - s0.sq * 0.9 }) }
    },
    onPanResponderMove: (e) => {
      const s0 = st.current; if (s0.dragFrom < 0) return
      const { locationX: x, locationY: y } = e.nativeEvent
      if (!s0.moved && Math.hypot(x - s0.start.x, y - s0.start.y) > 6) s0.moved = true
      ghost.setValue({ x: x - s0.sq / 2, y: y - s0.sq * 0.9 })
    },
    onPanResponderRelease: (e) => {
      const s0 = st.current; const from = s0.dragFrom; setDragFrom(-1)
      if (from < 0 || !s0.moved) return // a tap: keep the piece selected
      const s = fns.current.sqAt(e.nativeEvent.locationX, e.nativeEvent.locationY)
      if (s >= 0 && s !== from && s0.targets.includes(s)) fns.current.tryMove(from, s)
    },
    onPanResponderTerminate: () => setDragFrom(-1),
  }), [promo]) // eslint-disable-line react-hooks/exhaustive-deps

  function onLayout(e: LayoutChangeEvent) { const w = Math.floor(e.nativeEvent.layout.width); if (w !== size) setSize(w) }

  // VoiceOver: activate squares one by one.
  function srActivate(s: number) {
    if (!canMove) { AccessibilityInfo.announceForAccessibility('Not your turn to move.'); return }
    if (sel >= 0 && targets.includes(s)) { tryMove(sel, s); return }
    if (ownPiece(s)) { setSel(s); const n = legal.filter((m) => m.from === s).length; AccessibilityInfo.announceForAccessibility(`Selected ${PNAME[typeOf(g.b[s])]} on ${sqName(s)}. ${n ? n + ' legal moves.' : 'No legal moves.'}`) }
    else setSel(-1)
  }
  function sqLabel(s: number) { const p = g.b[s]; return sqName(s) + (p ? ', ' + (p & 8 ? 'black ' : 'white ') + PNAME[typeOf(p)] : ', empty') + (targets.includes(s) ? ', legal move' : '') + (s === sel ? ', selected' : '') }

  const ax = (s: number) => { const [col, row] = disp(s); return { left: col * sq, top: row * sq } }

  return (
    <View onLayout={onLayout} style={{ width: '100%', aspectRatio: 1 }}>
      {size > 0 ? (
        <View style={{ width: size, height: size, borderRadius: 6, overflow: 'hidden' }} {...(sr ? {} : responder.panHandlers)}
          accessible={!sr} accessibilityLabel={sr ? undefined : describeBoard(g)}>
          {squares.map((i) => {
            const row = i >> 3, col = i & 7; const s = orient ? (7 - row) * 16 + (7 - col) : row * 16 + col
            const light = (((s >> 4) + (s & 7)) & 1) === 0; const p = g.b[s]
            const isLast = !!last && (s === last.from || s === last.to)
            const cell = (
              <View style={{ position: 'absolute', left: col * sq, top: row * sq, width: sq, height: sq, backgroundColor: light ? c.sqL : c.sqD }} pointerEvents={sr ? 'auto' : 'none'}>
                {s === chk ? <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(232,88,77,0.55)', borderRadius: sq / 2 }]} /> : null}
                {isLast ? <View style={[StyleSheet.absoluteFill, { backgroundColor: c.hl }]} /> : null}
                {s === sel ? <View style={[StyleSheet.absoluteFill, { backgroundColor: c.sel }]} /> : null}
                {s === hintSq ? <View style={[StyleSheet.absoluteFill, { backgroundColor: c.hint }]} /> : null}
                {col === 0 ? <Text allowFontScaling={false} style={[styles.coord, { left: 3, top: 1, fontSize: Math.max(9, sq * 0.2), color: light ? c.coL : c.coD }]}>{8 - (s >> 4)}</Text> : null}
                {row === 7 ? <Text allowFontScaling={false} style={[styles.coord, { right: 3, bottom: 0, fontSize: Math.max(9, sq * 0.2), color: light ? c.coL : c.coD }]}>{'abcdefgh'[s & 7]}</Text> : null}
                {targets.includes(s) ? (p
                  ? <View style={{ position: 'absolute', left: sq * 0.04, top: sq * 0.04, width: sq * 0.92, height: sq * 0.92, borderRadius: sq, borderWidth: Math.max(3, sq * 0.08), borderColor: c.dot }} />
                  : <View style={{ position: 'absolute', left: sq * 0.36, top: sq * 0.36, width: sq * 0.28, height: sq * 0.28, borderRadius: sq, backgroundColor: c.dot }} />) : null}
              </View>
            )
            if (!sr) return <React.Fragment key={i}>{cell}</React.Fragment>
            return (
              <Pressable key={i} onPress={() => srActivate(s)} accessibilityRole="button" accessibilityLabel={sqLabel(s)} style={{ position: 'absolute', left: col * sq, top: row * sq, width: sq, height: sq }}>
                <View style={{ width: sq, height: sq, backgroundColor: light ? c.sqL : c.sqD }}>
                  {isLast ? <View style={[StyleSheet.absoluteFill, { backgroundColor: c.hl }]} /> : null}
                  {s === sel ? <View style={[StyleSheet.absoluteFill, { backgroundColor: c.sel }]} /> : null}
                </View>
              </Pressable>
            )
          })}
          {/* pieces */}
          {squares.map((i) => {
            const row = i >> 3, col = i & 7; const s = orient ? (7 - row) * 16 + (7 - col) : row * 16 + col; const p = g.b[s]
            if (!p) return null
            const animated = last && s === last.to
            const pos = ax(s)
            return (
              <Animated.View key={'p' + s} pointerEvents="none" style={{ position: 'absolute', ...pos, width: sq, height: sq, opacity: dragFrom === s ? 0.3 : 1, transform: animated ? slide.getTranslateTransform() : [] }}>
                <PieceGlyph p={p} size={sq} />
              </Animated.View>
            )
          })}
          {arrows.length ? <Arrows arrows={arrows} size={size} orient={orient} color={c.arrow} /> : null}
          {dragFrom >= 0 && g.b[dragFrom] ? (
            <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: sq * 1.25, height: sq * 1.25, transform: ghost.getTranslateTransform() }}>
              <PieceGlyph p={g.b[dragFrom]} size={sq * 1.25} />
            </Animated.View>
          ) : null}
          {promo ? (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim, alignItems: 'center', justifyContent: 'center' }]}>
              <View style={{ backgroundColor: c.surface, borderRadius: 14, padding: 12, gap: 10, width: '78%' }} accessibilityViewIsModal>
                <T v="headline" style={{ textAlign: 'center' }}>Promote to</T>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {[Q, R, B, N].map((pr) => {
                    const m = promo.find((x) => x.promo === pr)!
                    return (
                      <Pressable key={pr} accessibilityRole="button" accessibilityLabel={'Promote to ' + PNAME[pr]} onPress={() => { setPromo(null); userMoved.current = true; onMove?.(m) }}
                        style={({ pressed }) => ({ flex: 1, aspectRatio: 1, borderRadius: 10, backgroundColor: pressed ? c.sel : c.sqL, alignItems: 'center', justifyContent: 'center' })}>
                        <PieceGlyph p={pr | (g.turn ? 8 : 0)} size={sq * 0.95} />
                      </Pressable>
                    )
                  })}
                </View>
                <Pressable onPress={() => setPromo(null)} accessibilityRole="button" style={{ alignItems: 'center', paddingVertical: 6 }}><T v="subhead" color={c.muted}>Cancel</T></Pressable>
              </View>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  )
}

function Arrows({ arrows, size, orient, color }: { arrows: Arrow[]; size: number; orient: 0 | 1; color: string }) {
  const xy = (s: number) => { let col = s & 7, row = s >> 4; if (orient) { col = 7 - col; row = 7 - row } return [col + 0.5, row + 0.5] }
  return (
    <Svg width={size} height={size} viewBox="0 0 8 8" style={StyleSheet.absoluteFill} pointerEvents="none">
      {arrows.map((a, i) => {
        const [x1, y1] = xy(a.from), [x2, y2] = xy(a.to); const col = a.color || color
        const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L; const ex = x2 - ux * 0.32, ey = y2 - uy * 0.32; const px = -uy, py = ux
        return (
          <React.Fragment key={i}>
            <SvgLine x1={x1 + ux * 0.2} y1={y1 + uy * 0.2} x2={ex} y2={ey} stroke={col} strokeWidth={0.17} strokeLinecap="round" />
            <Polygon points={`${x2 - ux * 0.05},${y2 - uy * 0.05} ${ex - ux * 0.12 + px * 0.3},${ey - uy * 0.12 + py * 0.3} ${ex - ux * 0.12 - px * 0.3},${ey - uy * 0.12 - py * 0.3}`} fill={col} />
          </React.Fragment>
        )
      })}
    </Svg>
  )
}

function describeMove(g: Chess, m: Move) {
  return `${g.turn ? 'White' : 'Black'} played ${PNAME[typeOf(m.piece)]} ${sqName(m.from)} to ${sqName(m.to)}${m.cap ? ', capturing' : ''}${g.inCheck() ? ', check' : ''}.`
}
export function describeBoard(g: Chess) {
  const o: Record<number, [number, string][]> = { 0: [], 1: [] }
  for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue } const p = g.b[s]; if (p) o[colorOf(p)].push([typeOf(p), PNAME[typeOf(p)] + ' ' + sqName(s)]) }
  const list = (k: number) => o[k].sort((a, b) => b[0] - a[0]).map((x) => x[1]).join(', ')
  return `Chess board. ${g.turn ? 'Black' : 'White'} to move${g.inCheck() ? ', in check' : ''}. White: ${list(0)}. Black: ${list(1)}.`
}

const styles = StyleSheet.create({ coord: { position: 'absolute', fontFamily: font.sansHeavy } })
