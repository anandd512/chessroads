// Learn a line with arrows and reasons, or drill it from memory. Good alternatives are recognised, not punished.
// Port of the website's openingScreen; results go through finishLine() so spaced repetition matches exactly.
import React, { useEffect, useRef, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { Board, Arrow } from './Board'
import { T, Coach, Button, ActionBar, Muted, Tone } from './kit'
import { space, useTheme } from './theme'
import { Chess, Move } from '../lib/chess'
import { Line, ALTS } from '../lib/content'
import { finishLine, bump } from '../lib/training'
import { haptic } from '../lib/device'
import { sound } from '../lib/sound'

export interface TrainerProps {
  line: Line
  mode: 'learn' | 'drill'
  task?: string
  label?: string
  onMode: (m: 'learn' | 'drill') => void
  onFinish?: (mode: 'learn' | 'drill', mistakes: number) => void
  next?: { label: string; onPress: () => void }
}

export function OpeningTrainer({ line, mode, task, label, onMode, onFinish, next }: TrainerProps) {
  const c = useTheme()
  const g = useRef(new Chess()).current
  const user = (line.side === 'w' ? 0 : 1) as 0 | 1
  const [ply, setPly] = useState(0); const tick = () => setPly((n) => n + 1)
  const [arrows, setArrows] = useState<Arrow[]>([])
  const [movable, setMovable] = useState<null | 0 | 1>(null)
  const [coach, setCoach] = useState<{ tone: Tone; v: string; t: string }>({ tone: 'info', v: mode === 'learn' ? 'Learn' : 'Drill', t: line.intro })
  const [done, setDone] = useState(false)
  const [played, setPlayed] = useState<string[]>([])
  const st = useRef({ i: 0, mistakes: 0, errHere: false, alive: true })
  const say = (tone: Tone, v: string, t = '') => setCoach({ tone, v, t })
  const later = (ms: number) => new Promise((r) => setTimeout(r, ms))


  useEffect(() => {
    const s = st.current; s.alive = true
    const t = setTimeout(step, mode === 'learn' ? 900 : 500)
    return () => { s.alive = false; clearTimeout(t) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const exp = () => g.findSan(line.moves[st.current.i][0])

  async function step(): Promise<void> {
    const s = st.current; if (!s.alive) return
    setArrows([])
    if (s.i >= line.moves.length) return finish()
    const [san, note] = line.moves[s.i]
    if (g.turn !== user) {
      setMovable(null); await later(s.i === 0 ? 300 : 550); if (!s.alive) return
      const mv = g.findSan(san); if (!mv) { say('bad', 'Line data problem', `The move ${san} isn’t legal here. Please report this line.`); return }
      const sn = g.san(mv); g.make(mv); setPlayed((p) => [...p, sn]); s.i++; tick()
      if (note) say('plain', 'Opponent: ' + sn, note)
      await later(note ? 250 : 0); return step()
    }
    setMovable(user); s.errHere = false
    if (mode === 'learn') { const mv = exp(); if (mv) setArrows([{ from: mv.from, to: mv.to }]) }
    if (s.i === 0 || !line.moves[s.i - 1][1]) say('info', 'Your move', mode === 'learn' ? 'Play the arrow move. The reason follows.' : 'What does your repertoire play here?')
  }

  async function onMove(mv: Move) {
    const s = st.current; const e = exp(); if (!e) return
    if (mv.from === e.from && mv.to === e.to && (mv.promo || 0) === (e.promo || 0)) {
      const sn = g.san(mv); g.make(mv); setPlayed((p) => [...p, sn]); const note = line.moves[s.i][1]; s.i++; tick()
      say('good', sn + ' ✓', note || 'Correct.'); await later(500); step()
      return
    }
    const want = g.san(e); const alt = (ALTS[line.id] || []).find((a) => a[0] === s.i); const ms = g.san(mv).replace(/[+#]/g, '')
    if (alt && alt[1].map((x) => x.replace(/[+#]/g, '')).includes(ms)) {
      say('info', g.san(mv) + ' is also a good move', `It isn’t a mistake – the engine rates it about equal. But your repertoire plays ${want}: sticking to one system means fewer positions to learn. Play ${want}.`)
      setArrows([{ from: e.from, to: e.to }]); return
    }
    if (!s.errHere) s.mistakes++
    s.errHere = true; haptic.bad(); sound('incorrect')
    say('bad', g.san(mv) + ' is not the repertoire move', `Play ${want}. ${line.moves[s.i][1] || ''}`)
    setArrows([{ from: e.from, to: e.to }]); tick()
  }

  function showMove() {
    const s = st.current; if (s.i >= line.moves.length || g.turn !== user || done) return
    const mv = exp(); if (!mv) return
    if (mode === 'drill' && !s.errHere) s.mistakes++
    setArrows([{ from: mv.from, to: mv.to }]); s.errHere = true
    if (mode === 'drill') say('info', 'Move shown', 'Peeking counts as a slip in drill mode – the line will come back sooner.')
  }

  function finish() {
    const s = st.current; setMovable(null); setDone(true)
    const msg = finishLine(line, mode, s.mistakes); bump(task); onFinish?.(mode, s.mistakes)
    const trap = line.group === 'Traps'
    if (!(mode === 'drill' && s.mistakes)) haptic.good()
    say(s.mistakes && mode === 'drill' ? 'bad' : 'good', trap ? 'Lesson' : 'Line complete', msg)
  }

  const user0 = line.side === 'w'
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingBottom: space.lg }}>
        <View style={{ paddingHorizontal: space.lg, paddingVertical: space.sm, gap: 2 }}>
          <Muted style={{ fontSize: 13 }}>{(label ? label + ' · ' : '') + line.group + ' · ' + (user0 ? 'You play White' : 'You play Black')}</Muted>
          <T v="footnote" color={c.brassInk} style={{ fontWeight: '700' }}>{mode === 'learn' ? 'LEARN · arrows show each move' : 'DRILL · play from memory'}</T>
        </View>
        <Board game={g} ply={ply} orient={user} movable={done ? null : movable} arrows={arrows} onMove={onMove} showMoves={false} />
        <View style={{ padding: space.lg, gap: space.sm }}>
          <Coach tone={coach.tone} verdict={coach.v}>{coach.t}</Coach>
          <View style={{ backgroundColor: c.surface, borderRadius: 12, padding: space.md, borderWidth: 0.5, borderColor: c.line }} accessible accessibilityLabel={'Moves: ' + played.join(' ')}>
            <T v="subhead" style={{ fontVariant: ['tabular-nums'], lineHeight: 24 }}>
              {played.length ? played.map((s, k) => (k % 2 === 0 ? `${k / 2 + 1}.${s} ` : `${s}  `)).join('') : <T v="subhead" color={c.muted}>Moves will appear here.</T>}
            </T>
          </View>
        </View>
      </ScrollView>
      <ActionBar>
        {done ? (<>
          <Button title={next ? 'Drill again' : 'Drill it'} onPress={() => onMode('drill')} style={{ flex: 1 }} kind={next ? 'secondary' : 'primary'} />
          {next ? <Button kind="primary" title={next.label} icon="arrow.right" onPress={next.onPress} style={{ flex: 1.3 }} /> : null}
        </>) : (<>
          <Button small title="Show move" onPress={showMove} style={{ flex: 1 }} />
          <Button small title={mode === 'learn' ? 'Switch to drill' : 'Switch to learn'} onPress={() => onMode(mode === 'learn' ? 'drill' : 'learn')} style={{ flex: 1.2 }} />
          <Button small title="Restart" onPress={() => onMode(mode)} style={{ flex: 0.9 }} />
        </>)}
      </ActionBar>
    </View>
  )
}
