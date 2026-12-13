// A queue of lines with a "Next line" button and an honest summary (web review B4/B5).
//   kind=due        repertoire lines due for review
//   kind=ecoReview  encyclopedia lines due for review
//   kind=practice   mixed encyclopedia practice: side=w|b|alt, count, and feat=<k> | fam=<name> | pool=all
import React, { useEffect, useMemo, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { OpeningTrainer } from '@/ui/OpeningTrainer'
import { T, Button, Card, Icon, Muted, ActionBar } from '@/ui/kit'
import { space, useTheme, font } from '@/ui/theme'
import { LINES, Line, eco, ecoId, ecoLine, ecoSideOK, plies, Side } from '@/lib/content'
import { PR } from '@/lib/store'
import { dueLines, dueEco, bump, lineMastery } from '@/lib/training'
import { backToToday } from '@/lib/nav'
import { taskHeader } from '@/ui/TaskHeader'

function pickPractice(idxs: number[], count: number, side: Side) {
  const pool = idxs.filter((i) => plies(i) >= 3 && plies(i) <= 18 && ecoSideOK(i, side)); const src = pool.length ? pool : idxs.filter((i) => ecoSideOK(i, side))
  const score = (i: number) => { const x = PR().lines[ecoId(eco().rows[i], side)]; return (x ? (x.perfect || 0) * 3 + (x.learned ? 1 : 0) : 0) + Math.random() * 2 }
  return [...src].sort((a, b) => score(a) - score(b)).slice(0, count)
}

export default function Queue() {
  const c = useTheme()
  const q = useLocalSearchParams<{ kind: 'due' | 'ecoReview' | 'practice'; task?: string; side?: Side | 'alt'; count?: string; feat?: string; fam?: string; pool?: string; title?: string }>()
  const [seed, setSeed] = useState(0)
  const list: Line[] = useMemo(() => {
    if (q.kind === 'due') return dueLines().map((id) => LINES[id])
    if (q.kind === 'ecoReview') return dueEco().map(([i, sd]) => ecoLine(i, sd))
    const E = eco(); const count = +(q.count || 5)
    const all = q.feat != null ? E.feat[+q.feat][3] : q.fam ? E.fams[q.fam] : q.pool === 'all' ? E.rows.map((_, i) => i) : E.feat.flatMap((f) => f[3])
    if (q.side === 'alt') return [...pickPractice(all, Math.ceil(count / 2), 'w').map((i) => ecoLine(i, 'w')), ...pickPractice(all, Math.floor(count / 2), 'b').map((i) => ecoLine(i, 'b'))]
    const sd = (q.side || 'w') as Side
    return pickPractice(all, count, sd).map((i) => ecoLine(i, sd))
  }, [seed]) // eslint-disable-line react-hooks/exhaustive-deps
  const [k, setK] = useState(0)
  const [modes, setModes] = useState<Record<number, 'learn' | 'drill'>>({})
  const [run, setRun] = useState(0)
  const [fin, setFin] = useState<boolean[]>([])
  const review = q.kind !== 'practice'
  const title = q.title || (q.kind === 'due' ? 'Repertoire review' : q.kind === 'ecoReview' ? 'Review due openings' : 'Opening practice')
  const exit = () => (q.task ? backToToday() : router.back())

  useEffect(() => { if (!list.length && q.kind === 'due') bump(q.task) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (!list.length) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, padding: space.lg, gap: space.lg }}>
        <Stack.Screen options={{ title, ...taskHeader(title, q.task) }} />
        <Icon name="checkmark.seal.fill" color={c.good} size={34} />
        <T v="title2">Nothing is due right now</T>
        <Muted>{review ? 'Lines come back 1, 3, 7, 14 and 30 days after clean drills.' : 'No suitable lines here for that side.'}</Muted>
        <Button kind="primary" title={q.task ? 'Back to today' : 'Done'} onPress={exit} />
      </View>
    )
  }

  if (k >= list.length) {
    const nDone = fin.filter(Boolean).length
    return (
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <Stack.Screen options={{ title, ...taskHeader(title, q.task) }} />
        <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md }}>
          <T v="title">{nDone === list.length ? (review ? 'Review complete' : 'Practice complete') : 'Practice ended'}</T>
          <Muted>{`${nDone} of ${list.length} lines played`}</Muted>
          <Card style={{ gap: space.md }}>
            {list.map((l, n) => (
              <View key={l.id} style={{ flexDirection: 'row', gap: space.md }}>
                <Icon name={fin[n] ? 'checkmark.circle.fill' : 'minus.circle'} color={fin[n] ? c.good : c.muted} size={20} />
                <View style={{ flex: 1 }}>
                  <T v="callout" style={{ fontFamily: font.sansMedium }}>{l.title}</T>
                  <T v="footnote" color={c.muted}>{(l.side === 'w' ? 'As White' : 'As Black') + ' · ' + (fin[n] ? `mastery ${lineMastery(l.id)}/3` : 'Skipped')}</T>
                </View>
              </View>
            ))}
          </Card>
        </ScrollView>
        <ActionBar>
          {!review ? <Button title="Practise again" onPress={() => { setSeed((n) => n + 1); setK(0); setFin([]); setModes({}) }} style={{ flex: 1 }} /> : null}
          <Button kind="primary" title={q.task ? 'Back to today' : 'Done'} onPress={exit} style={{ flex: 1 }} />
        </ActionBar>
      </View>
    )
  }

  const line = list[k]
  const learned = !!PR().lines[line.id]?.learned
  const mode = modes[k] || (review || learned ? 'drill' : 'learn')
  const last = k === list.length - 1
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ title: line.title, headerRight: () => <Button small kind="plain" title="End" onPress={() => setK(list.length)} /> }} />
      <OpeningTrainer key={`${k}:${run}`} line={line} mode={mode} task={q.task} label={`${review ? 'Review' : 'Line'} ${k + 1} of ${list.length}`}
        onMode={(m) => { setModes({ ...modes, [k]: m }); setRun((n) => n + 1) }}
        onFinish={() => setFin((f) => { const x = [...f]; x[k] = true; return x })}
        next={{ label: last ? (review ? 'Finish review' : 'See summary') : 'Next line', onPress: () => { setK(k + 1); setRun(0) } }} />
    </View>
  )
}
