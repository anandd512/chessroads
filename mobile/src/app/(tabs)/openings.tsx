// Openings: your repertoire first (it's what the plan trains), the encyclopedia and practice one tap away.
import React, { useMemo, useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { router } from 'expo-router'
import { Page, T, Card, Tag, Pips, Button, Segmented, SectionTitle, Muted, Meter, Icon } from '@/ui/kit'
import { font, space, useTheme } from '@/ui/theme'
import { VarList, ecoMastery } from '@/ui/VarList'
import { useProgress } from '@/lib/store'
import { OPENINGS, OPENING_SETS, SETS, Line, eco, ECO_GROUPS, ecoGroup, fold, SYN, FEAT_IDEAS } from '@/lib/content'
import { moveText } from '@/lib/chess'
import { dueLines, lineMastery, dueEco } from '@/lib/training'

type Tab = 'rep' | 'all' | 'practice'

export default function Openings() {
  const [tab, setTab] = useState<Tab>('rep')
  useProgress()
  return (
    <Page title="Openings" header={<View style={{ marginBottom: space.lg }}><Segmented value={tab} onChange={setTab} options={[['rep', 'My repertoire'], ['all', 'All openings'], ['practice', 'Practice']]} /></View>}>
      {tab === 'rep' ? <Repertoire /> : tab === 'all' ? <Explorer /> : <Practice />}
    </Page>
  )
}

function Repertoire() {
  const c = useTheme()
  const groups = useMemo(() => { const g: Record<string, Line[]> = {}; OPENINGS.forEach((l) => (g[l.group] = g[l.group] || []).push(l)); return g }, [])
  const due = dueLines().length
  const S = useProgress()
  return (<>
    <Muted>A compact set of lines built on plans, not memorisation. Learn a line once, then drill it until three clean runs; lines come back for review on a spaced schedule.</Muted>
    <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.md, flexWrap: 'wrap' }}>
      <Button kind={due ? 'primary' : 'secondary'} small icon="arrow.counterclockwise" title={`Review due (${due})`} onPress={() => router.push({ pathname: '/queue', params: { kind: 'due' } })} />
      <Button small title="Opening traps" onPress={() => router.push('/traps')} />
      <Button small title="Name that opening" onPress={() => router.push('/quiz')} />
    </View>
    {Object.entries(groups).map(([gname, lines]) => (
      <View key={gname}>
        <SectionTitle>{gname}</SectionTitle>
        <View style={{ gap: space.sm }}>
          {lines.map((l) => {
            const r = S.lines[l.id]; const isDue = r && r.learned && r.due <= Date.now()
            return (
              <Card key={l.id} style={{ padding: space.md }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                  <T v="callout" style={{ fontFamily: font.sansBold, flex: 1 }}>{l.title}</T>
                  {isDue ? <Tag label="Due" tone="brass" /> : null}
                  <Pips n={lineMastery(l.id)} />
                </View>
                <T v="footnote" color={c.muted} numberOfLines={2} style={{ fontVariant: ['tabular-nums'] }}>{moveText(l.moves.slice(0, 10).map((x) => x[0]), 0) + (l.moves.length > 10 ? ' …' : '')}</T>
                <View style={{ flexDirection: 'row', gap: space.sm, marginTop: 2 }}>
                  <Button small kind={r?.learned ? 'secondary' : 'primary'} title="Learn" onPress={() => router.push({ pathname: '/line', params: { id: l.id, mode: 'learn' } })} />
                  <Button small kind={r?.learned ? 'primary' : 'secondary'} title="Drill" onPress={() => router.push({ pathname: '/line', params: { id: l.id, mode: 'drill' } })} />
                </View>
              </Card>
            )
          })}
        </View>
      </View>
    ))}
    <SectionTitle>Opening puzzle sets</SectionTitle>
    <Muted style={{ marginBottom: space.sm }}>Real positions from games in these openings – the tactics that typically appear.</Muted>
    <View style={{ gap: space.sm }}>
      {Object.entries(OPENING_SETS).map(([k, n]) => <SetCard key={k} k={k} name={n} />)}
    </View>
  </>)
}

function SetCard({ k, name }: { k: string; name: string }) {
  const c = useTheme(); const S = useProgress(); const list = SETS[k] || []; const n = list.filter((p) => S.puz[p[0]]).length
  return (
    <Card style={{ padding: space.md }} onPress={() => router.push({ pathname: '/puzzles', params: { kind: 'set', set: k, title: name } })} accessibilityLabel={`${name} puzzles, ${n} of ${list.length} tried`}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="callout" style={{ fontFamily: font.sansBold }}>{name}</T><Tag label={`${n}/${list.length}`} /></View>
      <Meter f={n / Math.max(1, list.length)} color={c.brass} />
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
  const c = useTheme(); const E = eco()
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
