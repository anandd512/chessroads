// An opening family that isn't featured: every named line, practice from either side.
import React from 'react'
import { ScrollView, View } from 'react-native'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { Button, Muted, SectionTitle } from '@/ui/kit'
import { space, useTheme } from '@/ui/theme'
import { VarList } from '@/ui/VarList'
import { eco, plies } from '@/lib/content'

export default function Family() {
  const c = useTheme(); const { name } = useLocalSearchParams<{ name: string }>(); const E = eco()
  const idxs = [...(E.fams[name] || [])].sort((a, b) => plies(a) - plies(b))
  const n = Math.min(5, idxs.length)
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: space.lg, paddingBottom: 60 }} contentInsetAdjustmentBehavior="automatic">
      <Stack.Screen options={{ title: name }} />
      <Muted>{`${idxs.length} named line${idxs.length > 1 ? 's' : ''}. Learn them from either side, then practise from memory.`}</Muted>
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.md }}>
        <Button kind="primary" title="As White" onPress={() => router.push({ pathname: '/queue', params: { kind: 'practice', fam: name, side: 'w', count: String(n), title: name } })} style={{ flex: 1 }} />
        <Button kind="primary" title="As Black" onPress={() => router.push({ pathname: '/queue', params: { kind: 'practice', fam: name, side: 'b', count: String(n), title: name } })} style={{ flex: 1 }} />
      </View>
      {idxs.length >= 4 ? <Button title="Quiz: name the variation" onPress={() => router.push({ pathname: '/quiz', params: { hard: '1', fam: name, title: name } })} style={{ marginTop: space.sm }} /> : null}
      <SectionTitle>All lines</SectionTitle>
      <VarList idxs={idxs} />
    </ScrollView>
  )
}
