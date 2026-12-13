// Measured checkpoints, the skill profile and the Your games card, shared by Today and Progress (same as the website).
import React from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { T, Card, Button, Tag, Muted, Meter } from './kit'
import { font, space, useTheme } from './theme'
import { curPlan } from '@/lib/training'
import { PR } from '@/lib/store'
import { CpStatus, cpStatus, skillProfile, diagnosis, igList, leakInfo } from '@/lib/games'

export function CpRow({ r }: { r: CpStatus }) {
  return (
    <View style={{ gap: 6, marginTop: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' }}>
        <Tag label={r.st === 'pass' ? '✓ Passed' : r.st === 'need' ? 'Needs your games' : 'In progress'} tone={r.st === 'pass' ? 'good' : r.st === 'need' ? 'neutral' : 'brass'} />
      </View>
      {r.d ? <Muted style={{ fontSize: 13 }}>{r.d}</Muted> : null}
      {r.act && r.st !== 'pass' ? <Button small title={r.act[0]} onPress={r.act[1]} style={{ alignSelf: 'flex-start' }} /> : null}
    </View>
  )
}

/** Last week's checkpoint, if it isn't met yet: it stays on Today until it is. */
export function StillOpen({ wi }: { wi: number }) {
  const c = useTheme()
  if (wi <= 0 || PR().cp[wi - 1]) return null
  const r = cpStatus(wi - 1); if (r.st === 'pass') return null
  return (
    <Card style={{ marginTop: space.sm }}>
      <T v="overline" color={c.brassInk}>{`Still open from week ${wi}`}</T>
      <T v="headline">{curPlan()[wi - 1].cp}</T>
      <CpRow r={r} />
    </Card>
  )
}

export function GamesCard() {
  const all = igList(), Dg = diagnosis()
  if (!all.length) return (
    <Card style={{ marginTop: space.sm, gap: 6 }}>
      <T v="headline">Train on your own games</T>
      <Muted>Import your Chess.com or Lichess games. Your costliest mistakes come back as puzzles, and each opening is checked against your repertoire.</Muted>
      <Button small kind="primary" title="Import your games" onPress={() => router.push('/games')} style={{ alignSelf: 'flex-start' }} />
    </Card>
  )
  const leak = Dg.cats.length ? leakInfo(Dg.cats[0][0]).name.toLowerCase() : ''
  return (
    <Card style={{ marginTop: space.sm, gap: 6 }} onPress={() => router.push('/games')} accessibilityLabel="Your games">
      <T v="headline">Your games</T>
      <Muted>{Dg.n ? `Last ${Dg.n} games: ${(Dg.bpg || 0).toFixed(1)} blunders per game.${leak ? ' Biggest leak: ' + leak + '.' : ''}` : `${all.length} game${all.length > 1 ? 's' : ''} imported. Open them to finish the analysis.`}</Muted>
    </Card>
  )
}

export function SkillCards() {
  const c = useTheme()
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
      {skillProfile().map((s) => (
        <Card key={s.name} style={{ flexBasis: '47%', flexGrow: 1, gap: 4, padding: space.md }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T v="subhead" style={{ fontFamily: font.sansBold }}>{s.name}</T>
            {s.trTxt ? <T v="caption" color={s.tr > 0 ? c.good : s.tr < 0 ? c.bad : c.muted} style={{ fontFamily: font.sansBold }}>{(s.tr > 0 ? '▲ ' : s.tr < 0 ? '▼ ' : '') + s.trTxt}</T> : null}
          </View>
          <T v="numeral" style={{ fontSize: 24 }}>{s.val}</T>
          <Muted style={{ fontSize: 12 }}>{s.unit}</Muted>
          {s.meter != null ? <Meter f={s.meter} /> : null}
          <Muted style={{ fontSize: 13 }}>{s.sub}</Muted>
          <Button small title={s.act[0]} onPress={s.act[1]} style={{ alignSelf: 'flex-start', marginTop: 4 }} />
        </Card>
      ))}
    </View>
  )
}

export function CheckpointList() {
  const c = useTheme(); const P = curPlan(); const cur = Math.min(Math.floor(PR().plan.idx / 7), P.length - 1)
  const rows = Array.from({ length: cur + 1 }, (_, wi) => ({ wi, r: cpStatus(wi) }))
  const passed = rows.filter((x) => x.r.st === 'pass').length
  return (
    <View style={{ gap: space.sm }}>
      <Muted>{`${passed} of ${cur + 1} checkpoints passed so far. Each one is measured from your drills, lines, puzzles and imported games.`}</Muted>
      {rows.reverse().map(({ wi, r }) => (
        <Card key={wi} style={{ borderColor: wi === cur ? c.brass : c.line }}>
          <T v="callout" style={{ fontFamily: font.sansSemi }}>{`Week ${wi + 1}: ${P[wi].cp}`}</T>
          <CpRow r={r} />
        </Card>
      ))}
    </View>
  )
}
