// First run. Same decisions as the website's welcome card (rating → starting puzzle level and road), one calm screen.
import React, { useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { T, Button, Icon, Muted } from '@/ui/kit'
import { font, space, useTheme } from '@/ui/theme'
import { Board } from '@/ui/Board'
import { Chess } from '@/lib/chess'
import { PR, save } from '@/lib/store'
import { LEVELS, hasPlanProgress, switchCourse } from '@/lib/training'
import { COURSES } from '@/lib/content'
import { track } from '@/lib/account'

const DEMO = new Chess('r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQK2R w KQkq - 3 5')

export default function Welcome() {
  const c = useTheme(); const ins = useSafeAreaInsets()
  const [level, setLevel] = useState<number | null>(null) // index into LEVELS
  const done = () => { const S = PR(); if (level != null && !S.rcount) { const L = LEVELS[level]; S.rating = L[1]; if (!hasPlanProgress()) switchCourse(L[2]) } S.welcomed = true; save(); router.back() }
  const road = level != null ? COURSES.find((x) => x.id === LEVELS[level][2]) : null
  const steps: [string, string, string][] = [
    ['calendar', 'One session at a time', 'About 30 minutes: tactics, your repertoire, a lesson or a real game. The plan decides what’s next.'],
    ['arrow.uturn.right', 'Short on time?', 'End the session early. Up to two unfinished study tasks move to your next one.'],
    ['icloud', 'Yours, everywhere', 'Progress is saved on this device. Sign in to sync it with the website and your other devices.'],
  ]
  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingTop: ins.top + space.xl, paddingBottom: ins.bottom + space.xl, paddingHorizontal: space.xl }}>
      <T v="overline" color={c.brassInk}>chessroads</T>
      <T v="largeTitle" style={{ marginTop: 4 }}>From club player to strong club player.</T>
      <T v="serif" color={c.muted} style={{ marginTop: space.sm }}>Three guided 24-week roads: to 1600, 2000 and 2400. One focused session a day, everything in one place.</T>
      <View style={{ marginVertical: space.xl, alignSelf: 'center', width: '72%', maxWidth: 320 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Board game={DEMO} ply={0} orient={0} movable={null} arrows={[{ from: 0x63, to: 0x43 }]} toolbar={false} />
      </View>
      <View style={{ gap: space.lg }}>
        {steps.map(([icon, title, body]) => (
          <View key={title} style={{ flexDirection: 'row', gap: space.md }}>
            <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: c.brassSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon as any} size={17} color={c.brassInk} /></View>
            <View style={{ flex: 1 }}><T v="headline">{title}</T><Muted>{body}</Muted></View>
          </View>
        ))}
      </View>

      <T v="title2" style={{ marginTop: space.xxl }}>Your rating on chess.com or Lichess</T>
      <Muted style={{ marginBottom: space.md }}>Sets your starting puzzle level and your road. Both adjust: the puzzle level as you play, the road any time from Today.</Muted>
      <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
        {LEVELS.map(([label], i) => {
          const on = level === i
          return (
            <Pressable key={label} onPress={() => setLevel(i)} accessibilityRole="radio" accessibilityState={{ checked: on }}
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space.md, minHeight: 52, borderRadius: 12, backgroundColor: c.surface, borderWidth: on ? 2 : 0.5, borderColor: on ? c.brass : c.line }}>
              <T v="callout" style={{ fontFamily: on ? font.sansBold : font.sansMedium }}>{label}</T>
              {on ? <Icon name="checkmark.circle.fill" color={c.brass} size={20} /> : null}
            </Pressable>
          )
        })}
      </View>
      {road ? <Muted style={{ marginTop: space.md }}>{`You’ll start on ${road.name}: ${road.desc}`}</Muted> : null}
      <Button kind="primary" full title={road ? `Start ${road.name}` : 'Skip and start'} onPress={done} style={{ marginTop: space.xl }} />
      <Button kind="plain" title="Already use chessroads? Sign in" onPress={() => { track('signin_prompt_welcome'); done(); setTimeout(() => router.push('/signin'), 400) }} style={{ marginTop: space.sm }} />
    </ScrollView>
  )
}
