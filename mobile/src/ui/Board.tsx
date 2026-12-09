// The chess board: glyph pieces, board colours and coordinates (Board settings), pieces that glide between squares,
// drag with a lifted piece and a hover outline, a pop-out promotion column, and a move list you can step back
// through. Touches that start on empty squares fall through, so a board inside a scroll view still scrolls (web
// review B26). With VoiceOver on, every square is a button you can play from. Mirrors the website's BoardView.
import React, { memo, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, LayoutChangeEvent, PanResponder, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native'
import Svg, { Defs, Polygon, Polyline, RadialGradient, Rect, Stop } from 'react-native-svg'
import { router } from 'expo-router'
import { Chess, Move, colorOf, typeOf, sqName, PNAME, Q, R, B, N } from '../lib/chess'
import { haptic } from '../lib/device'
import { font, useTheme } from './theme'
import { Icon } from './kit'
import { BOARD_THEMES, BOARD_FX, animMs, useBoardPrefs } from './boardPrefs'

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
  /** Move list under the board (default on; Board settings can also hide it everywhere). */
  showMoves?: boolean
  /** Toolbar with flip and Board settings (default on). Off for static demo boards. */
  toolbar?: boolean
}


// Solid glyphs (the "black" set) give the body; the outline glyphs give white pieces their edge.
const SOLID: Record<number, string> = { 1: '♟︎', 2: '♞︎', 3: '♝︎', 4: '♜︎', 5: '♛︎', 6: '♚︎' }
const OUTLINE: Record<number, string> = { 1: '♙︎', 2: '♘︎', 3: '♗︎', 4: '♖︎', 5: '♕︎', 6: '♔︎' }
const WHITE_FILL = '#fbfbf8', INK = '#1d2433'

export const PieceGlyph = memo(function PieceGlyph({ p, size }: { p: number; size: number }) {
  const t = typeOf(p), black = colorOf(p) === 1
  const st = { fontFamily: font.pieces, fontSize: size * 0.84, lineHeight: size, width: size, height: size, textAlign: 'center' as const, includeFontPadding: false }
  return (
    <View style={{ width: size, height: size }} pointerEvents="none">
      <Text allowFontScaling={false} style={[st, { position: 'absolute', color: black ? INK : WHITE_FILL, textShadowColor: black ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.25)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 0.5 }]}>{SOLID[t]}</Text>
      {!black ? <Text allowFontScaling={false} style={[st, { position: 'absolute', color: INK }]}>{OUTLINE[t]}</Text> : null}
    </View>
  )
})

// Identity for Chess objects, so a new game (a new puzzle, a restart) doesn't animate from the old position.
const gameIds = new WeakMap<Chess, number>(); let nextGameId = 1
const gameId = (g: Chess) => { let i = gameIds.get(g); if (!i) { i = nextGameId++; gameIds.set(g, i) } return i }

/** The position after `n` moves of g's history (undo, copy, redo). */
function snapshot(g: Chess, n: number | null) {
  if (n == null || n >= g.hist.length) return { b: g.b, last: g.lastMove(), chk: g.inCheck() ? g.ks[g.turn] : -1, hist: false }
  const ms: Move[] = []; while (g.hist.length > n) ms.push(g.undo()!)
  const v = { b: g.b.slice(), last: g.lastMove(), chk: g.inCheck() ? g.ks[g.turn] : -1, hist: true }
  for (let i = ms.length - 1; i >= 0; i--) g.make(ms[i])
  return v
}
type SanEntry = { m: Move; san: string }
function sansOf(g: Chess, cache: { g: Chess | null; list: SanEntry[] }) {
  if (cache.g !== g) { cache.g = g; cache.list = [] }
  const C = cache.list, H = g.hist; let k = 0; while (k < C.length && k < H.length && C[k].m === H[k].m) k++; C.length = k
  if (k === H.length) return C
  const ms: Move[] = []; for (let i = H.length; i > k; i--) ms.push(g.undo()!)
  for (let i = ms.length - 1; i >= 0; i--) { C.push({ m: ms[i], san: g.san(ms[i]) }); g.make(ms[i]) }
  return C
}

interface Ent { id: number; p: number; s: number; xy: Animated.ValueXY; op: Animated.Value; z: number; leaving?: boolean }
const squares = Array.from({ length: 64 }, (_, i) => i)

export function Board({ game: g, ply, orient: baseOrient, movable, arrows = [], hintSq = -1, onMove, showMoves = true, toolbar = true }: BoardProps) {
  const c = useTheme(); const bp = useBoardPrefs()
  const [, LIGHT, DARK] = BOARD_THEMES[bp.theme]
  const [width, setWidth] = useState(0)
  // Flip is per board and resets when the screen hands the board a new side to play.
  const [fl, setFl] = useState({ base: baseOrient, flip: false }); if (fl.base !== baseOrient) setFl({ base: baseOrient, flip: false })
  const orient = (baseOrient ^ (fl.base === baseOrient && fl.flip ? 1 : 0)) as 0 | 1
  const gutter = bp.coords === 'outside' ? 16 : 0
  const size = Math.max(0, width - gutter); const sq = size / 8
  const [sel, setSel] = useState(-1)
  const [promo, setPromo] = useState<Move[] | null>(null)
  const [drag, setDrag] = useState<{ from: number; over: number } | null>(null)
  const [view, setView] = useState<number | null>(null)
  const [sr, setSr] = useState(false)
  const [reduceMotion, setReduceMotion] = useState(false)
  const [, force] = useReducer((x: number) => x + 1, 0)
  const ghost = useRef(new Animated.ValueXY()).current
  const ghostScale = useRef(new Animated.Value(1)).current
  const userMoved = useRef(false); const dropped = useRef(-1)
  const sanCache = useRef<{ g: Chess | null; list: SanEntry[] }>({ g: null, list: [] })
  const stripRef = useRef<ScrollViewInstance>(null)
  const dur = animMs(bp.anim, reduceMotion)

  useEffect(() => {
    AccessibilityInfo.isScreenReaderEnabled().then(setSr); AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion)
    const a = AccessibilityInfo.addEventListener('screenReaderChanged', setSr)
    const b = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion)
    return () => { a.remove(); b.remove() }
  }, [])

  // A new position (a move, a takeback, a new game) leaves history view and clears the selection.
  const gid = gameId(g); const posKey = `${gid}:${g.hist.length}:${ply}`
  const [pk, setPk] = useState(posKey)
  if (pk !== posKey) { setPk(posKey); setView(null); setSel(-1); setPromo(null); setDrag(null) }
  const V = snapshot(g, view)
  const canMove = movable !== null && view == null && (movable === 'any' || g.turn === movable)
  const legal = useMemo(() => (canMove ? g.moves() : []), [g, ply, canMove]) // eslint-disable-line react-hooks/exhaustive-deps
  const targets = useMemo(() => (sel >= 0 ? legal.filter((m) => m.from === sel).map((m) => m.to) : []), [legal, sel])
  const last = g.lastMove()
  const lastKey = last ? `${posKey}:${last.from}-${last.to}` : ''

  // Feedback for the move that produced the position: haptics by kind, and a VoiceOver announcement for replies.
  useEffect(() => {
    if (!last) return
    if (!g.moves().length) haptic.good(); else if (g.inCheck() || last.cap) haptic.capture()
    else if (last.flag === 'k' || last.flag === 'q') { haptic.move(); setTimeout(haptic.move, 90) } else haptic.move()
    const byUser = userMoved.current; userMoved.current = false
    if (!byUser) AccessibilityInfo.announceForAccessibility(describeMove(g, last))
  }, [lastKey]) // eslint-disable-line react-hooks/exhaustive-deps

  function disp(s: number): [number, number] { let col = s & 7, row = s >> 4; if (orient) { col = 7 - col; row = 7 - row } return [col, row] }
  const posOf = (s: number) => { const [col, row] = disp(s); return { x: col * sq, y: row * sq } }
  function sqAt(x: number, y: number) {
    const col = Math.floor(x / sq), row = Math.floor(y / sq); if (col < 0 || col > 7 || row < 0 || row > 7) return -1
    return orient ? (7 - row) * 16 + (7 - col) : row * 16 + col
  }

  // ---- pieces: one element per piece, moved rather than re-created, so moves glide and captures fade ----
  const ents = useRef<Ent[]>([]); const nextId = useRef(1); const pending = useRef<(() => void)[]>([])
  const layout = useRef({ gid: 0, hist: -1, view: null as number | null, orient: -1, size: -1, set: '' })
  {
    const L = layout.current; const posChanged = L.hist !== g.hist.length || L.view !== view || L.gid !== gid
    if (posChanged || L.orient !== orient || L.size !== size) {
      const animate = dur > 0 && L.gid === gid && posChanged && L.orient === orient && L.size === size && size > 0
      const keep: Ent[] = []; const old = new Map<number, Ent>(); for (const e of ents.current) if (!e.leaving) old.set(e.s, e)
      const want: [number, number][] = []
      for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue } const p = V.b[s]; if (!p) continue; const e = old.get(s); if (e && e.p === p) { keep.push(e); old.delete(s) } else want.push([s, p]) }
      const spare = [...old.values()]
      for (const [s, p] of want) {
        let bi = -1, bd = 1e9; spare.forEach((e, i) => { if (e && e.p === p) { const d = Math.hypot((e.s & 7) - (s & 7), (e.s >> 4) - (s >> 4)); if (d < bd) { bd = d; bi = i } } })
        const to = posOf(s)
        if (bi >= 0) {
          const e = spare[bi]; spare.splice(bi, 1); e.s = s; keep.push(e)
          if (animate && s !== dropped.current) { e.z = 2; pending.current.push(() => Animated.timing(e.xy, { toValue: to, duration: dur, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(() => { e.z = 0 })) }
          else { e.xy.setValue(to); e.z = 0 }
        } else {
          const e: Ent = { id: nextId.current++, p, s, xy: new Animated.ValueXY(to), op: new Animated.Value(animate ? 0 : 1), z: 0 }; keep.push(e)
          if (animate) pending.current.push(() => Animated.timing(e.op, { toValue: 1, duration: dur, useNativeDriver: true }).start())
        }
      }
      const leaving: Ent[] = []
      for (const e of spare) { if (animate) { e.leaving = true; leaving.push(e); pending.current.push(() => Animated.timing(e.op, { toValue: 0, duration: dur, useNativeDriver: true }).start(() => { ents.current = ents.current.filter((x) => x !== e); force() })) } }
      for (const e of keep) if (!animate || e.z === 0) e.xy.setValue(posOf(e.s))
      ents.current = [...leaving, ...ents.current.filter((e) => e.leaving && !leaving.includes(e)), ...keep]
      if (!animate) ents.current = keep
      Object.assign(L, { gid, hist: g.hist.length, view, orient, size }); dropped.current = -1
    }
  }
  useEffect(() => { const run = pending.current; pending.current = []; run.forEach((f) => f()) })

  function tryMove(f: number, t: number, how: 'tap' | 'drag') {
    const ms = legal.filter((m) => m.from === f && m.to === t); setSel(-1)
    if (!ms.length) return
    dropped.current = how === 'drag' ? t : -1
    if (ms.length > 1) { setPromo(ms); return }
    userMoved.current = true; onMove?.(ms[0])
  }
  function ownPiece(s: number) { const p = g.b[s]; return !!p && colorOf(p) === g.turn }

  // ---- gestures (the responder is created once, so it reads current state through refs) ----
  const LIFT = 0.6, GROW = 1.6
  const st = useRef({ sel, targets, canMove, sq, drag, moved: false, wasSel: false, start: { x: 0, y: 0 }, promo: false })
  Object.assign(st.current, { sel, targets, canMove, sq, drag, promo: !!promo })
  const fns = useRef({ sqAt, tryMove, ownPiece, posOf }); fns.current = { sqAt, tryMove, ownPiece, posOf }
  const placeGhost = (x: number, y: number) => { const s0 = st.current; const G = s0.sq * GROW; ghost.setValue({ x: x - G / 2, y: y - G / 2 - s0.sq * LIFT }) }

  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: (e) => {
      const s0 = st.current; if (!s0.canMove || s0.promo) return false
      const s = fns.current.sqAt(e.nativeEvent.locationX, e.nativeEvent.locationY)
      return s >= 0 && (fns.current.ownPiece(s) || s0.sel >= 0)
    },
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      const { locationX: x, locationY: y } = e.nativeEvent; const s0 = st.current; s0.moved = false; s0.start = { x, y }
      const s = fns.current.sqAt(x, y)
      if (s0.sel >= 0 && s0.targets.includes(s)) { fns.current.tryMove(s0.sel, s, 'tap'); return }
      if (fns.current.ownPiece(s)) {
        haptic.select(); s0.wasSel = s0.sel === s; setSel(s); setDrag({ from: s, over: s }); placeGhost(x, y)
        ghostScale.setValue(0.85); Animated.spring(ghostScale, { toValue: 1, useNativeDriver: true, speed: 40, bounciness: 6 }).start()
      } else setSel(-1)
    },
    onPanResponderMove: (e) => {
      const s0 = st.current; if (!s0.drag) return
      const { locationX: x, locationY: y } = e.nativeEvent
      if (!s0.moved && Math.hypot(x - s0.start.x, y - s0.start.y) > 6) s0.moved = true
      placeGhost(x, y)
      const over = fns.current.sqAt(x, y - s0.sq * LIFT); if (over !== s0.drag.over) setDrag({ from: s0.drag.from, over })
    },
    onPanResponderRelease: (e) => {
      const s0 = st.current; const d = s0.drag; if (!d) return
      if (!s0.moved) { setDrag(null); if (s0.wasSel) setSel(-1); return } // a tap: select (or deselect) the piece
      const s = fns.current.sqAt(e.nativeEvent.locationX, e.nativeEvent.locationY - s0.sq * LIFT)
      if (s >= 0 && s !== d.from && s0.targets.includes(s)) { setDrag(null); fns.current.tryMove(d.from, s, 'drag'); return }
      // Dropped somewhere it can't go: fly back to its square.
      if (s >= 0 && s !== d.from) haptic.bad()
      const home = fns.current.posOf(d.from); const G = s0.sq * GROW
      Animated.parallel([
        Animated.timing(ghost, { toValue: { x: home.x - (G - s0.sq) / 2, y: home.y - (G - s0.sq) / 2 }, duration: 160, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(ghostScale, { toValue: 1 / GROW, duration: 160, useNativeDriver: true }),
      ]).start(() => setDrag(null))
    },
    onPanResponderTerminate: () => setDrag(null),
  }), []) // eslint-disable-line react-hooks/exhaustive-deps

  function onLayout(e: LayoutChangeEvent) { const w = Math.floor(e.nativeEvent.layout.width); if (w !== width) setWidth(w) }

  // VoiceOver: activate squares one by one.
  function srActivate(s: number) {
    if (view != null) { setView(null); return }
    if (!canMove) { AccessibilityInfo.announceForAccessibility('Not your turn to move.'); return }
    if (sel >= 0 && targets.includes(s)) { tryMove(sel, s, 'tap'); return }
    if (ownPiece(s)) { setSel(s); const n = legal.filter((m) => m.from === s).length; AccessibilityInfo.announceForAccessibility(`Selected ${PNAME[typeOf(g.b[s])]} on ${sqName(s)}. ${n ? n + ' legal moves.' : 'No legal moves.'}`) }
    else setSel(-1)
  }
  function sqLabel(s: number) { const p = V.b[s]; return sqName(s) + (p ? ', ' + (p & 8 ? 'black ' : 'white ') + PNAME[typeOf(p)] : ', empty') + (targets.includes(s) ? ', legal move' : '') + (s === sel ? ', selected' : '') }

  // ---- move list ----
  const movesOn = toolbar && showMoves && bp.moves
  const sans = movesOn ? sansOf(g, sanCache.current) : []
  const cur = view == null ? g.hist.length : view
  const startPly = (g.full - 1) * 2 + g.turn - g.hist.length
  useEffect(() => { if (view == null) stripRef.current?.scrollToEnd({ animated: true }) }, [g.hist.length, view])
  const goPly = (n: number) => { const L = g.hist.length; n = Math.max(0, Math.min(L, n)); setSel(-1); setView(n >= L ? null : n); haptic.select() }
  const doFlip = () => { setFl({ base: baseOrient, flip: !(fl.base === baseOrient && fl.flip) }); haptic.select(); AccessibilityInfo.announceForAccessibility('Board flipped.') }

  const coordStyle = { fontSize: Math.max(9, sq * 0.19), fontFamily: font.sansBold }

  return (
    <View>
      <View onLayout={onLayout} style={{ width: '100%', aspectRatio: 1 }}>
        {size > 0 ? (
          <View style={{ flexDirection: 'row' }}>
            {gutter ? (
              <View style={{ width: gutter, height: size }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <Text key={i} allowFontScaling={false} style={[styles.out, { height: sq, lineHeight: sq, color: c.muted }]}>{orient ? i + 1 : 8 - i}</Text>)}
              </View>
            ) : null}
            <View>
              <View style={[styles.board, { width: size, height: size }]} {...(sr ? {} : responder.panHandlers)} accessible={!sr} accessibilityLabel={sr ? undefined : (V.hist ? 'Earlier position. ' : '') + describeBoard(g)}>
                {squares.map((i) => {
                  const row = i >> 3, col = i & 7; const s = orient ? (7 - row) * 16 + (7 - col) : row * 16 + col
                  const lightSq = (((s >> 4) + (s & 7)) & 1) === 0
                  const isLast = !!V.last && (s === V.last.from || s === V.last.to)
                  const live = !V.hist
                  const cell = (
                    <View style={{ position: 'absolute', left: col * sq, top: row * sq, width: sq, height: sq, backgroundColor: lightSq ? LIGHT : DARK }} pointerEvents="none">
                      {isLast ? <View style={[StyleSheet.absoluteFill, { backgroundColor: BOARD_FX.hl }]} /> : null}
                      {live && s === sel ? <View style={[StyleSheet.absoluteFill, { backgroundColor: BOARD_FX.sel }]} /> : null}
                      {live && s === hintSq ? <View style={[StyleSheet.absoluteFill, { backgroundColor: BOARD_FX.hint }]} /> : null}
                      {s === V.chk ? (
                        <Svg width={sq} height={sq} style={StyleSheet.absoluteFill}>
                          <Defs><RadialGradient id="chk" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#ff2a1f" stopOpacity="1" /><Stop offset="0.35" stopColor="#e82820" stopOpacity="0.85" /><Stop offset="0.75" stopColor="#c81e1e" stopOpacity="0.3" /><Stop offset="1" stopColor="#c81e1e" stopOpacity="0" /></RadialGradient></Defs>
                          <Rect width={sq} height={sq} fill="url(#chk)" />
                        </Svg>
                      ) : null}
                      {drag && drag.over === s && s !== drag.from ? <View style={[StyleSheet.absoluteFill, { borderWidth: Math.max(2, sq * 0.055), borderColor: BOARD_FX.hover }]} /> : null}
                      {bp.coords === 'inside' && col === 0 ? <Text allowFontScaling={false} style={[styles.coord, coordStyle, { left: sq * 0.06, top: sq * 0.03, color: lightSq ? DARK : LIGHT }]}>{8 - (s >> 4)}</Text> : null}
                      {bp.coords === 'inside' && row === 7 ? <Text allowFontScaling={false} style={[styles.coord, coordStyle, { right: sq * 0.06, bottom: sq * 0.01, color: lightSq ? DARK : LIGHT }]}>{'abcdefgh'[s & 7]}</Text> : null}
                    </View>
                  )
                  if (!sr) return <React.Fragment key={i}>{cell}</React.Fragment>
                  return <Pressable key={i} onPress={() => srActivate(s)} accessibilityRole="button" accessibilityLabel={sqLabel(s)} style={{ position: 'absolute', left: col * sq, top: row * sq, width: sq, height: sq }}>{cell}</Pressable>
                })}
                {/* pieces */}
                {ents.current.map((e) => (
                  <Animated.View key={e.id} pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: sq, height: sq, zIndex: e.z, opacity: e.op, transform: e.xy.getTranslateTransform() }}>
                    <View style={{ opacity: drag && drag.from === e.s && !e.leaving ? 0.28 : 1 }}><PieceGlyph p={e.p} size={sq} /></View>
                  </Animated.View>
                ))}
                {/* legal-move dots and capture rings, above the pieces */}
                {bp.legal && !V.hist ? targets.map((s) => {
                  const { x, y } = posOf(s)
                  return V.b[s]
                    ? <View key={'t' + s} pointerEvents="none" style={{ position: 'absolute', left: x, top: y, width: sq, height: sq, borderRadius: sq / 2, borderWidth: sq * 0.09, borderColor: BOARD_FX.dot, zIndex: 3 }} />
                    : <View key={'t' + s} pointerEvents="none" style={{ position: 'absolute', left: x + sq * 0.34, top: y + sq * 0.34, width: sq * 0.32, height: sq * 0.32, borderRadius: sq, backgroundColor: BOARD_FX.dot, zIndex: 3 }} />
                }) : null}
                {arrows.length ? <Arrows arrows={arrows} size={size} disp={disp} color={c.arrow} /> : null}
                {V.hist ? (
                  <Pressable onPress={() => goPly(Infinity)} accessibilityRole="button" style={[styles.chip, { backgroundColor: c.ink }]}>
                    <Text style={{ color: c.onInk, fontFamily: font.sansSemi, fontSize: 13 }}>Back to the current position</Text>
                  </Pressable>
                ) : null}
                {promo ? <PromoColumn moves={promo} col={disp(promo[0].to)[0]} down={disp(promo[0].to)[1] === 0} sq={sq} turn={g.turn}
                  onPick={(m) => { setPromo(null); userMoved.current = true; onMove?.(m) }} onCancel={() => setPromo(null)} /> : null}
              </View>
              {gutter ? (
                <View style={{ flexDirection: 'row', height: gutter }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                  {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <Text key={i} allowFontScaling={false} style={[styles.out, { width: sq, color: c.muted }]}>{'abcdefgh'[orient ? 7 - i : i]}</Text>)}
                </View>
              ) : null}
            </View>
          </View>
        ) : null}
        {/* the lifted piece follows the finger, larger and above it so the finger doesn't hide it */}
        {drag && g.b[drag.from] ? (
          <Animated.View pointerEvents="none" style={{ position: 'absolute', left: gutter, top: 0, width: sq * GROW, height: sq * GROW, zIndex: 20, transform: [...ghost.getTranslateTransform(), { scale: ghostScale }], shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 8, shadowOffset: { width: 0, height: 6 } }}>
            <PieceGlyph p={g.b[drag.from]} size={sq * GROW} />
          </Animated.View>
        ) : null}
      </View>
      {toolbar ? (
        <View style={styles.bar}>
          {movesOn ? (
            <ScrollView ref={stripRef} horizontal showsHorizontalScrollIndicator={false} style={[styles.strip, { backgroundColor: c.surface, borderColor: c.line }]} contentContainerStyle={{ alignItems: 'center', paddingHorizontal: 6 }} accessibilityLabel="Moves played">
              {!sans.length ? <Text style={{ color: c.muted, fontFamily: font.sans, fontSize: 14 }}>Moves appear here</Text> : null}
              {sans.map((x, i) => {
                const ab = startPly + i, white = ab % 2 === 0, on = i === cur - 1
                return (
                  <React.Fragment key={i}>
                    {white || i === 0 ? <Text style={{ color: c.muted, fontFamily: font.sans, fontSize: 13, marginLeft: i ? 6 : 0 }}>{Math.floor(ab / 2) + 1}{white ? '.' : '…'}</Text> : null}
                    <Pressable onPress={() => goPly(i + 1)} accessibilityRole="button" accessibilityLabel={`Move ${Math.floor(ab / 2) + 1}, ${white ? 'White' : 'Black'}: ${x.san}`} accessibilityState={{ selected: on }}
                      style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, paddingVertical: 4, borderRadius: 6, backgroundColor: on ? c.brassSoft : 'transparent', borderBottomWidth: on ? 2 : 0, borderBottomColor: c.brass }}>
                      <San san={x.san} color={white ? 'w' : 'b'} fig={bp.fig} ink={c.ink} />
                    </Pressable>
                  </React.Fragment>
                )
              })}
            </ScrollView>
          ) : <View style={{ flex: 1 }} />}
          {movesOn ? <BarButton icon="chevron.left" label="Previous move" disabled={cur <= 0} onPress={() => goPly(cur - 1)} /> : null}
          {movesOn ? <BarButton icon="chevron.right" label="Next move" disabled={view == null} onPress={() => goPly(cur + 1)} /> : null}
          <BarButton icon="arrow.up.arrow.down" label="Flip board" onPress={doFlip} />
          <BarButton icon="slider.horizontal.3" label="Board settings" onPress={() => router.push('/board')} />
        </View>
      ) : null}
    </View>
  )
}

function BarButton({ icon, label, onPress, disabled }: { icon: Parameters<typeof Icon>[0]['name']; label: string; onPress: () => void; disabled?: boolean }) {
  const c = useTheme()
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} hitSlop={4}
      style={({ pressed }) => [styles.ib, { borderColor: c.line, backgroundColor: pressed ? c.sunk : c.surface, opacity: disabled ? 0.35 : 1 }]}>
      <Icon name={icon} size={17} color={c.ink} weight="semibold" />
    </Pressable>
  )
}

/** SAN with small piece icons (figurine notation) or plain letters. */
// Figurines: outline glyphs for White, solid for Black.
const FIG = { w: { K: '♔︎', Q: '♕︎', R: '♖︎', B: '♗︎', N: '♘︎' }, b: { K: '♚︎', Q: '♛︎', R: '♜︎', B: '♝︎', N: '♞︎' } } as const
function San({ san, color, fig, ink }: { san: string; color: 'w' | 'b'; fig: boolean; ink: string }) {
  const txt = (s: string, k: string) => <Text key={k} style={{ color: ink, fontFamily: font.sansBold, fontSize: 15 }}>{s}</Text>
  const figure = (l: string, k: string) => <Text key={k} allowFontScaling={false} style={{ color: ink, fontFamily: font.pieces, fontSize: 17, marginRight: 1 }}>{FIG[color][l as keyof typeof FIG.w]}</Text>
  if (!fig) return txt(san, 's')
  const out: React.ReactNode[] = []; let rest = san
  const m = /^([NBRQK])/.exec(rest); if (m) { out.push(figure(m[1], 'p')); rest = rest.slice(1) }
  const pr = /=([NBRQ])/.exec(rest)
  if (pr) { out.push(txt(rest.slice(0, pr.index + 1), 'a'), figure(pr[1], 'q'), txt(rest.slice(pr.index + 2), 'b')) } else out.push(txt(rest, 'r'))
  return <View style={{ flexDirection: 'row', alignItems: 'center' }}>{out}</View>
}

/** Promotion: the four pieces stack over the promotion square, queen first, with a cancel button at the end. */
function PromoColumn({ moves, col, down, sq, turn, onPick, onCancel }: { moves: Move[]; col: number; down: boolean; sq: number; turn: number; onPick: (m: Move) => void; onCancel: () => void }) {
  const items = [Q, N, R, B]
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(10,14,20,0.38)', zIndex: 30 }]} accessibilityViewIsModal>
      <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} accessibilityLabel="Cancel promotion" accessibilityRole="button" />
      <View style={{ position: 'absolute', left: col * sq, width: sq, ...(down ? { top: 0 } : { bottom: 0 }), flexDirection: down ? 'column' : 'column-reverse', backgroundColor: '#fff', borderRadius: 6, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 14, shadowOffset: { width: 0, height: 8 } }}>
        {items.map((pr) => (
          <Pressable key={pr} onPress={() => onPick(moves.find((m) => m.promo === pr)!)} accessibilityRole="button" accessibilityLabel={'Promote to ' + PNAME[pr]}
            style={({ pressed }) => ({ width: sq, height: sq, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? '#e6e6e6' : '#fff' })}>
            <PieceGlyph p={pr | (turn ? 8 : 0)} size={sq * 0.95} />
          </Pressable>
        ))}
        <Pressable onPress={onCancel} accessibilityRole="button" accessibilityLabel="Cancel promotion" style={({ pressed }) => ({ height: sq / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? '#dcdcdc' : '#f1f1f1' })}>
          <Text style={{ color: '#555', fontSize: Math.max(12, sq * 0.22) }}>✕</Text>
        </Pressable>
      </View>
    </View>
  )
}

function Arrows({ arrows, size, disp, color }: { arrows: Arrow[]; size: number; disp: (s: number) => [number, number]; color: string }) {
  const xy = (s: number) => { const [col, row] = disp(s); return [col + 0.5, row + 0.5] }
  return (
    <Svg width={size} height={size} viewBox="0 0 8 8" style={[StyleSheet.absoluteFill, { zIndex: 4 }]} pointerEvents="none">
      {arrows.map((a, i) => {
        const [x1, y1] = xy(a.from), [x2, y2] = xy(a.to); const col = a.color || color; const dx = x2 - x1, dy = y2 - y1
        const knight = (Math.abs(dx) === 1 && Math.abs(dy) === 2) || (Math.abs(dx) === 2 && Math.abs(dy) === 1)
        const pts = knight ? (Math.abs(dy) === 2 ? [[x1, y1], [x1, y2], [x2, y2]] : [[x1, y1], [x2, y1], [x2, y2]]) : [[x1, y1], [x2, y2]]
        const n = pts.length, [ax, ay] = pts[n - 2], L = Math.hypot(x2 - ax, y2 - ay), ux = (x2 - ax) / L, uy = (y2 - ay) / L
        const [bx, by] = pts[1], L0 = Math.hypot(bx - x1, by - y1), vx = (bx - x1) / L0, vy = (by - y1) / L0
        const ex = x2 - ux * 0.36, ey = y2 - uy * 0.36, px = -uy, py = ux
        const P = [[x1 + vx * 0.22, y1 + vy * 0.22], ...pts.slice(1, n - 1), [ex, ey]]
        return (
          <React.Fragment key={i}>
            <Polyline points={P.map((q) => q.join(',')).join(' ')} fill="none" stroke={col} strokeWidth={0.19} strokeLinejoin="round" />
            <Polygon points={`${x2 - ux * 0.06},${y2 - uy * 0.06} ${ex + px * 0.3},${ey + py * 0.3} ${ex - px * 0.3},${ey - py * 0.3}`} fill={col} />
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

const styles = StyleSheet.create({
  board: { borderRadius: 6, overflow: 'hidden' },
  coord: { position: 'absolute' },
  out: { textAlign: 'center', fontSize: 11, fontFamily: font.sansBold },
  chip: { position: 'absolute', top: 10, alignSelf: 'center', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, zIndex: 25 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  strip: { flex: 1, height: 40, borderWidth: 1, borderRadius: 8 },
  ib: { width: 40, height: 40, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
})
