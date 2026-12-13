// First run, in three short steps (same as the website's onboarding): your rating picks a recommended road, you can
// link your Chess.com or Lichess games, then your first session is shown and you start.
import React, { useState } from 'react'
import { Pressable, ScrollView, TextInput, View } from 'react-native'
import { router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { T, Button, Icon, Muted, Segmented, Tag } from '@/ui/kit'
import { font, space, useTheme } from '@/ui/theme'
import { PR, save } from '@/lib/store'
import { LEVELS, hasPlanProgress, switchCourse, course, curSession, curPlan, taskLabel } from '@/lib/training'
import { COURSES } from '@/lib/content'
import { linkAccount, importNow } from '@/lib/games'
import { useAccount, track } from '@/lib/account'
import { toast } from '@/lib/dialogs'

export default function Welcome() {
  const c = useTheme(); const ins = useSafeAreaInsets(); const acct = useAccount()
  const [step, setStep] = useState(1)
  const [level, setLevel] = useState<number | null>(null) // index into LEVELS
  const [road, setRoad] = useState<string | null>(null)
  const [site, setSite] = useState<'chesscom' | 'lichess'>('chesscom')
  const [user, setUser] = useState('')
  const rec = level != null ? LEVELS[level][2] : null, chosen = road || rec

  const toStep2 = () => {
    const S = PR(); if (level != null) { if (!S.rcount) S.rating = LEVELS[level][1]; if (!hasPlanProgress() && chosen) switchCourse(chosen) }
    save(); setStep(2)
  }
  const link = () => {
    const u = user.trim(); if (!u) return
    linkAccount(site, u)
    importNow().then((n) => { if (n) toast(`Imported ${n} game${n > 1 ? 's' : ''}. Stockfish is checking them.`) }).catch((e) => toast('Couldn’t import yet: ' + e.message))
    setStep(3)
  }
  const start = () => { PR().welcomed = true; save(); router.back() }

  const dots = (
    <View style={{ flexDirection: 'row', gap: 6, marginBottom: space.xl }} accessible accessibilityLabel={`Step ${step} of 3`}>
      {[1, 2, 3].map((i) => <View key={i} style={{ width: 34, height: 5, borderRadius: 3, backgroundColor: i <= step ? c.brass : c.sunk }} />)}
    </View>
  )
  const radio = (on: boolean, onPress: () => void, children: React.ReactNode, label: string) => (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={label}
      style={{ padding: space.md, minHeight: 52, borderRadius: 12, backgroundColor: c.surface, borderWidth: on ? 2 : 0.5, borderColor: on ? c.brass : c.line, justifyContent: 'center' }}>
      {children}
    </Pressable>
  )

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingTop: ins.top + space.xl, paddingBottom: ins.bottom + space.xl, paddingHorizontal: space.xl }} keyboardShouldPersistTaps="handled">
      {dots}
      {step === 1 ? (<>
        <T v="largeTitle">Welcome to ChessRoads</T>
        <T v="serif" color={c.muted} style={{ marginTop: space.sm }}>One focused session a day, about 30 minutes, and the plan decides what’s next. First, where are you now?</T>
        <T v="title2" style={{ marginTop: space.xl, marginBottom: space.md }}>Your rating on Chess.com or Lichess</T>
        <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
          {LEVELS.map(([label], i) => radio(level === i, () => { setLevel(i); setRoad(null) },
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <T v="callout" style={{ fontFamily: level === i ? font.sansBold : font.sansMedium }}>{label}</T>
              {level === i ? <Icon name="checkmark.circle.fill" color={c.brass} size={20} /> : null}
            </View>, label))}
        </View>
        {level != null ? (<>
          <T v="title2" style={{ marginTop: space.xl, marginBottom: space.md }}>Your road</T>
          <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
            {COURSES.map((x) => radio(chosen === x.id, () => setRoad(x.id),
              <View style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                  <T v="callout" style={{ fontFamily: font.sansBold, flex: 1 }}>{x.name}</T>
                  {x.id === rec ? <Tag label="Recommended" tone="good" /> : null}
                </View>
                <Muted style={{ fontSize: 13 }}>{x.desc}</Muted>
              </View>, x.name + (x.id === rec ? ', recommended' : '')))}
          </View>
        </>) : null}
        <Button kind="primary" full title="Continue" disabled={level == null} onPress={toStep2} style={{ marginTop: space.xl }} />
        {level == null ? <Button kind="plain" title={`Not sure? Skip, and start on ${course().name}`} onPress={() => setStep(2)} style={{ marginTop: space.sm }} /> : null}
        {!acct.auth ? <Button kind="plain" title="Already use ChessRoads? Sign in" onPress={() => { track('signin_prompt_welcome'); start(); setTimeout(() => router.push('/signin'), 400) }} style={{ marginTop: space.sm }} /> : null}
      </>) : step === 2 ? (<>
        <T v="largeTitle">Link your games</T>
        <T v="serif" color={c.muted} style={{ marginTop: space.sm }}>Optional, and you can do it later. ChessRoads checks the games you play: your costliest mistakes come back as puzzles, and your openings are compared with your repertoire. No password, just your public username.</T>
        <View style={{ marginTop: space.xl, gap: space.md }}>
          <Segmented value={site} onChange={setSite} options={[['chesscom', 'Chess.com'], ['lichess', 'Lichess']]} />
          <TextInput value={user} onChangeText={setUser} placeholder="Your username" placeholderTextColor={c.muted} autoCapitalize="none" autoCorrect={false} returnKeyType="go" onSubmitEditing={link}
            accessibilityLabel="Your username" style={{ minHeight: 50, borderRadius: 12, borderWidth: 0.5, borderColor: c.line, backgroundColor: c.surface, paddingHorizontal: space.md, fontFamily: font.sans, fontSize: 17, color: c.ink }} />
        </View>
        <Button kind="primary" full title="Link and continue" disabled={!user.trim()} onPress={link} style={{ marginTop: space.xl }} />
        <Button kind="plain" title="Skip for now" onPress={() => setStep(3)} style={{ marginTop: space.sm }} />
      </>) : (<FirstSession onStart={start} />)}
    </ScrollView>
  )
}

function FirstSession({ onStart }: { onStart: () => void }) {
  const c = useTheme(); const acct = useAccount()
  const C = course(), s = curSession(), wk = curPlan()[s.wi]
  return (<>
    <T v="largeTitle">{`You’re on ${C.name}`}</T>
    <T v="serif" color={c.muted} style={{ marginTop: space.sm }}>{`Week ${s.wi + 1}: ${wk.title}. Here is your first session:`}</T>
    <View style={{ gap: space.sm, marginTop: space.lg }}>
      {s.tasks.map((t) => (
        <View key={t.key} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, backgroundColor: c.surface, borderRadius: 14, borderWidth: 0.5, borderColor: c.line }}>
          <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: c.line }} />
          <T v="callout" style={{ flex: 1 }}>{taskLabel(t)[0]}</T>
        </View>
      ))}
    </View>
    <View style={{ gap: 6, marginTop: space.lg }}>
      <Muted>• Do one session whenever you sit down. The plan moves on when you finish it.</Muted>
      <Muted>• Short on time? End the session early: unfinished study moves to next time.</Muted>
      <Muted>{acct.auth ? '• Your progress syncs between your devices.' : '• Progress is saved on this device. Sign in any time to sync it.'}</Muted>
    </View>
    <Button kind="primary" full title="Start session 1" onPress={onStart} style={{ marginTop: space.xl }} />
  </>)
}
