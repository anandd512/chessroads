// The 24-week road, with "jump to week" for people who already know the early material.
import React from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { T, Tag, Muted } from '@/ui/kit'
import { font, space, useTheme } from '@/ui/theme'
import { PLAN } from '@/lib/content'
import { useProgress } from '@/lib/store'
import { curSession, jumpToWeek, planComplete } from '@/lib/training'
import { ask, toast } from '@/lib/dialogs'

export default function Road() {
  const c = useTheme(); useProgress()
  const cur = planComplete() ? PLAN.length : curSession().wi
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: space.lg, paddingBottom: 60, gap: space.sm }} contentInsetAdjustmentBehavior="automatic">
      <Muted style={{ marginBottom: space.sm }}>Tap a week to jump there. Your puzzles, lines and lessons are kept; only the session queue moves.</Muted>
      {PLAN.map((w, i) => {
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
