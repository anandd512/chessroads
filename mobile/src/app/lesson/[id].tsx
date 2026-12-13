// A lesson: parts you step through (Read · Demo · Find · Quiz · Drill · Puzzles). Interactive parts count as done
// only when you complete them; "Skip for now" moves on without marking (web review B16). Same rules as the website.
import React, { useEffect, useRef, useState } from 'react'
import { Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { T, Coach, Button, ActionBar, Tag, Card, Meter, Muted, Tone } from '@/ui/kit'
import { font, space, useTheme } from '@/ui/theme'
import { Board, Arrow } from '@/ui/Board'
import { Prose } from '@/ui/Prose'
import { Chess, Move, replyVerdict, sqFrom, P, BLACK, typeOf, colorOf } from '@/lib/chess'
import { LESSONS, Section, THEMES, SETS } from '@/lib/content'
import { PR, save, useProgress } from '@/lib/store'
import { creditLesson, lessonTaskOpen } from '@/lib/training'
import { think, warmEngine } from '@/lib/engine'
import { haptic } from '@/lib/device'
import { sound } from '@/lib/sound'
import { backToToday } from '@/lib/nav'
import { taskHeader } from '@/ui/TaskHeader'

const LABEL: Record<string, string> = { text: 'Read', demo: 'Demo', find: 'Find', quiz: 'Quiz', drill: 'Drill', sets: 'Puzzles' }
const INTERACTIVE = (t: string) => t === 'quiz' || t === 'find' || t === 'demo' || t === 'drill'

export default function LessonScreen() {
  const c = useTheme(); useProgress()
  const { id, task } = useLocalSearchParams<{ id: string; task?: string }>()
  const L = LESSONS[id]
  const [si, setSi] = useState(0)
  const [note, setNote] = useState<{ tone: Tone; v: string; t: string } | null>(null)
  const scroll = useRef<ScrollViewInstance>(null)
  const visit = useRef<{ was: boolean | null; played: boolean }>({ was: null, played: false })
  useEffect(() => { if (L?.sections.some((s) => s.type === 'find' || s.type === 'drill')) warmEngine() }, [L])
  if (!L) return null
  const S = PR(); const rec = S.lessons[L.id] || (S.lessons[L.id] = { done: [], complete: false })
  const s = L.sections[si]; const last = si === L.sections.length - 1
  if (visit.current.was === null) visit.current.was = rec.complete
  const mark = (i: number) => { if (!rec.done.includes(i)) { rec.done.push(i); save() } }
  // All interactive parts done = lesson complete, even if you then leave from the last part (often its puzzle tiles)
  // without pressing "Complete lesson". A lesson finished before only counts for a repeat task (eg-mates is set in
  // weeks 1 and 2) once you replay one of its exercises in this visit. Same rule as the website.
  const finish = () => {
    if (L.sections.some((x, i) => INTERACTIVE(x.type) && !rec.done.includes(i))) return false
    rec.complete = true; if (visit.current.played || !visit.current.was) creditLesson(L.id); save(); return true
  }
  const partDone = (i: number) => { mark(i); if (INTERACTIVE(L.sections[i].type)) { visit.current.played = true; finish() } }
  const ok = rec.done.includes(si) || !INTERACTIVE(s.type)
  const go = (i: number) => { setNote(null); setSi(i); scroll.current?.scrollTo({ y: 0, animated: false }) }

  function next() {
    if (!INTERACTIVE(s.type)) mark(si)
    if (!last) return go(si + 1)
    const missing = L.sections.map((_, i) => i).filter((i) => INTERACTIVE(L.sections[i].type) && !rec.done.includes(i))
    const was = rec.complete
    if (!finish()) { setNote({ tone: 'info', v: 'Almost there', t: `Finish part${missing.length > 1 ? 's' : ''} ${missing.map((i) => i + 1).join(', ')} to complete the lesson – tap the numbers above.` }); return }
    if (!was) { haptic.good(); sound('lesson-pass') }
    if (lessonTaskOpen(L.id)) { setNote({ tone: 'info', v: 'Replay one exercise', t: 'You finished this lesson before. To count it for today’s session, replay any drill, quiz or demo above, then press Complete lesson.' }); return }
    setNote({ tone: 'good', v: 'Lesson complete', t: 'Come back to the drills any time – they are worth repeating.' })
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ title: L.title, ...taskHeader(L.title, task) }} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: space.lg, paddingVertical: space.sm, gap: 6 }} accessibilityRole="tablist">
        {L.sections.map((x, i) => {
          const on = i === si, dn = rec.done.includes(i)
          return (
            <Pressable key={i} onPress={() => go(i)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={`Part ${i + 1}: ${LABEL[x.type]}${dn ? ', done' : ''}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 5, height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: on ? c.ink : c.surface, borderWidth: 1, borderColor: on ? c.ink : dn ? c.good : c.line }}>
              <T v="caption" color={on ? c.onInk : dn ? c.good : c.ink} style={{ fontFamily: font.sansHeavy }}>{dn && !on ? '✓' : String(i + 1)}</T>
              <T v="caption" color={on ? c.onInk : dn ? c.good : c.muted}>{LABEL[x.type]}</T>
            </Pressable>
          )
        })}
      </ScrollView>
      <ScrollView ref={scroll} contentContainerStyle={{ paddingBottom: space.xl }}>
        <SectionView key={si} s={s} onDone={() => partDone(si)} />
        {note ? <View style={{ paddingHorizontal: space.lg }}><Coach tone={note.tone} verdict={note.v}>{note.t}</Coach></View> : null}
      </ScrollView>
      <ActionBar>
        {si > 0 ? <Button title="Previous" onPress={() => go(si - 1)} style={{ flex: 1 }} /> : null}
        {rec.complete && last && note?.tone === 'good'
          ? <Button kind="primary" title={task ? 'Back to today' : 'Done'} onPress={() => (task ? backToToday() : router.back())} style={{ flex: 1.4 }} />
          : <Button kind={ok || last ? 'primary' : 'secondary'} title={last ? 'Complete lesson' : ok ? 'Continue' : 'Skip for now'} onPress={next} style={{ flex: 1.4 }} />}
      </ActionBar>
    </View>
  )
}

function startPos(s: { fen?: string | null; start?: string }) { const g = new Chess(s.fen || undefined); if (s.start) for (const x of s.start.split(' ')) { const m = g.findSan(x); if (m) g.make(m) } return g }

function SectionView({ s, onDone }: { s: Section; onDone: () => void }) {
  useEffect(() => { if (s.type === 'text') onDone() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const pad = { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.md }
  if (s.type === 'text') return <View style={[pad, { paddingBottom: space.lg }]}><Prose html={s.html} /></View>
  if (s.type === 'quiz') return <QuizPart s={s} onDone={onDone} />
  if (s.type === 'sets') return <SetsPart s={s} />
  if (s.type === 'demo') return <DemoPart s={s} onDone={onDone} />
  if (s.type === 'find') return <FindPart s={s} onDone={onDone} />
  if (s.type === 'drill') return <DrillPart s={s} onDone={onDone} />
  return null
}

function QuizPart({ s, onDone }: { s: Extract<Section, { type: 'quiz' }>; onDone: () => void }) {
  const c = useTheme(); const [pick, setPick] = useState<number | null>(null)
  return (
    <View style={{ padding: space.lg, gap: space.sm }}>
      <T v="title2" style={{ fontFamily: font.serifSemi, marginBottom: space.sm }}>{s.q}</T>
      {s.options.map((o, i) => {
        const right = i === s.correct, picked = pick === i
        return (
          <Pressable key={i} disabled={pick !== null} onPress={() => { setPick(i); if (right) { onDone(); haptic.good(); sound('correct') } else { haptic.bad(); sound('incorrect') } }} accessibilityRole="button"
            style={{ minHeight: 50, justifyContent: 'center', paddingHorizontal: space.md, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: pick !== null ? (right ? c.good : picked ? c.bad : c.line) : c.line, backgroundColor: pick !== null ? (right ? c.goodSoft : picked ? c.badSoft : c.surface) : c.surface }}>
            <T v="callout" style={{ fontFamily: font.serif }}>{o}</T>
          </Pressable>
        )
      })}
      {pick !== null ? <Coach tone={pick === s.correct ? 'good' : 'bad'} verdict={pick === s.correct ? 'Correct' : 'Not quite'} style={{ marginTop: space.sm }}>{s.explain}</Coach> : null}
      {pick !== null && pick !== s.correct ? <Button small title="Try again" onPress={() => setPick(null)} style={{ alignSelf: 'flex-start' }} /> : null}
    </View>
  )
}

function SetsPart({ s }: { s: Extract<Section, { type: 'sets' }> }) {
  const S = useProgress()
  return (
    <View style={{ padding: space.lg, gap: space.sm }}>
      <T v="title2">{s.label}</T>
      <Muted>Practise this idea with real positions.</Muted>
      {s.sets.map((k) => {
        const list = SETS[k] || []; const n = list.filter((p) => S.puz[p[0]]).length
        return (
          <Card key={k} style={{ padding: space.md }} onPress={() => router.push({ pathname: '/puzzles', params: { kind: 'set', set: k } })}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="callout" style={{ fontFamily: font.sansBold }}>{THEMES[k][0]}</T><Tag label={`${n}/${list.length}`} /></View>
            <Meter f={n / Math.max(1, list.length)} />
          </Card>
        )
      })}
    </View>
  )
}

function DemoPart({ s, onDone }: { s: Extract<Section, { type: 'demo' }>; onDone: () => void }) {
  const g = useRef(startPos(s)).current; const orient = useRef(g.turn as 0 | 1).current
  const [k, setK] = useState(0)
  const mv = k ? s.moves[k - 1] : null
  return (
    <View>
      <Board game={g} ply={k} orient={orient} movable={null} />
      <View style={{ padding: space.lg, gap: space.sm }}>
        <Coach tone="info" verdict={mv ? mv[0] : 'Demo'}>{mv ? mv[1] || '' : s.caption}</Coach>
        <Muted>{`Move ${k} of ${s.moves.length}`}</Muted>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button title="Back" icon="chevron.left" disabled={k === 0} onPress={() => { if (k > 0) { g.undo(); setK(k - 1) } }} style={{ flex: 1 }} />
          <Button kind="primary" title="Next move" icon="chevron.right" disabled={k >= s.moves.length} onPress={() => { const m = g.findSan(s.moves[k][0]); if (!m) return; g.make(m); const nk = k + 1; setK(nk); if (nk === s.moves.length) onDone() }} style={{ flex: 1.4 }} />
        </View>
      </View>
    </View>
  )
}

function FindPart({ s, onDone }: { s: Extract<Section, { type: 'find' }>; onDone: () => void }) {
  const c = useTheme()
  const g = useRef(startPos(s)).current; const base0 = useRef(g.hist.length).current; const side = useRef(g.turn as 0 | 1).current
  const [ply, setPly] = useState(0); const tick = () => setPly((n) => n + 1)
  const [movable, setMovable] = useState<null | 0 | 1>(side)
  const [arrows, setArrows] = useState<Arrow[]>([])
  const [coach, setCoach] = useState<{ tone: Tone; v: string; t: string }>({ tone: 'info', v: 'Find the move', t: s.prompt })
  const [state, setState] = useState<'play' | 'checking' | 'result'>('play')
  const tok = useRef(0); const alive = useRef(true); useEffect(() => () => { alive.current = false }, [])
  const strip = (x: string) => x.replace(/[+#]/g, '')

  function reset() { tok.current++; while (g.hist.length > base0) g.undo(); setArrows([]); setMovable(side); tick(); setCoach({ tone: 'info', v: 'Find the move', t: s.prompt }); setState('play') }
  function reveal() {
    tok.current++; while (g.hist.length > base0) g.undo(); const mv = g.findSan(s.best); tick(); setMovable(null)
    if (mv) setArrows([{ from: mv.from, to: mv.to }]); setCoach({ tone: 'info', v: 'Answer: ' + s.best, t: s.explain }); setState('result')
  }
  async function onMove(mv: Move) {
    const san = strip(g.san(mv)); const ok = s.accept.map(strip).includes(san)
    g.make(mv); tick(); setMovable(null)
    if (ok) { onDone(); haptic.good(); sound('correct', 150); setCoach({ tone: 'good', v: san + ' ✓', t: (san === strip(s.best) ? '' : `Good move. The thematic idea is ${s.best}. `) + s.explain }); setState('result'); return }
    // Only call a move a mistake when the engine finds a concrete refutation. Otherwise it's simply not the lesson's idea.
    setCoach({ tone: 'info', v: 'Checking…', t: '' }); setState('checking'); const my = ++tok.current
    const r = await think(g, 550); if (!alive.current || my !== tok.current) return
    const v = r ? replyVerdict(g, r.move, r.score) : null
    if (r && v && v.serious) { haptic.bad(); sound('incorrect'); setArrows([{ from: r.move.from, to: r.move.to, color: c.arrowBad }]); setCoach({ tone: 'bad', v: 'Not quite', t: v.text }) }
    else setCoach({ tone: 'info', v: 'Not the idea of this lesson', t: 'A reasonable move, but this exercise is about the lesson’s idea. Re-read the prompt, then try again – or press Show answer.' })
    setState('result')
  }
  return (
    <View>
      <Board game={g} ply={ply} orient={side} movable={movable} arrows={arrows} onMove={onMove} />
      <View style={{ padding: space.lg, gap: space.sm }}>
        <Coach tone={coach.tone} verdict={coach.v}>{coach.t}</Coach>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {state === 'result' ? <Button kind="primary" title="Try again" onPress={reset} style={{ flex: 1 }} /> : null}
          <Button title="Show answer" onPress={reveal} disabled={state === 'checking'} style={{ flex: 1 }} />
        </View>
      </View>
    </View>
  )
}

function DrillPart({ s, onDone }: { s: Extract<Section, { type: 'drill' }>; onDone: () => void }) {
  const S = useProgress()
  const user = (s.user === 'w' ? 0 : 1) as 0 | 1; const key = 'drill:' + s.fen
  const gRef = useRef(new Chess(s.fen)); const st = useRef({ count: 0, over: false, run: 0 })
  const [ply, setPly] = useState(0); const tick = () => setPly((n) => n + 1)
  const [movable, setMovable] = useState<null | 0 | 1>(null)
  const [arrows, setArrows] = useState<Arrow[]>([])
  const [coach, setCoach] = useState<{ tone: Tone; v: string; t: string }>({ tone: 'info', v: 'Drill', t: s.prompt })
  const alive = useRef(true); useEffect(() => { start(); return () => { alive.current = false } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const say = (tone: Tone, v: string, t: string) => setCoach({ tone, v, t })

  function win(msg?: string) { st.current.over = true; setMovable(null); PR().items[key] = true; save(); onDone(); haptic.good(); sound('game-win', 200); say('good', 'Success!', s.done + ' ' + (msg || '')) }
  function lose(msg: string) { st.current.over = true; setMovable(null); haptic.bad(); sound('game-lose', 200); say('bad', 'Not this time', msg + ' Press Restart and try again.') }
  function check(m: Move, byUser: boolean) {
    const g = gRef.current; const status = g.status(); const userMoves = st.current.count
    const count = (pred: (p: number) => boolean) => { let n = 0; for (let q = 0; q < 128; q++) { if (q & 0x88) { q += 7; continue } if (pred(g.b[q])) n++ } return n }
    if (s.goal === 'mate') { if (status === 'checkmate' && byUser) return win(); if (status && status !== 'checkmate') return lose(status === 'stalemate' ? 'Stalemate! Always check that the king has a move.' : 'The game was drawn.'); if (userMoves >= s.limit && !status) return lose(`You used all ${s.limit} moves.`) }
    if (s.goal === 'promote') { if (byUser && s.winSq && m.cap && m.to === sqFrom(s.winSq)) return win(`You won the ${s.winSq} pawn.`); if (byUser && m.promo) return win(); if (status) return lose('The game ended without promotion.'); if (!byUser && m.promo) return lose('Your opponent promoted.'); if (userMoves >= s.limit) return lose(`You used all ${s.limit} moves.`) }
    if (s.goal === 'winpawn') { if (!byUser && m.promo) return lose('The pawn promoted.'); if (status === 'stalemate') return lose('Stalemate!'); const pawns = count((p) => p === (P | (user ? 0 : BLACK))); if (pawns === 0 || status === 'checkmate') return win(); if (userMoves >= s.limit) return lose(`You used all ${s.limit} moves.`) }
    if (s.goal === 'hold') { if (!byUser && m.promo) return lose((user ? 'White' : 'Black') + ' promoted.'); if (status === 'checkmate') return lose('Checkmated.'); if (status) return win('The game was drawn: ' + status + '.'); const opp = count((p) => !!p && typeOf(p) === P && colorOf(p) !== user); if (opp === 0) return win('You won the pawn.'); if (byUser && userMoves >= s.limit) return win(`You held for ${s.limit} moves.`) }
    if (!st.current.over) say('info', `Move ${userMoves} of ${s.limit}`, s.prompt)
  }
  async function engineMove() {
    setMovable(null); const run = st.current.run; await new Promise((r) => setTimeout(r, 250)); if (!alive.current || st.current.over || run !== st.current.run) return
    const g = gRef.current; const r = await think(g, 600); if (!alive.current || st.current.over || run !== st.current.run) return
    if (!r) { say('bad', 'Engine unavailable', 'The chess engine couldn’t load. Press Restart to try again.'); return }
    g.make(r.move); tick(); check(r.move, false); if (!st.current.over) setMovable(user)
  }
  function onMove(mv: Move) { if (st.current.over) return; gRef.current.make(mv); st.current.count++; setArrows([]); tick(); check(mv, true); if (!st.current.over) engineMove() }
  function start() { gRef.current = new Chess(s.fen); st.current = { count: 0, over: false, run: st.current.run + 1 }; setArrows([]); tick(); say('info', 'Drill', s.prompt); if (gRef.current.turn !== user) engineMove(); else setMovable(user) }
  async function hint() { const g = gRef.current; if (st.current.over || g.turn !== user) return; const ply0 = g.hist.length; const r = await think(g, 700); if (r && g === gRef.current && g.hist.length === ply0) setArrows([{ from: r.move.from, to: r.move.to }]) }

  return (
    <View>
      <Board game={gRef.current} ply={ply} orient={user} movable={movable} arrows={arrows} onMove={onMove} />
      <View style={{ padding: space.lg, gap: space.sm }}>
        <Coach tone={coach.tone} verdict={coach.v}>{coach.t}</Coach>
        {S.items[key] ? <Tag label="Passed before" tone="good" /> : null}
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button small title="Restart" icon="arrow.counterclockwise" onPress={start} style={{ flex: 1 }} />
          <Button small title="Tip" onPress={() => say('info', 'Tip', s.tip)} style={{ flex: 1 }} />
          <Button small title="Engine hint" onPress={hint} style={{ flex: 1.2 }} />
        </View>
      </View>
    </View>
  )
}
