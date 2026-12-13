// You: account and sync, settings, backup and about. Separate from Progress, which is about how training is going.
import React, { useEffect, useState } from 'react'
import { Linking, Pressable, Switch, View } from 'react-native'
import { router } from 'expo-router'
import * as DocumentPicker from 'expo-document-picker'
import { Page, T, Card, SectionTitle, Group, Row, Muted, Button, Icon } from '@/ui/kit'
import { space, useTheme } from '@/ui/theme'
import { useProgress, PR, save, replaceProgress } from '@/lib/store'
import { blank, migrate } from '@/lib/progress'
import { useAccount, accountLabel, syncNow, flushCloud, signOutFlow, deleteAccountFlow, removeIdentityFlow, downloadAccountData, exportProgress, importProgress, authConfig, AuthConfig, signInMethodsText, PRIVACY_URL } from '@/lib/account'
import { useDevicePrefs, setDevicePref } from '@/lib/device'
import { sound } from '@/lib/sound'
import { ask, toast } from '@/lib/dialogs'

function relTime(t: number) {
  if (!t) return 'not yet'; const s = (Date.now() - t) / 1000
  if (s < 60) return 'just now'; if (s < 3600) return Math.round(s / 60) + ' min ago'; if (s < 86400) return Math.round(s / 3600) + ' h ago'
  return new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

export default function You() {
  const c = useTheme(); const S = useProgress(); const acct = useAccount(); const dev = useDevicePrefs()
  const toggleSynced = (key: 'auto' | 'calc') => (v: boolean) => { S.set[key] = v; S.setAt = Date.now(); save() }
  const statusLine = acct.auth ? (acct.syncOk ? `Synced to your account ${relTime(acct.syncAt)}` : 'Saved on this device. Sync paused') : 'Progress saved on this device'
  return (
    <Page title="You">
      <Muted style={{ marginTop: -space.sm, marginBottom: space.md }}>{statusLine}</Muted>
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

