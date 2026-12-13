// Train › Tactics: rated puzzles, mistake review and your own games up top, then the themes your road has reached.
// Later weeks and everything else are folded away (same order and grouping as the website's tacticsLib).
import React from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { T, Card, Tag, Meter, Icon, Muted, SectionTitle } from '@/ui/kit'
import { More } from '@/ui/More'
import { font, space, useTheme } from '@/ui/theme'
import { useProgress } from '@/lib/store'
import { THEMES, THEME_GROUPS, SETS, OPENING_SETS } from '@/lib/content'
import { dueReviews, ratingText, roadUse, course, firstSentence } from '@/lib/training'
import { registerMine, minePuzzleCount, mineDueCount, SITE } from '@/lib/games'

export function TacticsBody() {
  const c = useTheme(); const S = useProgress()
  registerMine()
  const due = dueReviews().length, mine = minePuzzleCount()
  const U = roadUse(), C = course()
  const groups = THEME_GROUPS.map(([g, keys]) => [g, keys.filter((k) => !U.all.sets.includes(k))] as const).filter(([, k]) => k.length)
  const nOther = groups.reduce((a, [, k]) => a + k.length, 0) + Object.keys(OPENING_SETS).length
  return (<>
    <Muted style={{ marginBottom: space.md }}>Real puzzles from games on Lichess, easy to hard within each theme. Play a wrong move and the coach shows the reply that refutes it.</Muted>
    <View style={{ flexDirection: 'row', gap: space.sm }}>
      <Card style={{ flex: 1 }} onPress={() => router.push({ pathname: '/puzzles', params: { kind: 'rated' } })} accessibilityLabel={`Rated puzzles. Rating ${ratingText()}`}>
        <Icon name="gauge.with.dots.needle.67percent" color={c.brass} size={22} />
        <T v="headline">Rated puzzles</T>
        <T v="numeral" style={{ fontSize: 24 }}>{S.rcount ? ratingText() : 'Unrated'}</T>
        <Muted style={{ fontSize: 13 }}>Picked for your level</Muted>
      </Card>
      <Card style={{ flex: 1 }} onPress={() => router.push({ pathname: '/puzzles', params: { kind: 'review' } })} accessibilityLabel={`Mistake review. ${due} due`}>
        <Icon name="arrow.counterclockwise.circle.fill" color={due ? c.bad : c.muted} size={22} />
        <T v="headline">Mistake review</T>
        <T v="numeral" style={{ fontSize: 24 }}>{due}</T>
        <Muted style={{ fontSize: 13 }}>Missed puzzles come back until solved</Muted>
      </Card>
    </View>
    <Card style={{ marginTop: space.sm }} onPress={() => (mine ? router.push({ pathname: '/puzzles', params: { kind: 'set', set: 'mine', title: 'Your mistakes' } }) : router.push('/games'))} accessibilityLabel={mine ? `Your mistakes. ${mine} positions` : 'From your games'}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T v="headline">{mine ? 'Your mistakes' : 'From your games'}</T>
        <Tag label={mine ? `${mine} positions${mineDueCount() ? ` · ${mineDueCount()} due` : ''}` : S.imp?.user ? SITE[S.imp.site] : 'Chess.com · Lichess'} tone={mine ? 'brass' : 'neutral'} />
      </View>
      <Muted style={{ fontSize: 13 }}>{mine ? 'Positions from your own games where a stronger move was there.' : 'Import your games and your costliest mistakes come back as puzzles.'}</Muted>
    </Card>

    <SectionTitle>{U.week > 1 ? 'Your road so far' : 'This week'}</SectionTitle>
    <Muted style={{ marginBottom: space.sm }}>{U.week > 1 ? `Themes from weeks 1 to ${U.week} of ${C.name}.` : `Week 1 of ${C.name}.`}</Muted>
    <View style={{ gap: space.sm }}>{U.now.sets.map((k) => <ThemeCard key={k} k={k} />)}</View>
    {U.later.sets.length ? <More label={`Later on ${C.name} (${U.later.sets.length})`}>{U.later.sets.map((k) => <ThemeCard key={k} k={k} />)}</More> : null}
    <More label={`Everything else: more themes and opening puzzles (${nOther})`}>
      {groups.map(([g, keys]) => (
        <View key={g} style={{ gap: space.sm }}>
          <T v="headline" style={{ marginTop: space.sm }}>{g}</T>
          {keys.map((k) => <ThemeCard key={k} k={k} />)}
        </View>
      ))}
      <T v="headline" style={{ marginTop: space.sm }}>Openings</T>
      <Muted>Real positions from games in these openings: the tactics that typically appear.</Muted>
      {Object.entries(OPENING_SETS).map(([k, n]) => <SetCard key={k} k={k} name={n} />)}
    </More>
  </>)
}

function ThemeCard({ k }: { k: string }) {
  const S = useProgress(); const list = SETS[k] || []; const n = list.filter((p) => S.puz[p[0]]).length
  return (
    <Card onPress={() => router.push({ pathname: '/theme/[id]', params: { id: k } })} accessibilityLabel={`${THEMES[k][0]}. ${n} of ${list.length} tried`} style={{ padding: space.md }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm }}>
        <T v="callout" style={{ fontFamily: font.sansBold, flex: 1 }}>{THEMES[k][0]}</T>
        <Tag label={`${n}/${list.length}`} />
      </View>
      <Muted style={{ fontSize: 13 }}>{firstSentence(THEMES[k][1])}</Muted>
      <Meter f={n / Math.max(1, list.length)} />
    </Card>
  )
}

export function SetCard({ k, name }: { k: string; name: string }) {
  const c = useTheme(); const S = useProgress(); const list = SETS[k] || []; const n = list.filter((p) => S.puz[p[0]]).length
  return (
    <Card style={{ padding: space.md }} onPress={() => router.push({ pathname: '/puzzles', params: { kind: 'set', set: k, title: name } })} accessibilityLabel={`${name} puzzles, ${n} of ${list.length} tried`}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="callout" style={{ fontFamily: font.sansBold }}>{name}</T><Tag label={`${n}/${list.length}`} /></View>
      <Meter f={n / Math.max(1, list.length)} color={c.brass} />
    </Card>
  )
}
