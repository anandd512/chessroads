// Lessons: foundations, middlegame plans and the endgames every strong club player knows.
import React from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { Page, T, Card, Tag, Muted, SectionTitle, Meter } from '@/ui/kit'
import { font, space, useTheme } from '@/ui/theme'
import { BASICS, MID, END, Lesson } from '@/lib/content'
import { useProgress } from '@/lib/store'

const KIND: Record<string, string> = { text: 'Reading', demo: 'Demo', find: 'Find the move', quiz: 'Quiz', drill: 'Drill', sets: 'Puzzles' }

export default function Lessons() {
  const S = useProgress()
  const done = [...BASICS, ...MID, ...END].filter((l) => S.lessons[l.id]?.complete).length
  return (
    <Page title="Lessons">
      <Muted style={{ marginTop: -space.sm }}>{`${done} of ${BASICS.length + MID.length + END.length} complete. Demos, find-the-move positions, quizzes and drills against the engine.`}</Muted>
      <SectionTitle>Foundations</SectionTitle>
      <Muted style={{ marginBottom: space.sm }}>The habits every game is built on: safe moves, opening principles, good trades and basic mates.</Muted>
      <View style={{ gap: space.sm }}>{BASICS.map((L) => <LessonCard key={L.id} L={L} />)}</View>
      <SectionTitle>Middlegame</SectionTitle>
      <Muted style={{ marginBottom: space.sm }}>Plans and patterns for positions without immediate tactics.</Muted>
      <View style={{ gap: space.sm }}>{MID.map((L) => <LessonCard key={L.id} L={L} />)}</View>
      <SectionTitle>Endgame</SectionTitle>
      <Muted style={{ marginBottom: space.sm }}>Essential positions, then prove it against Stockfish.</Muted>
      <View style={{ gap: space.sm }}>{END.map((L) => <LessonCard key={L.id} L={L} />)}</View>
    </Page>
  )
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
