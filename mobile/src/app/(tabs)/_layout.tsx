import React from 'react'
import { Tabs } from 'expo-router'
import { SymbolView, SFSymbol } from 'expo-symbols'
import type { ColorValue } from 'react-native'
import { font, useTheme } from '@/ui/theme'
import { useProgress } from '@/lib/store'
import { dueReviews, dueLines } from '@/lib/training'

// Same four sections as the website, in the same order: Today, Train (tactics, openings, lessons), Progress, You.
export default function TabsLayout() {
  const c = useTheme()
  useProgress()
  const icon = (name: SFSymbol) => {
    const TabIcon = ({ color, focused }: { color: ColorValue; focused: boolean }) => <SymbolView name={name} size={22} tintColor={color} weight={focused ? 'semibold' : 'regular'} />
    return TabIcon
  }
  const lines = dueLines().length, reviews = dueReviews().length
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: c.ink, tabBarInactiveTintColor: c.muted,
      tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.line },
      tabBarLabelStyle: { fontFamily: font.sansSemi, fontSize: 11 },
      tabBarBadgeStyle: { backgroundColor: c.brass, color: c.onBrass, fontFamily: font.sansBold, fontSize: 11 },
    }}>
      <Tabs.Screen name="index" options={{ title: 'Today', tabBarIcon: icon('sun.horizon.fill') }} />
      <Tabs.Screen name="train" options={{ title: 'Train', tabBarIcon: icon('bolt.fill'), tabBarBadge: lines + reviews || undefined }} />
      <Tabs.Screen name="progress" options={{ title: 'Progress', tabBarIcon: icon('chart.line.uptrend.xyaxis') }} />
      <Tabs.Screen name="you" options={{ title: 'You', tabBarIcon: icon('person.crop.circle') }} />
    </Tabs>
  )
}
