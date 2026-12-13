// Puzzle trainer: themed sets, rated puzzles and mistake review. Same rules as the website: the first result
// counts (hints count as a miss), wrong moves are explained by Stockfish's refutation, misses go to review.
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { ScrollView, View, Pressable } from 'react-native'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { T, Tag, Coach, Button, ActionBar, Icon, Muted, Tone } from '@/ui/kit'
import { space, useTheme } from '@/ui/theme'
import { Board, Arrow } from '@/ui/Board'
import { Chess, Move, clampScore, MATE, replyVerdict } from '@/lib/chess'
import { THEMES, SETS, PUZ, Puzzle, setTitle, eco } from '@/lib/content'
import { PR, save, useProgress } from '@/lib/store'
import { recordPuzzle, pickRated, nextInSet, dueReviews, bump, taskProg, ratingText } from '@/lib/training'
import { think, warmEngine } from '@/lib/engine'
import { haptic } from '@/lib/device'
import { sound } from '@/lib/sound'
import { choose, toast } from '@/lib/dialogs'
import { backToToday } from '@/lib/nav'
import { MINE_META, registerMine, shortDate } from '@/lib/games'
import { taskHeader } from '@/ui/TaskHeader'

type Mode = 'watch' | 'play' | 'wrong' | 'done' | 'calc' | 'empty'

export default function PuzzleScreen() {
  const c = useTheme(); const S = useProgress()
  const q = useLocalSearchParams<{ kind: 'set' | 'rated' | 'review'; set?: string; task?: string; target?: string; restart?: string; title?: string; calc?: string }>()
  const kind = q.kind || 'rated'; const set = q.set; const task = q.task; const target = q.target ? +q.target : 0
  const forceCalc = q.calc === '1' // the plan's calculation task: always in calculation mode
  if (set?.startsWith('feat')) eco() // opening puzzles live with the encyclopedia
  registerMine() // puzzles from your own games
  const title = q.title || (forceCalc ? 'Calculation practice' : kind === 'rated' ? 'Rated puzzles' : kind === 'review' ? 'Mistake review' : set === 'mine' ? 'Your mistakes' : setTitle(set!))

  const g = useRef(new Chess()).current
  const [ply, setPly] = useState(0); const tick = () => setPly((n) => n + 1)
  const [p, setP] = useState<Puzzle | null>(null)
  const [mode, setMode] = useState<Mode>('watch')
  const [coach, setCoach] = useState<{ tone: Tone; v: string; t: string }>({ tone: 'info', v: 'Watch the opponent’s move', t: 'Then find the best continuation.' })
  const [arrows, setArrows] = useState<Arrow[]>([])
  const [hintSq, setHintSq] = useState(-1)
  const [movable, setMovable] = useState<null | 0 | 1 | 'any'>(null)
  const [user, setUser] = useState<0 | 1>(0)
  const [extra, setExtra] = useState<{ tone: Tone; v: string; t: string } | null>(null)
  const st = useRef({ sol: [] as string[], step: 0, fails: 0, hints: 0, over: false, first: null as boolean | null, wrong: false, wrongTok: 0, run: 0, seq: [] as string[], base: 0, calc: false })
  const reviewList = useRef<string[] | null>(null)
  const currentP = useRef<Puzzle | null>(null)
  const alive = useRef(true)
  useEffect(() => { alive.current = true; warmEngine(); return () => { alive.current = false } }, [])
  const say = (tone: Tone, v: string, t = '') => setCoach({ tone, v, t })
  const later = (ms: number) => new Promise((r) => setTimeout(r, ms))

  const nextPuzzle = useCallback((): Puzzle | null => {
    if (kind === 'rated') return pickRated()
    if (kind === 'review') { if (!reviewList.current) reviewList.current = dueReviews(); const id = reviewList.current.shift(); return id ? PUZ[id] : null }
    return nextInSet(set!, q.restart === '1')
  }, [kind, set, q.restart])

  function result(ok: boolean) {
    const s = st.current; if (s.first !== null || !currentP.current) return
    s.first = ok; recordPuzzle(currentP.current, ok, kind === 'rated')
  }

  function run(next: Puzzle | null) {
    const s = st.current; const myRun = ++s.run
    setExtra(null); setArrows([]); setHintSq(-1); setMovable(null)
    if (!next) { setP(null); currentP.current = null; setMode('empty'); say('good', 'All done', 'Nothing left here right now.'); bump(task, 99); return }
    currentP.current = next; setP(next)
    g.load(next[1]); s.sol = next[2].split(' '); s.step = 0; s.fails = 0; s.hints = 0; s.over = false; s.first = null; s.wrong = false; s.wrongTok++; s.calc = !!PR().set.calc || forceCalc
    const u = (g.turn ^ 1) as 0 | 1; setUser(u); setMode('watch'); tick()
    say('info', 'Watch the opponent’s move', 'Then find the best continuation.')
    setTimeout(() => {
      if (!alive.current || s.run !== myRun) return
      const mv = g.findUci(s.sol[0]); if (!mv) return; g.make(mv); s.step = 1; tick()
      if (s.calc) return startCalc()
      setMovable(u); setMode('play')
      const me = MINE_META[next[0]]
      say('info', 'Your move', me ? `From your game vs ${me.opp}. Here you played ${me.mv}${u ? '…' : '.'}${me.s}. Find a stronger move.` : kind === 'set' && set && THEMES[set] ? THEMES[set][2] : 'Checks, captures, threats.')
    }, 700)
  }
  useEffect(() => { run(nextPuzzle()) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const live = (myRun: number) => alive.current && st.current.run === myRun

  function undoWrong() { const s = st.current; if (!s.wrong) return; g.undo(); s.wrong = false; s.wrongTok++; setArrows([]); tick() }

  function finishP(ok: boolean, alt?: boolean) {
    const s = st.current; const pz = currentP.current!; s.over = true; setMovable(null); bump(task)
    const tags = pz[4].split(' ').filter((t) => THEMES[t]).map((t) => THEMES[t][0])
    const me = MINE_META[pz[0]]
    const tagTxt = (tags.length ? 'Themes: ' + tags.join(', ') + '. ' : '') + (me ? (alt ? `Different from Stockfish’s ${me.b}, but just as strong. ` : `In your game you played ${me.s}. ${me.b} was stronger, by about ${(me.l / 100).toFixed(1)} pawns. `) : '')
    sound(ok ? 'puzzle-correct' : 'puzzle-wrong', 150)
    if (ok) { haptic.good(); say('good', s.fails || s.hints ? 'Solved' : 'Solved first try', tagTxt + (kind === 'rated' ? `Puzzle rating ${ratingText()}.` : '')) }
    else say('bad', 'Added to your review queue', tagTxt + 'It will come back so you learn the pattern.' + (kind === 'rated' ? ` Puzzle rating ${ratingText()}.` : ''))
    setMode('done')
    const doneTask = !!target && taskProg(task!) >= target
    if (ok && s.fails === 0 && s.hints === 0 && PR().set.auto && !doneTask) { const r = s.run; setTimeout(() => { if (live(r)) run(nextPuzzle()) }, 1400) }
  }

  async function onMove(mv: Move) {
    const s = st.current; if (s.over || s.wrong) return
    if (s.calc) { s.seq.push(g.uci(mv)); g.make(mv); tick(); setMovable(g.status() ? null : 'any'); return }
    const myRun = s.run; const want = s.sol[s.step]
    g.make(mv); const mate = g.status() === 'checkmate'; g.undo()
    if (g.uci(mv) === want || mate) {
      g.make(mv); s.step++; setArrows([]); setHintSq(-1); tick()
      if (s.step >= s.sol.length || mate) { result(true); return finishP(true) }
      say('good', 'Correct', 'Keep going.'); setMovable(null); await later(450); if (!live(myRun) || s.over) return
      const r = g.findUci(s.sol[s.step]); if (!r) return; g.make(r); s.step++; tick(); setMovable(user); say('info', 'Good – the opponent replied', 'Find the next move.')
    } else {
      // A position from your own game can have more than one good move: accept any move Stockfish rates as nearly as strong.
      const me = MINE_META[currentP.current![0]]
      if (me && s.step === 1) {
        g.make(mv); setMovable(null); tick(); say('info', 'Checking…', '')
        const r = await think(g, 600); if (!live(myRun) || s.over) return
        const alt = r ? -clampScore(r.score) : -9999
        if (alt >= me.ev - 60 || (me.ev >= 2500 && alt >= 2500)) { s.step = s.sol.length; result(true); return finishP(true, true) }
        g.undo(); tick()
      }
      s.fails++; result(false); g.make(mv); s.wrong = true; const tok = ++s.wrongTok; setMovable(null); tick(); haptic.bad()
      say('bad', 'Not the move', 'Checking why…'); setMode('wrong')
      const r = await think(g, 550); if (!live(myRun) || !s.wrong || tok !== s.wrongTok) return
      let txt: string; const sc = r ? clampScore(r.score) : 0
      if (!r) txt = 'Look for a more forcing move: checks, captures and threats.'
      else if (sc <= -200 && Math.abs(r.score) < MATE - 500) txt = 'Your move keeps an advantage, but the puzzle has something stronger. Look for a more forcing move: checks, captures, threats.'
      else { txt = replyVerdict(g, r.move, r.score).text; setArrows([{ from: r.move.from, to: r.move.to, color: c.arrowBad }]) }
      say('bad', 'Not the move', txt)
    }
  }

  function tryAgain() { undoWrong(); setMode('play'); setMovable(user); say('info', 'Try again', 'Look at every check, capture and threat.') }
  function hint() {
    const s = st.current; if (s.over) return; if (s.wrong) undoWrong()
    const mv = g.findUci(s.sol[s.step]); if (!mv) return; s.hints++
    if (s.hints === 1) { setHintSq(mv.from); say('info', 'Hint', 'The highlighted piece moves. Hints count as a miss for your rating, and the puzzle goes into your review queue.') }
    else { setArrows([{ from: mv.from, to: mv.to }]); say('info', 'Hint', 'The arrow shows the move.') }
    setMovable(user); setMode('play'); result(false)
  }
  async function solution() {
    const s = st.current; if (s.over) return; const myRun = s.run
    undoWrong(); result(false); setMovable(null); s.over = true; setMode('done')
    while (s.step < s.sol.length && live(myRun)) { const mv = g.findUci(s.sol[s.step]); if (!mv) break; g.make(mv); s.step++; setArrows([]); setHintSq(-1); tick(); await later(700) }
    if (live(myRun)) finishP(false)
  }

  // ---- calculation mode: play your moves and the replies, then check the whole line ----
  function startCalc() {
    const s = st.current; s.seq = []; s.base = g.hist.length; setMovable('any'); setMode('calc')
    say('info', 'Calculation mode', 'Play your move and the opponent’s best reply on the board, all the way to the end of the line. Then press Check line.')
  }
  const sanAt = (moves: string[], upto: number) => { const t = new Chess(currentP.current![1]); const out: string[] = []; moves.slice(0, upto + 1).forEach((u, k) => { const mv = t.findUci(u); if (!mv) return; if (k === upto) out.push(t.san(mv)); t.make(mv) }); return out[0] || '' }
  function checkLine() {
    const s = st.current; if (s.over) return
    if (!s.seq.length) return say('info', 'Play your line first', 'Make your move and the opponent’s replies on the board, then press Check line.')
    const exp = s.sol.slice(1)
    for (let k = 0; k < s.seq.length; k++) {
      if (s.seq[k] === exp[k]) continue
      if (k % 2 === 0) {
        const t = new Chess(currentP.current![1]); t.make(t.findUci(s.sol[0])!); s.seq.slice(0, k + 1).forEach((u) => t.make(t.findUci(u)!))
        if (t.status() === 'checkmate') { result(true); setMovable(null); return finishP(true) }
        result(false); return revealCalc(`Your line went wrong at ${sanAt([s.sol[0], ...s.seq], k + 1)}. The solution plays ${sanAt(s.sol, k + 1)}.`)
      }
      return say('bad', 'Check the defence', `Your own moves are right so far, but after them the opponent’s best reply is ${sanAt(s.sol, k + 1)}, not ${sanAt([s.sol[0], ...s.seq], k + 1)}. Undo and find their strongest answer.`)
    }
    if (s.seq.length >= exp.length || g.status() === 'checkmate') { result(true); setMovable(null); return finishP(true) }
    say('info', 'Correct so far', 'Keep going – the line isn’t finished yet.')
  }
  async function revealCalc(msg?: string) {
    const s = st.current; if (s.over) return; const myRun = s.run; s.over = true; setMovable(null)
    while (g.hist.length > s.base) g.undo(); tick(); if (!msg) result(false)
    for (let k = 1; k < s.sol.length && live(myRun); k++) { await later(650); const mv = g.findUci(s.sol[k]); if (!mv) break; g.make(mv); tick() }
    if (!live(myRun)) return
    finishP(false); if (msg) setExtra({ tone: 'bad', v: 'Where it went wrong', t: msg })
  }
  function undoCalc() { const s = st.current; if (s.over || !s.seq.length) return; g.undo(); s.seq.pop(); tick(); setMovable('any') }

  async function options() {
    const v = await choose('Puzzle options', '', [
      ...(forceCalc ? [] : [['calc', `${S.set.calc ? 'Turn off' : 'Turn on'} calculation mode`] as [string, string]]),
      ['auto', `${S.set.auto ? 'Turn off' : 'Turn on'} auto-advance`],
    ], 'Done')
    if (!v) return
    S.set[v] = !S.set[v]; S.setAt = Date.now(); save()
    if (v === 'calc') { if (st.current.first === null && currentP.current) run(currentP.current); else toast('Calculation mode ' + (S.set.calc ? 'starts' : 'ends') + ' with the next puzzle.') }
  }

  const goal = target; const prog = task ? taskProg(task) : 0; const doneTask = !!goal && prog >= goal
  const info = p ? (MINE_META[p[0]] ? 'From your game · ' + shortDate(MINE_META[p[0]].t) : kind === 'set' ? `Puzzle ${SETS[set!].indexOf(p) + 1} of ${SETS[set!].length}` : `Rating ${p[3]}`) : ''

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ title, ...taskHeader(title, task), headerRight: () => (
        <Pressable onPress={options} accessibilityRole="button" accessibilityLabel="Puzzle options" hitSlop={10}><Icon name="slider.horizontal.3" size={20} /></Pressable>
      ) }} />
      <ScrollView contentContainerStyle={{ paddingBottom: space.lg }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.sm }}>
          <T v="headline">{p ? (user ? 'Black to move' : 'White to move') : ' '}</T>
          {p ? <Tag label={info} /> : null}
        </View>
        <Board game={g} ply={ply} orient={user} movable={movable} arrows={arrows} hintSq={hintSq} onMove={onMove} />
        <View style={{ padding: space.lg, gap: space.sm }}>
          <Coach tone={coach.tone} verdict={coach.v}>{coach.t}</Coach>
          {extra ? <Coach tone={extra.tone} verdict={extra.v}>{extra.t}</Coach> : null}
          {(S.set.calc || forceCalc) && mode !== 'empty' ? <Tag label="Calculation mode" tone="brass" /> : null}
          {goal ? (doneTask
            ? <Coach tone="good" verdict="Task complete"><Muted>Keep going, or head back to today’s session.</Muted></Coach>
            : <Muted>{`${prog}/${goal} for today’s task`}</Muted>) : null}
        </View>
      </ScrollView>
      <ActionBar>
        {mode === 'play' || mode === 'watch' ? (<>
          <Button title="Hint" icon="lightbulb" onPress={hint} disabled={mode === 'watch'} style={{ flex: 1 }} />
          <Button title="Solution" icon="eye" onPress={solution} disabled={mode === 'watch'} style={{ flex: 1 }} />
        </>) : null}
        {mode === 'wrong' ? (<>
          <Button title="Hint" onPress={hint} style={{ flex: 1 }} small />
          <Button title="Solution" onPress={solution} style={{ flex: 1 }} small />
          <Button kind="primary" title="Try again" onPress={tryAgain} style={{ flex: 1.4 }} small />
        </>) : null}
        {mode === 'calc' ? (<>
          <Button title="Undo" onPress={undoCalc} style={{ flex: 1 }} small />
          <Button title="Solution" onPress={() => revealCalc()} style={{ flex: 1 }} small />
          <Button kind="primary" title="Check line" onPress={checkLine} style={{ flex: 1.4 }} small />
        </>) : null}
        {mode === 'done' ? (<>
          {doneTask ? <Button title="Back to today" onPress={backToToday} style={{ flex: 1 }} /> : null}
          <Button kind="primary" title="Next puzzle" icon="arrow.right" onPress={() => run(nextPuzzle())} style={{ flex: 1 }} />
        </>) : null}
        {mode === 'empty' ? <Button kind="primary" title={task ? 'Back to today' : 'Done'} onPress={() => (task ? backToToday() : router.back())} style={{ flex: 1 }} /> : null}
      </ActionBar>
    </View>
  )
}
