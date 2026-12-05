// Session complete: a small celebration, the numbers, what moved on, and what's next.
import React, { useEffect } from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { Page, T, Stat, SectionTitle, Button, Icon, Muted, Card } from '@/ui/kit'
import { space, useTheme, font } from '@/ui/theme'
import { lastSummary } from '@/lib/session'
import { curSession, planComplete, taskLabel } from '@/lib/training'
import { haptic } from '@/lib/device'

export default function SummaryScreen() {
  const c = useTheme(); const sum = lastSummary()
  useEffect(() => { if (sum?.allDone) haptic.good() }, [sum])
  if (!sum) return <Page title="Session ended"><Button kind="primary" title="Back to today" onPress={() => router.back()} /></Page>
  const n = planComplete() ? null : curSession()
  const done = sum.tasks.filter((t) => t[1]).length
  return (
    <Page overline={sum.title} title={sum.allDone ? 'Session complete' : 'Session ended'}>
      {sum.allDone ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: space.md }}>
          <Icon name="flame.fill" color={c.brass} size={22} />
          <T v="headline" color={c.brassInk}>Another day on the road. See you next session.</T>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
        <Stat value={`${done}/${sum.tasks.length}`} label="Tasks done" />
        <Stat value={sum.puz} label="Puzzles attempted" />
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
        <Stat value={sum.puz ? Math.round((sum.ok / sum.puz) * 100) + '%' : '–'} label="Solved" />
        <Stat value={sum.dr == null ? '–' : (sum.dr > 0 ? '+' : '') + sum.dr} label="Puzzle rating change" />
      </View>
      <SectionTitle>What you did</SectionTitle>
      <Card style={{ gap: space.md }}>
        {sum.tasks.map(([label, ok, carried], i) => (
          <View key={i} style={{ flexDirection: 'row', gap: space.md, alignItems: 'flex-start' }}>
            <Icon name={ok ? 'checkmark.circle.fill' : carried ? 'arrow.uturn.right.circle' : 'minus.circle'} color={ok ? c.good : carried ? c.brass : c.muted} size={20} />
            <View style={{ flex: 1 }}>
              <T v="callout" style={{ fontFamily: font.sansMedium }}>{label}</T>
              {!ok ? <T v="footnote" color={c.muted}>{carried ? 'Moved to your next session' : 'Skipped'}</T> : null}
            </View>
          </View>
        ))}
      </Card>
      {n ? (<>
        <SectionTitle>Next session</SectionTitle>
        <Muted>{`Week ${n.wi + 1} · ${n.title}: ` + n.tasks.map((t) => taskLabel(t)[0]).join(' · ')}</Muted>
      </>) : null}
      <Button kind="primary" title="Back to today" onPress={() => router.back()} style={{ marginTop: space.xl }} />
    </Page>
  )
}
