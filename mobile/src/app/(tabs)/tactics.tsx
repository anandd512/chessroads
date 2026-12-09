// Tactics library: rated puzzles and mistake review up top, then 54 themes in collapsible groups (web review 5.2).
import React, { useState } from 'react'
import { Pressable, View } from 'react-native'
import { router } from 'expo-router'
import { Page, T, Card, Tag, Meter, Icon, Muted } from '@/ui/kit'
import { font, space, useTheme } from '@/ui/theme'
import { useProgress } from '@/lib/store'
import { THEMES, THEME_GROUPS, SETS, PUZZLE_TOTAL } from '@/lib/content'
import { dueReviews, ratingText } from '@/lib/training'
import { registerMine, minePuzzleCount, mineDueCount, SITE } from '@/lib/games'

export default function Tactics() {
  const c = useTheme(); const S = useProgress()
  const [open, setOpen] = useState<Record<string, boolean>>({ 'Core motifs': true })
  registerMine()
  const due = dueReviews().length, mine = minePuzzleCount()
  return (
    <Page title="Tactics">
      <Muted style={{ marginTop: -space.sm, marginBottom: space.lg }}>{`About ${Math.floor(PUZZLE_TOTAL / 50) * 50} real puzzles from the Lichess open database, easy to hard within each set. Wrong moves are explained: the coach shows the reply that refutes them.`}</Muted>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Card style={{ flex: 1 }} onPress={() => router.push({ pathname: '/puzzles', params: { kind: 'rated' } })} accessibilityLabel={`Rated puzzles. Rating ${ratingText()}`}>
          <Icon name="gauge.with.dots.needle.67percent" color={c.brass} size={22} />
          <T v="headline">Rated puzzles</T>
          <T v="numeral" style={{ fontSize: 24 }}>{S.rcount ? ratingText() : 'Unrated'}</T>
          <Muted style={{ fontSize: 13 }}>{`Adaptive, from ~${Math.round(SETS.rated.length / 100) * 100} puzzles`}</Muted>
        </Card>
        <Card style={{ flex: 1 }} onPress={() => router.push({ pathname: '/puzzles', params: { kind: 'review' } })} accessibilityLabel={`Mistake review. ${due} due`}>
          <Icon name="arrow.counterclockwise.circle.fill" color={due ? c.bad : c.muted} size={22} />
          <T v="headline">Mistake review</T>
          <T v="numeral" style={{ fontSize: 24 }}>{due}</T>
          <Muted style={{ fontSize: 13 }}>Due now. Back after 12 h, then 3, 7, 21 days</Muted>
        </Card>
      </View>
      <Card style={{ marginTop: space.sm }} onPress={() => (mine ? router.push({ pathname: '/puzzles', params: { kind: 'set', set: 'mine', title: 'Your mistakes' } }) : router.push('/games'))} accessibilityLabel={mine ? `Your mistakes. ${mine} positions` : 'Train on your own games'}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T v="headline">{mine ? 'Your mistakes' : 'Train on your own games'}</T>
          <Tag label={mine ? `${mine} positions${mineDueCount() ? ` · ${mineDueCount()} due` : ''}` : S.imp?.user ? SITE[S.imp.site] : 'Chess.com · Lichess'} tone={mine ? 'brass' : 'neutral'} />
        </View>
        <Muted style={{ fontSize: 13 }}>{mine ? 'Positions from your own games where a stronger move was there.' : 'Import your games: your costliest mistakes come back as puzzles, named by their motif.'}</Muted>
        {mine ? <T v="footnote" color={c.brassInk} onPress={() => router.push('/games')}>Your games ›</T> : null}
      </Card>
      {THEME_GROUPS.map(([gname, keys]) => {
        const isOpen = !!open[gname]
        const tried = keys.reduce((a, k) => a + (SETS[k] || []).filter((p) => S.puz[p[0]]).length, 0)
        const total = keys.reduce((a, k) => a + (SETS[k] || []).length, 0)
        return (
          <View key={gname} style={{ marginTop: space.lg }}>
            <Pressable onPress={() => setOpen({ ...open, [gname]: !isOpen })} accessibilityRole="button" accessibilityState={{ expanded: isOpen }}
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: space.sm }}>
              <View><T v="title2">{gname}</T><Muted style={{ fontSize: 13 }}>{`${keys.length} themes · ${tried}/${total} tried`}</Muted></View>
              <Icon name={isOpen ? 'chevron.up' : 'chevron.down'} size={14} color={c.muted} />
            </Pressable>
            {isOpen ? (
              <View style={{ gap: space.sm, marginTop: space.xs }}>
                {keys.map((k) => {
                  const list = SETS[k] || []; const n = list.filter((p) => S.puz[p[0]]).length
                  return (
                    <Card key={k} onPress={() => router.push({ pathname: '/theme/[id]', params: { id: k } })} accessibilityLabel={`${THEMES[k][0]}. ${n} of ${list.length} tried`} style={{ padding: space.md }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm }}>
                        <T v="callout" style={{ fontFamily: font.sansBold, flex: 1 }}>{THEMES[k][0]}</T>
                        <Tag label={`${n}/${list.length}`} />
                      </View>
                      <Muted style={{ fontSize: 13 }}>{THEMES[k][1].split('. ')[0] + '.'}</Muted>
                      <Meter f={n / Math.max(1, list.length)} />
                    </Card>
                  )
                })}
              </View>
            ) : null}
          </View>
        )
      })}
    </Page>
  )
}
