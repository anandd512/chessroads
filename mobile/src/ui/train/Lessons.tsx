// Train › Lessons: the lessons your road has reached first, later weeks and everything else folded away.
import React from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { T, Card, Tag, Muted, SectionTitle, Meter } from '@/ui/kit'
import { More } from '@/ui/More'
import { font, space, useTheme } from '@/ui/theme'
import { BASICS, MID, END, LESSONS, Lesson } from '@/lib/content'
import { useProgress } from '@/lib/store'
import { roadUse, course } from '@/lib/training'

const KIND: Record<string, string> = { text: 'Reading', demo: 'Demo', find: 'Find the move', quiz: 'Quiz', drill: 'Drill', sets: 'Puzzles' }

export function LessonsBody() {
  const S = useProgress()
  const done = [...BASICS, ...MID, ...END].filter((l) => S.lessons[l.id]?.complete).length
  const U = roadUse(), C = course(), pick = (ids: string[]) => ids.map((id) => LESSONS[id]).filter(Boolean)
  const groups = ([['Foundations', BASICS], ['Middlegame', MID], ['Endgame', END]] as const).map(([g, L]) => [g, L.filter((x) => !U.all.lessons.includes(x.id))] as const).filter(([, L]) => L.length)
  const nOther = groups.reduce((a, [, L]) => a + L.length, 0)
  return (<>
    <Muted style={{ marginBottom: space.sm }}>{`${done} of ${BASICS.length + MID.length + END.length} complete. Demos, find-the-move positions, quizzes and drills against the engine.`}</Muted>
    <SectionTitle>{U.week > 1 ? 'Your road so far' : 'This week'}</SectionTitle>
    <View style={{ gap: space.sm }}>{pick(U.now.lessons).map((L) => <LessonCard key={L.id} L={L} />)}</View>
    {U.later.lessons.length ? <More label={`Later on ${C.name} (${U.later.lessons.length})`}>{pick(U.later.lessons).map((L) => <LessonCard key={L.id} L={L} />)}</More> : null}
    {nOther ? (
      <More label={`Everything else (${nOther})`}>
        {groups.map(([g, L]) => (
          <View key={g} style={{ gap: space.sm }}>
            <T v="headline" style={{ marginTop: space.sm }}>{g}</T>
            {L.map((x) => <LessonCard key={x.id} L={x} />)}
          </View>
        ))}
      </More>
    ) : null}
  </>)
}

function LessonCard({ L }: { L: Lesson }) {
  const c = useTheme(); const S = useProgress(); const r = S.lessons[L.id]
  const parts = L.sections.length, dn = r ? new Set(r.done).size : 0
  const kinds = L.sections.map((s) => KIND[s.type]).filter((v, i, a) => a.indexOf(v) === i).join(' · ')
  return (
    <Card onPress={() => router.push({ pathname: '/lesson/[id]', params: { id: L.id } })} style={{ padding: space.md }} accessibilityLabel={`${L.title}. ${r?.complete ? 'Done' : `${dn} of ${parts} parts`}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <T v="callout" style={{ fontFamily: font.sansBold, flex: 1 }}>{L.title}</T>
        {r?.complete ? <Tag label="Done" tone="good" /> : <Tag label={`${parts} parts`} />}
      </View>
      <T v="footnote" color={c.muted}>{kinds}</T>
      {!r?.complete && dn ? <Meter f={dn / parts} /> : null}
    </Card>
  )
}
