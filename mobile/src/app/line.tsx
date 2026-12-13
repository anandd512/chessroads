// One opening line: a repertoire line or trap (?id=) or an encyclopedia line (?eco=<row>&side=w|b).
import React, { useState } from 'react'
import { View } from 'react-native'
import { Stack, useLocalSearchParams } from 'expo-router'
import { OpeningTrainer } from '@/ui/OpeningTrainer'
import { useTheme } from '@/ui/theme'
import { LINES, ecoLine, Side } from '@/lib/content'
import { taskHeader } from '@/ui/TaskHeader'

export default function LineScreen() {
  const c = useTheme()
  const q = useLocalSearchParams<{ id?: string; eco?: string; side?: Side; mode?: 'learn' | 'drill'; task?: string }>()
  const line = q.eco != null ? ecoLine(+q.eco, q.side || 'w') : LINES[q.id!]
  const [mode, setMode] = useState<'learn' | 'drill'>(q.mode || 'learn')
  const [run, setRun] = useState(0)
  if (!line) return null
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ title: line.title, ...taskHeader(line.title, q.task) }} />
      <OpeningTrainer key={run} line={line} mode={mode} task={q.task} onMode={(m) => { setMode(m); setRun((n) => n + 1) }} />
    </View>
  )
}
