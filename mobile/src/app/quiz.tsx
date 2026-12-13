// Name that opening. Easy: 49 main openings. Hard (?hard=1 with feat|fam|all): the exact variation, all choices
// from the same family. Watch the moves, pick the name, ten questions.
import React, { useEffect, useRef, useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { Stack, useLocalSearchParams } from 'expo-router'
import { T, Coach, Button, ActionBar, Muted } from '@/ui/kit'
import { font, space, useTheme } from '@/ui/theme'
import { Board } from '@/ui/Board'
import { Chess, moveText } from '@/lib/chess'
import { OPENING_NAMES, eco, ecoFam, plies } from '@/lib/content'
import { bump } from '@/lib/training'
import { haptic } from '@/lib/device'
import { sound } from '@/lib/sound'
import { backToToday } from '@/lib/nav'
import { taskHeader } from '@/ui/TaskHeader'

function shuffle<T>(a: T[]): T[] { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
interface Q { moves: string; answer: string; options: string[]; explain: string; title: string }

function easyQuestions(): Q[] {
  return shuffle(OPENING_NAMES).slice(0, 10).map(([name, mv, idea]) => ({
    moves: mv, answer: name, explain: idea, title: name,
    options: shuffle([name, ...shuffle(OPENING_NAMES.filter((o) => o[0] !== name)).slice(0, 3).map((o) => o[0])]),
  }))
}
function hardQuestions(idxs: number[]): Q[] {
  const E = eco()
  const cand = idxs.filter((i) => E.rows[i][1].includes(':') && plies(i) >= 3)
  return shuffle(cand).slice(0, 10).map((i) => {
    const r = E.rows[i]
    const pickDistinct = (pool: number[]) => { const seen = new Set([r[1]]); const out: string[] = []; for (const j of shuffle(pool)) { const nm = E.rows[j][1]; if (j === i || seen.has(nm)) continue; seen.add(nm); out.push(nm); if (out.length === 3) break } return out }
    let others = pickDistinct(E.fams[ecoFam(r[1])]); if (others.length < 3) others = pickDistinct([...E.fams[ecoFam(r[1])], ...idxs])
    return { moves: r[2], answer: r[1], options: shuffle([r[1], ...others]), explain: '', title: r[0] + ' · ' + r[1] }
  })
}

export default function Quiz() {
  const c = useTheme()
  const q = useLocalSearchParams<{ task?: string; hard?: string; feat?: string; fam?: string; title?: string }>()
  const hard = q.hard === '1'
  const build = () => {
    if (!hard) return easyQuestions()
    const E = eco(); const idxs = q.feat != null ? E.feat[+q.feat][3] : q.fam ? E.fams[q.fam] : E.feat.flatMap((f) => f[3])
    return hardQuestions(idxs)
  }
  const [qs, setQs] = useState<Q[]>(build)
  const [qi, setQi] = useState(0); const [score, setScore] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [showing, setShowing] = useState(true)
  const g = useRef(new Chess()).current; const [ply, setPly] = useState(0)
  const alive = useRef(true); const runId = useRef(0)
  useEffect(() => () => { alive.current = false }, [])

  useEffect(() => {
    if (qi >= qs.length) { bump(q.task); return }
    const my = ++runId.current; g.load('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'); setPly((n) => n + 1); setShowing(true); setPicked(null)
    ;(async () => {
      for (const s of qs[qi].moves.split(' ')) {
        await new Promise((r) => setTimeout(r, hard ? 300 : 380)); if (!alive.current || runId.current !== my) return
        const x = g.findSan(s); if (!x) break; g.make(x); setPly((n) => n + 1)
      }
      setShowing(false)
    })()
  }, [qi, qs]) // eslint-disable-line react-hooks/exhaustive-deps

  const title = hard ? 'Name the variation' + (q.title ? ': ' + q.title : '') : 'Name that opening'
  if (!qs.length) return <View style={{ flex: 1, backgroundColor: c.bg, padding: space.lg }}><Stack.Screen options={{ title, ...taskHeader(title, q.task) }} /><Muted>Not enough named variations here for a quiz.</Muted></View>
  if (qi >= qs.length) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <Stack.Screen options={{ title, ...taskHeader(title, q.task) }} />
        <View style={{ padding: space.lg, gap: space.md }}>
          <T v="largeTitle">{`${score} / ${qs.length}`}</T>
          <Coach tone="good" verdict={score >= 8 ? 'Excellent recognition' : 'Keep going'}>{hard ? 'Variation names are hard – the ones you missed are worth learning from the list.' : 'Review the ones you missed – you will meet them in your games.'}</Coach>
        </View>
        <View style={{ flex: 1 }} />
        <ActionBar>
          <Button title="Ten more" onPress={() => { setQs(build()); setQi(0); setScore(0) }} style={{ flex: 1 }} />
          {q.task ? <Button kind="primary" title="Back to today" onPress={backToToday} style={{ flex: 1 }} /> : null}
        </ActionBar>
      </View>
    )
  }
  const cur = qs[qi]; const right = picked === cur.answer
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ title, ...taskHeader(title, q.task) }} />
      <ScrollView contentContainerStyle={{ paddingBottom: space.lg }}>
        <View style={{ paddingHorizontal: space.lg, paddingVertical: space.sm, flexDirection: 'row', justifyContent: 'space-between' }}>
          <Muted>{`Question ${qi + 1} of ${qs.length}`}</Muted><Muted>{`Score ${score}`}</Muted>
        </View>
        <Board game={g} ply={ply} orient={0} movable={null} />
        <View style={{ padding: space.lg, gap: space.sm }}>
          <T v="subhead" style={{ fontVariant: ['tabular-nums'] }}>{showing ? 'Watch the moves…' : moveText(cur.moves.split(' '), 0)}</T>
          {!showing ? cur.options.map((o) => {
            const isAns = o === cur.answer, isPick = o === picked
            const bg = picked ? (isAns ? c.goodSoft : isPick ? c.badSoft : c.surface) : c.surface
            const bc = picked ? (isAns ? c.good : isPick ? c.bad : c.line) : c.line
            return (
              <Pressable key={o} disabled={!!picked} accessibilityRole="button" accessibilityState={{ disabled: !!picked, selected: isPick }}
                onPress={() => { setPicked(o); if (o === cur.answer) { setScore((s) => s + 1); haptic.good(); sound('correct') } else { haptic.bad(); sound('incorrect') } }}
                style={{ minHeight: 50, justifyContent: 'center', paddingHorizontal: space.md, borderRadius: 12, borderWidth: 1, borderColor: bc, backgroundColor: bg }}>
                <T v="callout" style={{ fontFamily: font.serif }}>{o}</T>
              </Pressable>
            )
          }) : null}
          {picked ? <Coach tone={right ? 'good' : 'bad'} verdict={cur.title}>{cur.explain || (right ? 'Correct.' : 'Remember this move order.')}</Coach> : null}
        </View>
      </ScrollView>
      {picked ? <ActionBar><Button kind="primary" title={qi + 1 < qs.length ? 'Next question' : 'See score'} onPress={() => setQi(qi + 1)} style={{ flex: 1 }} /></ActionBar> : null}
    </View>
  )
}
