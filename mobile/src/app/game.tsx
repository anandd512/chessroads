// Game day: play one rapid game with full attention on chess.com or Lichess, then review it.
import React from 'react'
import { Linking, ScrollView, View } from 'react-native'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { T, Button, Card, ActionBar, Muted } from '@/ui/kit'
import { font, space, useTheme } from '@/ui/theme'
import { bump } from '@/lib/training'
import { backToToday } from '@/lib/nav'
import { toast } from '@/lib/dialogs'
import { useProgress } from '@/lib/store'
import { taskHeader } from '@/ui/TaskHeader'

export default function Game() {
  const c = useTheme(); const S = useProgress(); const { task, tc = '10+5' } = useLocalSearchParams<{ task?: string; tc?: string }>()
  const steps = [
    ['Play', `One ${tc} rapid game, with full attention.`],
    ['Every move', 'What did your opponent’s move change? Checks, captures, threats for both sides. Blunder-check before you move.'],
    ['Review without the engine', '10 minutes: where did the evaluation change? Where did you leave your opening prep?'],
    ['Then import it', 'ChessRoads checks it with Stockfish, adds your mistakes to your review queue and compares your opening with your repertoire. Importing a game played today completes this task.'],
  ]
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ title: 'Play and review', ...taskHeader('Play and review', task) }} />
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md }}>
        <Muted>One rapid game, played with full attention, then a short review.</Muted>
        <Card style={{ gap: space.lg }}>
          {steps.map(([h, b], i) => (
            <View key={h} style={{ flexDirection: 'row', gap: space.md }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c.brassSoft, alignItems: 'center', justifyContent: 'center' }}><T v="subhead" color={c.brassInk} style={{ fontFamily: font.sansHeavy }}>{i + 1}</T></View>
              <View style={{ flex: 1 }}><T v="headline">{h}</T><T v="serif">{b}</T></View>
            </View>
          ))}
        </Card>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button title="Open chess.com" icon="arrow.up.right" onPress={() => Linking.openURL('https://www.chess.com/play/online')} style={{ flex: 1 }} />
          <Button title="Open Lichess" icon="arrow.up.right" onPress={() => Linking.openURL('https://lichess.org/')} style={{ flex: 1 }} />
        </View>
      </ScrollView>
      <ActionBar>
        <Button title="Mark as done" onPress={() => { bump(task); toast('Nice. Game day done.'); backToToday() }} style={{ flex: 1 }} />
        <Button kind="brass" title={S.imp?.user ? 'Import and review it' : 'Link your games'} onPress={() => router.push('/games')} style={{ flex: 1.4 }} />
      </ActionBar>
    </View>
  )
}
