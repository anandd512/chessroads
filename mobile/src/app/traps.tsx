// Twelve classic opening traps: spring them, and never fall for them.
import React from 'react'
import { ScrollView, View } from 'react-native'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { T, Card, Tag, Button, Muted } from '@/ui/kit'
import { space, useTheme } from '@/ui/theme'
import { TRAPS } from '@/lib/content'
import { useProgress } from '@/lib/store'
import { taskHeader } from '@/ui/TaskHeader'

export default function Traps() {
  const c = useTheme(); const S = useProgress()
  const { task } = useLocalSearchParams<{ task?: string }>()
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 60 }} contentInsetAdjustmentBehavior="automatic">
      <Stack.Screen options={{ title: 'Opening traps', ...taskHeader('Opening traps', task) }} />
      <Muted>Play through each trap. Know them from both sides: spring them on opponents, and never fall for them yourself.</Muted>
      {TRAPS.map((l) => (
        <Card key={l.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
            <T v="headline" style={{ flex: 1 }}>{l.title}</T>
            <Tag label={l.side === 'w' ? 'As White' : 'As Black'} />
          </View>
          <Muted>{l.intro}</Muted>
          <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center', marginTop: 4 }}>
            <Button small kind="primary" title="Play through" onPress={() => router.push({ pathname: '/line', params: { id: l.id, mode: 'learn', task } })} />
            <Button small title="From memory" onPress={() => router.push({ pathname: '/line', params: { id: l.id, mode: 'drill', task } })} />
            {S.lines[l.id]?.learned ? <Tag label="Done" tone="good" /> : null}
          </View>
        </Card>
      ))}
    </ScrollView>
  )
}
