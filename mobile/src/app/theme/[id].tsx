// A tactics theme: what it is and how to spot it, then into the puzzles.
import React from 'react'
import { ScrollView, View } from 'react-native'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { T, Button, Card, Meter, Muted } from '@/ui/kit'
import { space, useTheme, font } from '@/ui/theme'
import { THEMES, SETS } from '@/lib/content'
import { PR, save, useProgress } from '@/lib/store'

export default function ThemeIntro() {
  const c = useTheme(); const S = useProgress()
  const { id } = useLocalSearchParams<{ id: string }>()
  const th = THEMES[id]; if (!th) return null
  const [name, what, spot] = th; const list = SETS[id] || []; const n = list.filter((p) => S.puz[p[0]]).length
  const ok = list.filter((p) => S.puz[p[0]]?.ok).length
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 60 }} contentInsetAdjustmentBehavior="automatic">
      <Stack.Screen options={{ title: name }} />
      <T v="serif">{what}</T>
      <Card style={{ backgroundColor: c.brassSoft, borderColor: 'transparent' }}>
        <T v="overline" color={c.brassInk}>How to spot it</T>
        <T v="serif">{spot}</T>
      </Card>
      <View style={{ gap: 6 }}>
        <Muted>{`${n} of ${list.length} tried${n ? ` · ${Math.round((ok / n) * 100)}% solved` : ''}`}</Muted>
        <Meter f={n / Math.max(1, list.length)} />
      </View>
      <Button kind="primary" title={n ? 'Continue puzzles' : 'Start puzzles'} icon="play.fill" onPress={() => router.push({ pathname: '/puzzles', params: { kind: 'set', set: id } })} />
      {n ? <Button title="Start from the first puzzle" onPress={() => { PR().setPos[id] = 0; save(); router.push({ pathname: '/puzzles', params: { kind: 'set', set: id, restart: '1' } }) }} /> : null}
      <Muted style={{ fontFamily: font.sans, fontSize: 13 }}>Puzzles run from easy to hard. Missed ones come back in Mistake review until you solve them cleanly.</Muted>
    </ScrollView>
  )
}
