// Progress: numbers that matter, the rating trend, weakest themes, account & sync, settings, backup.
import React, { useEffect, useState } from 'react'
import { Linking, Pressable, Switch, View } from 'react-native'
import { router } from 'expo-router'
import * as DocumentPicker from 'expo-document-picker'
import Svg, { Line as SvgLine, Path, Text as SvgText } from 'react-native-svg'
import { Page, T, Card, Stat, SectionTitle, Group, Row, Muted, Meter, Button, Icon } from '@/ui/kit'
import { font, space, useTheme } from '@/ui/theme'
import { useProgress, PR, save, replaceProgress } from '@/lib/store'
import { blank, migrate } from '@/lib/progress'
import { OPENINGS, BASICS, MID, END, THEMES, SETS } from '@/lib/content'
import { ratingText, ratingLabel, repertoireMastered } from '@/lib/training'
import { useAccount, accountLabel, syncNow, flushCloud, signOutFlow, deleteAccountFlow, removeIdentityFlow, downloadAccountData, exportProgress, importProgress, authConfig, AuthConfig, signInMethodsText, PRIVACY_URL } from '@/lib/account'
import { useDevicePrefs, setDevicePref } from '@/lib/device'
import { sound } from '@/lib/sound'
import { ask, toast } from '@/lib/dialogs'
import { registerMine } from '@/lib/games'
import { SkillCards, CheckpointList } from '@/ui/Progression'

function relTime(t: number) {
  if (!t) return 'not yet'; const s = (Date.now() - t) / 1000
  if (s < 60) return 'just now'; if (s < 3600) return Math.round(s / 60) + ' min ago'; if (s < 86400) return Math.round(s / 3600) + ' h ago'
  return new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

export default function ProgressScreen() {
  const c = useTheme(); const S = useProgress(); const acct = useAccount(); const dev = useDevicePrefs()
  const [showAll, setShowAll] = useState(false)
  registerMine()
  const puz = Object.values(S.puz); const tried = puz.length; const clean = puz.filter((x) => (x.first != null ? x.first : x.ok)).length
  const lessons = Object.values(S.lessons).filter((x) => x.complete).length

  const themes = Object.keys(THEMES).filter((k) => SETS[k]).map((k) => {
    const L = SETS[k]; const a = L.filter((p) => S.puz[p[0]]); const ok = a.filter((p) => S.puz[p[0]].ok).length
    return { k, n: a.length, total: L.length, rate: a.length ? ok / a.length : 0 }
  })
  const weakest = themes.filter((t) => t.n >= 5).sort((a, b) => a.rate - b.rate).slice(0, 5)

  const toggleSynced = (key: 'auto' | 'calc') => (v: boolean) => { S.set[key] = v; S.setAt = Date.now(); save() }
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
      <SectionTitle>Checkpoints</SectionTitle>
      <CheckpointList />

      {S.rhist.length > 1 ? (<>
        <SectionTitle>Puzzle rating</SectionTitle>
        <Card><RatingChart pts={S.rhist} /></Card>
      </>) : null}

      <SectionTitle action={<Pressable onPress={() => setShowAll(!showAll)} hitSlop={8}><T v="subhead" color={c.brassInk} style={{ fontFamily: font.sansSemi }}>{showAll ? 'Show less' : 'All themes'}</T></Pressable>}>
        {showAll ? 'By theme' : 'Train your weakest'}
      </SectionTitle>
      {!showAll && !weakest.length ? <Muted>Solve at least 5 puzzles in a theme and your weakest ones show up here.</Muted> : null}
      <View style={{ gap: space.sm }}>
        {(showAll ? themes : weakest).map((t) => (
          <Card key={t.k} style={{ padding: space.md }} onPress={() => router.push({ pathname: '/puzzles', params: { kind: 'set', set: t.k } })} accessibilityLabel={`${THEMES[t.k][0]}: ${t.n ? Math.round(t.rate * 100) + '% solved' : 'not tried'}. Train.`}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <T v="callout" style={{ fontFamily: font.sansBold, flex: 1 }}>{THEMES[t.k][0]}</T>
              <T v="subhead" color={t.n ? (t.rate < 0.5 ? c.bad : t.rate < 0.75 ? c.brassInk : c.good) : c.muted} style={{ fontFamily: font.sansBold }}>{t.n ? Math.round(t.rate * 100) + '% solved' : '–'}</T>
            </View>
            <Meter f={t.n / t.total} />
          </Card>
        ))}
      </View>

      <SectionTitle>Account</SectionTitle>
      <AccountSection />

      <SectionTitle>Settings</SectionTitle>
      <Group>
        <Row title="Auto-advance" subtitle="After a clean puzzle solve, move on automatically" right={<Switch value={!!S.set.auto} onValueChange={toggleSynced('auto')} trackColor={{ true: c.brass }} />} />
        <Row title="Calculation mode" subtitle="Play the whole line, including the replies, before checking" right={<Switch value={!!S.set.calc} onValueChange={toggleSynced('calc')} trackColor={{ true: c.brass }} />} />
        <Row title="Board" subtitle="Colours, pieces, coordinates and the move list" onPress={() => router.push('/board')} />
        <Row title="Sound" subtitle="Moves, captures and right or wrong answers" right={<Switch value={S.set.sound !== false} onValueChange={(v) => { S.set.sound = v; S.setAt = Date.now(); save(); if (v) sound('move-self') }} trackColor={{ true: c.brass }} />} />
        <Row title="Haptics" subtitle="On this device" right={<Switch value={dev.haptics} onValueChange={(v) => setDevicePref('haptics', v)} trackColor={{ true: c.brass }} />} />
      </Group>

      <SectionTitle>Backup</SectionTitle>
      <Group>
        <Row icon="square.and.arrow.up" iconColor={c.ink} title="Export progress" subtitle="Save a file, or open it in the website" onPress={() => exportProgress().catch(() => toast('Couldn’t export just now.'))} />
        <Row icon="square.and.arrow.down" iconColor={c.ink} title="Load progress file" subtitle="Merges with what you have – nothing is lost" onPress={async () => {
          const r = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'public.json', '*/*'], copyToCacheDirectory: true })
          if (r.canceled || !r.assets?.length) return
          try { await importProgress(r.assets[0].uri); toast('Progress loaded and merged – nothing was lost.') } catch { await ask('Not a progress file', 'That file could not be read as ChessRoads progress.', 'OK', null) }
        }} />
      </Group>

      <SectionTitle>More</SectionTitle>
      <Group>
        <Row icon="info.circle" iconColor={c.brass} title="About ChessRoads" subtitle="Credits, licences and source code" onPress={() => router.push('/about')} />
        <Row icon="hand.raised" iconColor={c.brass} title="Privacy and terms" onPress={() => Linking.openURL(PRIVACY_URL)} />
        <Row title="Reset everything" destructive chevron={false} onPress={async () => {
          if (!(await ask('Erase all progress?', acct.auth ? 'This can’t be undone. It erases your progress on this device, in your account and on every device you sign in on. Export a progress file first if you might want it back.' : 'This can’t be undone, on this device or on devices that sync with it. Export a progress file first if you might want it back.', 'Erase everything', 'Cancel', { danger: true }))) return
          const t = Date.now(); const fresh = migrate(blank()); fresh.resetAt = t; fresh.seenVersion = PR().seenVersion; fresh.welcomed = true; replaceProgress(fresh); save(); toast('All progress erased.')
        }} />
      </Group>
    </Page>
  )
}

function AccountSection() {
  const c = useTheme(); const acct = useAccount()
  const [cfg, setCfg] = useState<AuthConfig | null>(null)
  const [syncing, setSyncing] = useState(false)
  useEffect(() => { if (!acct.auth) authConfig().then(setCfg).catch(() => {}) }, [acct.auth])
  if (!acct.auth) {
    return (
      <Card>
        <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}><Icon name="icloud" color={c.brass} /><T v="headline">Sync across your devices</T></View>
        <Muted>{signInMethodsText(cfg) + ' Pick up on the website exactly where you left off here.'}</Muted>
        <Button kind="primary" title="Sign in" onPress={() => router.push('/signin')} style={{ marginTop: 4 }} />
      </Card>
    )
  }
  const u = acct.auth.user; const ids = u.identities || []
  return (<>
    <Card>
      <T v="headline">{'Signed in as ' + accountLabel(u)}</T>
      <T v="footnote" color={acct.syncOk ? c.muted : c.bad}>{acct.syncOk ? `Last synced ${relTime(acct.syncAt)}. Progress syncs across every device you sign in on.` : 'Couldn’t reach ChessRoads. Your progress is safe on this device and will sync automatically when the connection is back.'}</T>
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: 4 }}>
        <Button small title={syncing ? 'Syncing…' : 'Sync now'} loading={syncing} onPress={async () => { setSyncing(true); await flushCloud(); await syncNow(); setSyncing(false) }} />
        <Button small title="Sign out" onPress={signOutFlow} />
      </View>
    </Card>
    <T v="overline" color={c.muted} style={{ marginTop: space.lg, marginBottom: space.sm }}>Ways to sign in</T>
    <Group>
      {ids.map((x) => (
        <Row key={x.id} icon={x.type === 'microsoft' ? 'square.grid.2x2.fill' : 'envelope.fill'} iconColor={x.type === 'microsoft' ? '#00a4ef' : c.ink} title={x.label} subtitle={x.type === 'microsoft' ? 'Microsoft' : x.type === 'google' ? 'Google' : 'Email'}
          right={ids.length > 1 ? <Pressable onPress={() => removeIdentityFlow(x)} hitSlop={8} accessibilityRole="button" accessibilityLabel={'Remove ' + x.label}><T v="subhead" color={c.bad}>Remove</T></Pressable> : undefined} />
      ))}
      <Row title="Add an email address" icon="plus" iconColor={c.brass} onPress={() => router.push({ pathname: '/signin', params: { mode: 'link' } })} />
    </Group>
    <Group style={{ marginTop: space.md }}>
      <Row title="Download my data" onPress={downloadAccountData} />
      <Row title="Delete account…" destructive chevron={false} onPress={deleteAccountFlow} />
    </Group>
  </>)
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
