// Header title for screens opened from Today: the screen's title with "Today's session · Task 1 of 3" under it, so you
// always know where you are in the session (same as the website's task line under the page title).
import React from 'react'
import { View } from 'react-native'
import { T } from './kit'
import { font, useTheme } from './theme'
import { curSession, planComplete } from '@/lib/training'

function TaskTitle({ title, task }: { title: string; task: string }) {
  const c = useTheme()
  let line = ''
  if (!planComplete()) { const s = curSession(), i = s.tasks.findIndex((t) => t.key === task); if (i >= 0) line = `Today’s session · Task ${i + 1} of ${s.tasks.length}` }
  return (
    <View style={{ alignItems: 'center', maxWidth: 260 }} accessible accessibilityRole="header" accessibilityLabel={line ? `${title}. ${line}` : title}>
      <T v="headline" numberOfLines={1}>{title}</T>
      {line ? <T v="caption" color={c.brassInk} style={{ fontFamily: font.sansSemi }} numberOfLines={1}>{line}</T> : null}
    </View>
  )
}

/** Extra Stack.Screen options for a task screen: nothing when it wasn't opened from Today. */
export function taskHeader(title: string, task?: string) {
  return task ? { headerTitle: () => <TaskTitle title={title} task={task} /> } : {}
}
