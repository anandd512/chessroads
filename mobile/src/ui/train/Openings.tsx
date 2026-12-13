// Train › Openings: your repertoire first (the lines your road has reached), the encyclopedia and practice one tap away.
import React, { useMemo, useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { router } from 'expo-router'
import { T, Card, Tag, Button, Segmented, SectionTitle, Muted, Meter, Icon } from '@/ui/kit'
import { More } from '@/ui/More'
import { SetCard } from '@/ui/train/Tactics'
import { font, space, useTheme } from '@/ui/theme'
import { VarList, ecoMastery } from '@/ui/VarList'
import { useProgress } from '@/lib/store'
import { OPENINGS, LINES, Line, eco, ECO_GROUPS, ecoGroup, fold, SYN, FEAT_IDEAS } from '@/lib/content'
import { moveText } from '@/lib/chess'
import { dueLines, lineMastery, dueEco, roadUse, course, curPlan } from '@/lib/training'

type Tab = 'rep' | 'all' | 'practice'

export function OpeningsBody() {
  const [tab, setTab] = useState<Tab>('rep')
  useProgress()
  return (<>
    <View style={{ marginBottom: space.lg }}><Segmented value={tab} onChange={setTab} options={[['rep', 'My repertoire'], ['all', 'All openings'], ['practice', 'Practice']]} /></View>
    {tab === 'rep' ? <Repertoire /> : tab === 'all' ? <Explorer /> : <Practice />}
  </>)
}

function Repertoire() {
  const U = roadUse(), C = course(), due = dueLines().length
  const pick = (ids: string[]) => ids.map((id) => LINES[id]).filter((l) => l && OPENINGS.includes(l))
  const now = pick(U.now.lines), later = pick(U.later.lines), rest = OPENINGS.filter((l) => !U.all.lines.includes(l.id))
  const firstWeek = curPlan().findIndex((w) => w.study.some(([t]) => t === 'line' || t === 'drill')) + 1
  return (<>
    <Muted>A compact repertoire built on plans, not memorisation. Learn a line once, then drill it from memory; three clean drills master it, and lines come back for review.</Muted>
    <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.md, flexWrap: 'wrap' }}>
      <Button kind={due ? 'primary' : 'secondary'} small icon="arrow.counterclockwise" disabled={!due} title={due ? `Review due lines (${due})` : 'No lines due'} onPress={() => router.push({ pathname: '/queue', params: { kind: 'due' } })} />
      <Button small title="Opening traps" onPress={() => router.push('/traps')} />
      <Button small title="Name that opening" onPress={() => router.push('/quiz')} />
    </View>
    <SectionTitle>{U.week > 1 ? 'Your road so far' : 'This week'}</SectionTitle>
    {now.length ? <Grouped lines={now} /> : <Muted>{`Your first repertoire line comes in week ${firstWeek}. To start early, open “Later on ${C.name}”.`}</Muted>}
    {later.length ? <More label={`Later on ${C.name} (${later.length})`}><Grouped lines={later} /></More> : null}
    {rest.length ? <More label={`Everything else (${rest.length})`}><Grouped lines={rest} /></More> : null}
  </>)
}

function Grouped({ lines }: { lines: Line[] }) {
  const g: Record<string, Line[]> = {}; lines.forEach((l) => (g[l.group] = g[l.group] || []).push(l))
  return (<>{Object.entries(g).map(([gname, ls]) => (
    <View key={gname} style={{ gap: space.sm, marginTop: space.sm }}>
      <T v="headline">{gname}</T>
      {ls.map((l) => <LineCard key={l.id} l={l} />)}
    </View>
  ))}</>)
}

/** One line: the first moves and one button that does the right thing (Learn if new, Drill if learned, Review if due). */
function LineCard({ l }: { l: Line }) {
  const c = useTheme(); const S = useProgress(); const r = S.lines[l.id]
  const learned = !!r?.learned, isDue = learned && r.due <= Date.now(), mt = lineMastery(l.id)
  return (
    <Card style={{ padding: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <T v="callout" style={{ fontFamily: font.sansBold, flex: 1 }}>{l.title}</T>
        {isDue ? <Tag label="Due" tone="brass" /> : null}
      </View>
      <T v="footnote" color={c.muted} numberOfLines={2} style={{ fontVariant: ['tabular-nums'] }}>{moveText(l.moves.slice(0, 10).map((x) => x[0]), 0) + (l.moves.length > 10 ? ' …' : '')}</T>
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: 2, alignItems: 'center' }}>
        <Button small kind={learned && !isDue ? 'secondary' : 'primary'} title={learned ? (isDue ? 'Review' : 'Drill') : 'Learn'} onPress={() => router.push({ pathname: '/line', params: { id: l.id, mode: learned ? 'drill' : 'learn' } })} />
        <Muted style={{ fontSize: 13 }}>{learned ? `${mt} of 3 clean drills` : 'Not learned yet'}</Muted>
      </View>
    </Card>
  )
}

function Explorer() {
  const c = useTheme(); const E = eco()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const hits = useMemo(() => {
    const raw = q.trim(); if (raw.length < 2) return null
    let s = fold(raw); for (const [re, to] of SYN) s = s.replace(re, to)
    const mv = raw.toLowerCase().replace(/\d+\.+/g, ' ').replace(/\s+/g, ' ').trim(); const code = raw.toUpperCase(); const out: number[] = []
    for (let i = 0; i < E.rows.length && out.length < 60; i++) { const r = E.rows[i]; if (E.fold[i].includes(s) || r[0] === code || r[2].toLowerCase().startsWith(mv)) out.push(i) }
    return out
  }, [q, E])
  return (<>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.surface, borderRadius: 12, paddingHorizontal: space.md, borderWidth: 0.5, borderColor: c.line }}>
      <Icon name="magnifyingglass" size={16} color={c.muted} />
      <TextInput value={q} onChangeText={setQ} placeholder={`Search ${E.rows.length.toLocaleString('en')} openings`} placeholderTextColor={c.muted} autoCorrect={false} autoCapitalize="none" clearButtonMode="while-editing" returnKeyType="search"
        accessibilityLabel="Search openings by name, ECO code or moves" style={{ flex: 1, minHeight: 46, fontFamily: font.sans, fontSize: 16, color: c.ink }} />
    </View>
    <Muted style={{ fontSize: 13, marginTop: 6 }}>Name, ECO code (B90) or moves (e4 c5 Nf3)</Muted>
    {hits ? (
      <View style={{ marginTop: space.md, gap: space.sm }}>
        <Muted>{hits.length ? `${hits.length}${hits.length === 60 ? '+' : ''} matches` : 'No matches.'}</Muted>
        <VarList idxs={hits} />
      </View>
    ) : ECO_GROUPS.map(([g, title, desc]) => {
      const fs = E.feat.map((f, k) => [f, k] as const).filter(([f]) => f[1] === g)
      const other = Object.keys(E.fams).filter((fn) => ecoGroup(E.rows[E.fams[fn][0]]) === g && !E.fams[fn].every((i) => E.featOf[i] != null)).sort()
      return (
        <View key={g}>
          <SectionTitle>{title}</SectionTitle>
          <Muted style={{ marginBottom: space.sm }}>{desc}</Muted>
          <View style={{ gap: space.sm }}>
            {fs.map(([f, k]) => {
              const n = f[3].length, ms = f[3].filter((i) => ecoMastery(i) >= 1).length
              return (
                <Card key={k} style={{ padding: space.md }} onPress={() => router.push({ pathname: '/opening/[k]', params: { k: String(k) } })} accessibilityLabel={`${f[0]}, ${n} lines`}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}><T v="callout" style={{ fontFamily: font.sansBold, flex: 1 }}>{f[0]}</T><Tag label={`${n} lines`} /></View>
                  <T v="footnote" color={c.muted} numberOfLines={2}>{FEAT_IDEAS[k]}</T>
                  <Meter f={ms / n} />
                </Card>
              )
            })}
          </View>
          {other.length ? (<>
            <Pressable onPress={() => setOpen({ ...open, [g]: !open[g] })} accessibilityRole="button" accessibilityState={{ expanded: !!open[g] }} style={{ paddingVertical: space.md, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <T v="subhead" color={c.brassInk} style={{ fontFamily: font.sansSemi }}>{`More ${g} openings (${other.length} families)`}</T>
              <Icon name={open[g] ? 'chevron.up' : 'chevron.down'} size={12} color={c.brassInk} />
            </Pressable>
            {open[g] ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {other.map((fn) => (
                  <Pressable key={fn} onPress={() => router.push({ pathname: '/family', params: { name: fn } })} accessibilityRole="button"
                    style={{ borderWidth: 0.5, borderColor: c.line, backgroundColor: c.surface, borderRadius: 18, paddingHorizontal: 12, minHeight: 36, justifyContent: 'center' }}>
                    <T v="footnote">{fn} <T v="footnote" color={c.muted}>{E.fams[fn].length}</T></T>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </>) : null}
        </View>
      )
    })}
  </>)
}

function Practice() {
  const E = eco()
  const [pool, setPool] = useState<'main' | 'all'>('main')
  const [side, setSide] = useState<'alt' | 'w' | 'b'>('alt')
  const [count, setCount] = useState<'5' | '10' | '20'>('5')
  const due = dueEco().length
  return (<>
    <Muted>Mixed practice across all openings. Lines you haven’t met start in learn mode; lines you know come back as drills, and clean drills return later on a spaced schedule.</Muted>
    <SectionTitle>Random opening drill</SectionTitle>
    <Card style={{ gap: space.md }}>
      <Segmented value={pool} onChange={setPool} options={[['main', 'Main openings'], ['all', `All ${E.rows.length.toLocaleString('en')}`]]} />
      <Segmented value={side} onChange={setSide} options={[['alt', 'Both sides'], ['w', 'As White'], ['b', 'As Black']]} />
      <Segmented value={count} onChange={setCount} options={[['5', '5 lines'], ['10', '10 lines'], ['20', '20 lines']]} />
      <Button kind="primary" title="Start" icon="play.fill" onPress={() => router.push({ pathname: '/queue', params: { kind: 'practice', side, count, ...(pool === 'all' ? { pool: 'all' } : {}), title: 'Random opening drill' } })} />
    </Card>
    <SectionTitle>Name that opening</SectionTitle>
    <Card>
      <Muted>Watch the moves, pick the name. Easy: main openings. Hard: the exact variation.</Muted>
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: 4 }}>
        <Button small kind="primary" title="Easy" onPress={() => router.push('/quiz')} />
        <Button small title="Hard" onPress={() => router.push({ pathname: '/quiz', params: { hard: '1', title: 'All main openings' } })} />
      </View>
    </Card>
    <SectionTitle>Review due openings</SectionTitle>
    <Card>
      <Muted>{`${due} encyclopedia line${due === 1 ? '' : 's'} due for review.`}</Muted>
      <Button small kind={due ? 'primary' : 'secondary'} disabled={!due} title="Review" onPress={() => router.push({ pathname: '/queue', params: { kind: 'ecoReview' } })} style={{ alignSelf: 'flex-start', marginTop: 4 }} />
    </Card>
    <SectionTitle>Opening puzzles</SectionTitle>
    <Muted style={{ marginBottom: space.sm }}>{`Real positions from games in the ${E.feat.length} main openings – the tactics that typically appear in each.`}</Muted>
    <View style={{ gap: space.sm }}>
      {E.feat.map((f, k) => <SetCard key={k} k={'feat' + k} name={f[0]} />)}
    </View>
  </>)
}
