// Your road: switch between Road to 1600, 2000 and 2400 (each keeps its place), see every week, or jump ahead.
import React from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { T, Tag, Muted, SectionTitle } from '@/ui/kit'
import { font, space, useTheme } from '@/ui/theme'
import { COURSES, Course } from '@/lib/content'
import { PR, useProgress } from '@/lib/store'
import { course, curPlan, curSession, jumpToWeek, planComplete, switchCourse } from '@/lib/training'
import { ask, toast } from '@/lib/dialogs'

export default function Road() {
  const c = useTheme(); useProgress()
  const P = curPlan(), C = course()
  const cur = planComplete() ? P.length : curSession().wi
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: space.lg, paddingBottom: 60, gap: space.sm }} contentInsetAdjustmentBehavior="automatic">
      <SectionTitle>Courses</SectionTitle>
      <Muted style={{ marginBottom: space.sm }}>Each road keeps its own place. Puzzles, lines and lessons you have done count on every road.</Muted>
      {COURSES.map((x) => <CourseCard key={x.id} x={x} />)}

      <SectionTitle>{`${C.name}: the 24-week road`}</SectionTitle>
      <Muted style={{ marginBottom: space.sm }}>Tap a week to jump there. Your puzzles, lines and lessons are kept; only the session queue moves.</Muted>
      {P.map((w, i) => {
        const isCur = i === cur, past = i < cur
        return (
          <Pressable key={i} accessibilityRole="button" accessibilityLabel={`Week ${i + 1}: ${w.title}. Checkpoint: ${w.cp}.${isCur ? ' Current week.' : ''}`}
            onPress={async () => { if (i === cur) return; if (await ask(`Jump to week ${i + 1}?`, 'Your progress in puzzles, lines and lessons is kept. Only the session queue moves.', 'Jump')) { jumpToWeek(i); toast(`Moved to week ${i + 1}.`) } }}
            style={({ pressed }) => ({ flexDirection: 'row', gap: space.md, padding: space.md, borderRadius: 14, backgroundColor: c.surface, borderWidth: isCur ? 1.5 : 0.5, borderColor: isCur ? c.brass : c.line, opacity: pressed ? 0.8 : past ? 0.6 : 1 })}>
            <View style={{ width: 36, alignItems: 'center' }}>
              <T v="numeral" color={isCur ? c.brass : past ? c.muted : c.ink} style={{ fontSize: 22 }}>{i + 1}</T>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="callout" style={{ fontFamily: font.sansBold }}>{w.title}</T>
              <T v="footnote" color={c.muted}>{w.cp}</T>
            </View>
            {isCur ? <Tag label="Now" tone="brass" /> : past ? <Tag label="Done" tone="good" /> : null}
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

function CourseCard({ x }: { x: Course }) {
  const c = useTheme(); const S = PR()
  const on = S.course === x.id, k = S.shelf[x.id], wk = k && k.plan.idx > 0 ? Math.min(24, Math.floor(k.plan.idx / 7) + 1) : 0
  const pick = async () => {
    if (on) return
    const msg = (wk ? `You’ll pick up where you left it, in week ${wk}. ` : 'You’ll start at week 1. ') + `Your place in ${course().name} is kept, so you can switch back at any time.`
    if (await ask(`Switch to ${x.name}?`, msg, 'Switch')) { switchCourse(x.id); toast(`You’re on ${x.name}.`) }
  }
  return (
    <Pressable onPress={pick} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${x.name}. ${x.desc}${on ? ' Your course.' : wk ? ` Paused at week ${wk}.` : ''}`}
      style={({ pressed }) => ({ gap: 4, padding: space.md, borderRadius: 14, backgroundColor: c.surface, borderWidth: on ? 1.5 : 0.5, borderColor: on ? c.brass : c.line, opacity: pressed ? 0.8 : 1 })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <T v="callout" style={{ fontFamily: font.sansBold, flex: 1 }}>{x.name}</T>
        {on ? <Tag label="Your course" tone="good" /> : wk ? <Tag label={`Week ${wk}`} /> : null}
      </View>
      <T v="footnote" color={c.muted}>{x.desc}</T>
    </Pressable>
  )
}
