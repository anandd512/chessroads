// Train: Tactics, Openings and Lessons in one tab (same three as the website's Train page). Opens on the last one used,
// or on the one a link asks for (?tab=openings).
import React, { useState } from 'react'
import { View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { Page, Segmented } from '@/ui/kit'
import { space } from '@/ui/theme'
import { TacticsBody } from '@/ui/train/Tactics'
import { OpeningsBody } from '@/ui/train/Openings'
import { LessonsBody } from '@/ui/train/Lessons'

type Tab = 'tactics' | 'openings' | 'lessons'
let lastTab: Tab = 'tactics'

export default function Train() {
  const q = useLocalSearchParams<{ tab?: Tab }>()
  const [tab, setTab] = useState<Tab>(q.tab || lastTab)
  // A link that asks for a tab (?tab=openings) wins once; after that the user's own choice stands.
  const [linked, setLinked] = useState(q.tab)
  if (q.tab && q.tab !== linked) { setLinked(q.tab); setTab(q.tab) }
  const pick = (t: Tab) => { lastTab = t; setTab(t) }
  return (
    <Page title="Train" header={<View style={{ marginBottom: space.lg }}><Segmented value={tab} onChange={pick} options={[['tactics', 'Tactics'], ['openings', 'Openings'], ['lessons', 'Lessons']]} /></View>}>
      {tab === 'tactics' ? <TacticsBody /> : tab === 'openings' ? <OpeningsBody /> : <LessonsBody />}
    </Page>
  )
}
