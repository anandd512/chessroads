// A featured opening from the encyclopedia: the idea, practice from either side, puzzles, quiz, every line.
import React from 'react'
import { ScrollView, View } from 'react-native'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { T, Button, Stat, SectionTitle } from '@/ui/kit'
import { space, useTheme } from '@/ui/theme'
import { VarList, ecoMastery } from '@/ui/VarList'
import { eco, plies, FEAT_IDEAS, SETS } from '@/lib/content'
import { moveText } from '@/lib/chess'
import { useProgress } from '@/lib/store'

export default function FeaturedOpening() {
  const c = useTheme(); const S = useProgress()
  const { k } = useLocalSearchParams<{ k: string }>(); const E = eco(); const f = E.feat[+k]; if (!f) return null
  const idxs = [...f[3]].sort((a, b) => plies(a) - plies(b) || E.rows[a][1].localeCompare(E.rows[b][1]))
  const ms = idxs.filter((i) => ecoMastery(i) >= 1).length; const puz = SETS['feat' + k] || []
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: space.lg, paddingBottom: 60 }} contentInsetAdjustmentBehavior="automatic">
      <Stack.Screen options={{ title: f[0] }} />
      <T v="subhead" color={c.muted} style={{ fontVariant: ['tabular-nums'] }}>{moveText(f[2].split(' '), 0)}</T>
      <T v="serif" style={{ marginTop: space.sm }}>{FEAT_IDEAS[+k]}</T>
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.lg }}>
        <Stat value={idxs.length} label="Named lines" />
        <Stat value={ms} label="Drilled cleanly" />
        <Stat value={`${puz.filter((p) => S.puz[p[0]]).length}/${puz.length}`} label="Puzzles tried" />
      </View>
      <SectionTitle>Practise</SectionTitle>
      <View style={{ gap: space.sm }}>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button kind="primary" title="5 lines as White" onPress={() => router.push({ pathname: '/queue', params: { kind: 'practice', feat: k, side: 'w', count: '5', title: f[0] } })} style={{ flex: 1 }} />
          <Button kind="primary" title="5 as Black" onPress={() => router.push({ pathname: '/queue', params: { kind: 'practice', feat: k, side: 'b', count: '5', title: f[0] } })} style={{ flex: 1 }} />
        </View>
        <Button title="Puzzles from this opening" onPress={() => router.push({ pathname: '/puzzles', params: { kind: 'set', set: 'feat' + k, title: f[0] + ' puzzles' } })} />
        <Button title="Quiz: name the variation" onPress={() => router.push({ pathname: '/quiz', params: { hard: '1', feat: k, title: f[0] } })} />
      </View>
      <SectionTitle>All lines</SectionTitle>
      <VarList idxs={idxs} />
    </ScrollView>
  )
}
