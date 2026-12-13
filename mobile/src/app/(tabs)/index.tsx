// Today: the whole product in one screen. One obvious next action, the rest of the session below it.
import React from 'react'
import { Pressable, View } from 'react-native'
import { router } from 'expo-router'
import { Page, T, Card, Button, Tag, Stat, SectionTitle, Icon, Muted, Group, Row } from '@/ui/kit'
import { font, space, useTheme } from '@/ui/theme'
import { useProgress, save } from '@/lib/store'
import { useAccount, track } from '@/lib/account'
import { curSession, taskDone, taskLabel, taskKind, taskProg, endSession, bump, skipCarried, ratingText, ratingLabel, dueReviews, dueLines, planComplete, course, curPlan, switchCourse } from '@/lib/training'
import { COURSES, THEMES, WEEKS } from '@/lib/content'
import { DAY, MAX_CARRY, hasProgress, progressSummary, Task } from '@/lib/progress'
import { startTask } from '@/lib/nav'
import { ask, toast } from '@/lib/dialogs'
import { setLastSummary } from '@/lib/session'
import { cpStatus, registerMine } from '@/lib/games'
import { CpRow, StillOpen, GamesCard } from '@/ui/Progression'

export default function Today() {
  const c = useTheme()
  const S = useProgress()
  const acct = useAccount()

  const C = course(), nxt = COURSES[COURSES.indexOf(C) + 1]
  if (planComplete()) {
    return (
      <Page overline={`${C.name} · 24 weeks done`} title="Plan complete">
        <T v="serif" style={{ marginBottom: space.lg }}>{`You finished all 24 weeks of ${C.name}. Keep the habit: rated puzzles, repertoire review and one reviewed game a day.${nxt ? ` When you’re ready, ${nxt.name} is the next step.` : ''}`}</T>
        {nxt ? <Button kind="primary" title={'Start ' + nxt.name} onPress={() => { switchCourse(nxt.id); toast('You’re on ' + nxt.name + '.') }} style={{ marginBottom: space.sm }} /> : null}
        <Button kind={nxt ? undefined : 'primary'} title="Repeat the final week" onPress={() => { S.plan.idx = (WEEKS - 1) * 7; save() }} />
      </Page>
    )
  }

  registerMine()
  const s = curSession(); const wk = curPlan()[s.wi]
  const next = s.tasks.find((t) => !taskDone(t))
  const allDone = !next
  const pendingStudy = s.tasks.filter((t) => t.study && !taskDone(t)).length
  const nCarry = Math.min(pendingStudy, MAX_CARRY)

  const finish = (force: boolean) => { setLastSummary(endSession(force)); router.push('/summary') }
  const endEarly = async () => {
    const msg = pendingStudy ? `${nCarry} unfinished study task${nCarry > 1 ? 's' : ''} will move to your next session${pendingStudy > MAX_CARRY ? ` (at most ${MAX_CARRY} carry over)` : ''}. Unfinished puzzles and games are skipped.` : 'Unfinished puzzles and games are skipped.'
    if (await ask('End this session?', msg, 'End session')) finish(true)
  }

  // Invite people with real progress who aren't syncing; snoozes for two weeks (same rule as the website).
  const nudge = !acct.auth && hasProgress(S) && (Object.keys(S.puz).length >= 5 || S.plan.idx > 0) && (!S.nudgeAt || Date.now() - S.nudgeAt > 14 * DAY)

  return (
    <Page overline={`${C.name} · Week ${s.wi + 1} of ${WEEKS}`} title={wk.title}>
      <Muted style={{ marginTop: -space.sm }}>{`Session ${s.di + 1} of 7 · ${s.title}`}</Muted>
      <View style={{ flexDirection: 'row', gap: 5, marginTop: space.md, marginBottom: space.lg }} accessible accessibilityLabel={`Session ${s.di + 1} of 7 this week`}>
        {Array.from({ length: 7 }, (_, i) => <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i < s.di ? c.ink : i === s.di ? c.brass : c.sunk }} />)}
      </View>

      {nudge ? (
        <Card accent style={{ marginBottom: space.lg }}>
          <T v="headline">Use chessroads on all your devices</T>
          <Muted>{`Your progress (${progressSummary(S)}) lives only on this device. Sign in to keep it in your account and carry on from the website or another device. No password needed.`}</Muted>
          <View style={{ flexDirection: 'row', gap: space.sm, marginTop: 4 }}>
            <Button small kind="primary" title="Sign in to sync" onPress={() => { track('signin_prompt_home'); router.push('/signin') }} />
            <Button small title="Not now" onPress={() => { S.nudgeAt = Date.now(); save() }} />
          </View>
        </Card>
      ) : null}

      {next ? <UpNext t={next} /> : (
        <Card accent>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Icon name="checkmark.seal.fill" color={c.good} size={22} /><T v="title2">Session complete</T></View>
          <Muted>Everything for today is done. Finish the session to move the plan on.</Muted>
          <Button kind="brass" title="Finish session" onPress={() => finish(false)} style={{ marginTop: 6 }} />
        </Card>
      )}

      <SectionTitle>Today’s session</SectionTitle>
      <View style={{ gap: space.sm }}>
        {s.tasks.map((t) => <TaskRow key={t.key} t={t} isNext={t === next} />)}
      </View>
      {!allDone ? (
        <Button kind="plain" title={pendingStudy ? `End session (move ${nCarry} study task${nCarry > 1 ? 's' : ''} to next time)` : 'End session early'} onPress={endEarly} style={{ marginTop: space.sm }} />
      ) : null}

      <SectionTitle>This week</SectionTitle>
      <Card>
        <T v="overline" color={c.brassInk}>Checkpoint</T>
        <T v="headline">{wk.cp}</T>
        <CpRow r={cpStatus(s.wi)} />
        <T v="overline" color={c.muted} style={{ marginTop: space.sm }}>Tactics themes</T>
        <Muted>{wk.sets.length ? wk.sets.map((x) => THEMES[x][0]).join(', ') : 'Mixed rated puzzles'}</Muted>
      </Card>
      <StillOpen wi={s.wi} />
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
        <Stat value={ratingText()} label={ratingLabel()} />
        <Stat value={dueReviews().length} label="Puzzles to review" />
        <Stat value={dueLines().length} label="Lines due" />
      </View>
      <GamesCard />

      <Group style={{ marginTop: space.lg }}>
        <Row icon="map.fill" iconColor={c.brass} title={`${C.name}: the 24-week road`} subtitle="See every week, jump ahead or switch roads" onPress={() => router.push('/road')} />
      </Group>
      <Muted style={{ marginTop: space.md, fontSize: 13 }}>{`Each week has 7 sessions, done in order whenever you sit down: sessions 1, 3 and 5 are tactics + study, 2 and 4 a ${C.tc[0]} game, 6 a ${C.tc[1]} game, and 7 review + study. About 30 minutes each${C.tc[1] === '30+0' ? ', a little more on long-game days' : ''}.`}</Muted>
    </Page>
  )
}

function UpNext({ t }: { t: Task }) {
  const c = useTheme()
  const [a, b] = taskLabel(t); const [kind, sym] = taskKind(t.k); const p = taskProg(t.key)
  const started = p > 0
  return (
    <Card style={{ backgroundColor: c.ink, borderColor: c.ink, padding: space.lg + 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name={sym as any} size={13} color={c.brass} />
        <T v="overline" color={c.brass}>{`Up next · ${kind}`}</T>
      </View>
      <T v="title2" color={c.onInk}>{a}</T>
      <T v="subhead" color={c.onInk} style={{ opacity: 0.75 }}>{b + (t.n ? ` · ${Math.min(p, t.n)}/${t.n}` : '') + (t.carried ? ' · carried over' : '')}</T>
      <Button kind="brass" title={started ? 'Continue' : 'Start'} icon="play.fill" onPress={() => startTask(t)} style={{ marginTop: space.sm }} />
    </Card>
  )
}

function TaskRow({ t, isNext }: { t: Task; isNext: boolean }) {
  const c = useTheme()
  const [a, b] = taskLabel(t); const done = taskDone(t); const p = taskProg(t.key)
  return (
    <Pressable onPress={() => startTask(t)} accessibilityRole="button" accessibilityLabel={`${a}. ${done ? 'Done' : t.n ? `${Math.min(p, t.n)} of ${t.n}` : 'Not started'}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, backgroundColor: c.surface, borderRadius: 14, borderWidth: isNext ? 1.5 : 0.5, borderColor: isNext ? c.brass : c.line, opacity: pressed ? 0.8 : 1 })}>
      <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: done ? c.good : c.line, backgroundColor: done ? c.good : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
        {done ? <Icon name="checkmark" size={12} color="#fff" weight="bold" /> : null}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T v="callout" color={done ? c.muted : c.ink} style={{ fontFamily: font.sansSemi, textDecorationLine: done ? 'line-through' : 'none' }}>{a}</T>
        <T v="footnote" color={c.muted}>{b + (t.n && !done ? ` · ${Math.min(p, t.n)}/${t.n}` : '')}</T>
        {t.carried ? <Tag label="Carried over" tone="brass" /> : null}
      </View>
      {t.carried && !done ? <Button small title="Skip" onPress={() => skipCarried(t.ci!)} accessibilityLabel={'Skip carried task: ' + a} /> : null}
      {!done && t.k === 'game' ? <Button small title="Done" onPress={() => bump(t.key)} accessibilityLabel="Mark game played and reviewed" /> : null}
      {done ? <T v="footnote" color={c.brassInk} style={{ fontFamily: font.sansSemi }}>Again</T> : <Icon name="chevron.right" size={13} color={c.muted} />}
    </Pressable>
  )
}
