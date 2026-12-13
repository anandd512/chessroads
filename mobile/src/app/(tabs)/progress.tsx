// Progress: how training is going. The numbers that matter, the rating trend, skills, your games, checkpoints and
// your weakest themes. Account, settings and backup are on the You tab.
import React, { useState } from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import Svg, { Line as SvgLine, Path, Text as SvgText } from 'react-native-svg'
import { Page, T, Card, Stat, SectionTitle, Muted, Meter } from '@/ui/kit'
import { font, space, useTheme } from '@/ui/theme'
import { useProgress } from '@/lib/store'
import { OPENINGS, BASICS, MID, END, THEMES, SETS } from '@/lib/content'
import { ratingText, ratingLabel, repertoireMastered } from '@/lib/training'
import { useAccount } from '@/lib/account'
import { registerMine } from '@/lib/games'
import { SkillCards, CheckpointList, GamesCard } from '@/ui/Progression'

function relTime(t: number) {
  if (!t) return 'not yet'; const s = (Date.now() - t) / 1000
  if (s < 60) return 'just now'; if (s < 3600) return Math.round(s / 60) + ' min ago'; if (s < 86400) return Math.round(s / 3600) + ' h ago'
  return new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

export default function ProgressScreen() {
  const c = useTheme(); const S = useProgress(); const acct = useAccount()
    registerMine()
  const puz = Object.values(S.puz); const tried = puz.length; const clean = puz.filter((x) => (x.first != null ? x.first : x.ok)).length
  const lessons = Object.values(S.lessons).filter((x) => x.complete).length

  const themes = Object.keys(THEMES).filter((k) => SETS[k]).map((k) => {
    const L = SETS[k]; const a = L.filter((p) => S.puz[p[0]]); const ok = a.filter((p) => S.puz[p[0]].ok).length
    return { k, n: a.length, total: L.length, rate: a.length ? ok / a.length : 0 }
  })
  const weakest = themes.filter((t) => t.n >= 5).sort((a, b) => a.rate - b.rate).slice(0, 5)

  const statusLine = acct.auth ? (acct.syncOk ? `Synced to your account ${relTime(acct.syncAt)}` : 'Saved on this device. Sync paused') : 'Progress saved on this device'

  return (
    <Page title="Progress">
      <Muted style={{ marginTop: -space.sm, marginBottom: space.md }}>{statusLine}</Muted>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Stat value={ratingText()} label={ratingLabel()} />
        <Stat value={tried} label="Puzzles attempted" />
        <Stat value={tried ? Math.round((clean / tried) * 100) + '%' : '–'} label="Solved first try" />
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
        <Stat value={`${repertoireMastered()}/${OPENINGS.length}`} label="Lines mastered" />
        <Stat value={`${lessons}/${BASICS.length + MID.length + END.length}`} label="Lessons done" />
        <Stat value={S.plan.log.length} label="Sessions finished" />
      </View>

      <SectionTitle>Skill profile</SectionTitle>
      <SkillCards />
      <SectionTitle>Your games</SectionTitle>
      <GamesCard />
      <SectionTitle>Checkpoints</SectionTitle>
      <CheckpointList />

      {S.rhist.length > 1 ? (<>
        <SectionTitle>Puzzle rating</SectionTitle>
        <Card><RatingChart pts={S.rhist} /></Card>
      </>) : null}

      <SectionTitle>Train your weakest</SectionTitle>
      {!weakest.length ? <Muted>Solve at least 5 puzzles in a theme and your weakest ones show up here.</Muted> : null}
      <View style={{ gap: space.sm }}>
        {weakest.map((t) => (
          <Card key={t.k} style={{ padding: space.md }} onPress={() => router.push({ pathname: '/puzzles', params: { kind: 'set', set: t.k } })} accessibilityLabel={`${THEMES[t.k][0]}: ${t.n ? Math.round(t.rate * 100) + '% solved' : 'not tried'}. Train.`}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <T v="callout" style={{ fontFamily: font.sansBold, flex: 1 }}>{THEMES[t.k][0]}</T>
              <T v="subhead" color={t.n ? (t.rate < 0.5 ? c.bad : t.rate < 0.75 ? c.brassInk : c.good) : c.muted} style={{ fontFamily: font.sansBold }}>{t.n ? Math.round(t.rate * 100) + '% solved' : '–'}</T>
            </View>
            <Meter f={t.n / t.total} />
          </Card>
        ))}
      </View>

    </Page>
  )
}

function RatingChart({ pts }: { pts: [number, number][] }) {
  const c = useTheme(); const [w, setW] = useState(0)
  const H = 170, PL = 40, PB = 22, PT = 8
  const lo = Math.min(...pts.map((x) => x[1])) - 20, hi = Math.max(...pts.map((x) => x[1])) + 20, mid = Math.round((lo + hi) / 2)
  const x = (i: number) => PL + (i / (pts.length - 1)) * (w - PL - 6), y = (v: number) => PT + (1 - (v - lo) / (hi - lo)) * (H - PB - PT)
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[1]).toFixed(1)}`).join(' ')
  const fmt = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
  const a = pts[0], b = pts[pts.length - 1]
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityLabel={`Puzzle rating history: ${a[1]} on ${fmt(a[0])}, now ${b[1]} on ${fmt(b[0])}, over ${pts.length} rated puzzles.`}>
      {w ? (
        <Svg width={w} height={H}>
          {[hi, mid, lo].map((v) => (
            <React.Fragment key={v}>
              <SvgLine x1={PL} x2={w - 6} y1={y(v)} y2={y(v)} stroke={c.line} strokeWidth={1} />
              <SvgText x={PL - 6} y={y(v) + 4} fontSize={11} fill={c.muted} textAnchor="end">{String(Math.round(v))}</SvgText>
            </React.Fragment>
          ))}
          <Path d={d} fill="none" stroke={c.brass} strokeWidth={2.5} strokeLinejoin="round" />
          <SvgText x={PL} y={H - 5} fontSize={11} fill={c.muted}>{fmt(a[0])}</SvgText>
          <SvgText x={w - 6} y={H - 5} fontSize={11} fill={c.muted} textAnchor="end">{fmt(b[0])}</SvgText>
        </Svg>
      ) : <View style={{ height: H }} />}
    </View>
  )
}
