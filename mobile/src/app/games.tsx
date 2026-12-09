// Your games: link a Chess.com or Lichess username (or paste PGN). Stockfish analyses every game on the device: the
// costliest mistakes become puzzles, each mistake is named by its motif, the clock shows how time is used, and every
// opening is compared with the repertoire. Same rules and data as the website (index.html, gamesScreen).
import React, { useEffect, useState } from 'react'
import { Linking, Pressable, ScrollView, TextInput, View } from 'react-native'
import { Stack, router } from 'expo-router'
import { T, Card, Button, Coach, Meter, Tag, Muted, SectionTitle, Segmented, Tone } from '@/ui/kit'
import { font, radius, space, useTheme } from '@/ui/theme'
import { useProgress } from '@/lib/store'
import { warmEngine } from '@/lib/engine'
import { OPENINGS, eco, ecoId } from '@/lib/content'
import {
  SITE, igList, diagnosis, timeSummary, repSummary, opText, leakInfo, importNow, addGames, parsePgnGames, analyseQueue, useAnalysis,
  registerMine, linkAccount, unlinkAccount, agoText, shortDate, fmtClock, minePuzzleCount, mineDueCount, GameRec,
} from '@/lib/games'

export default function GamesScreen() {
  const c = useTheme(); const S = useProgress(); const AN = useAnalysis()
  registerMine()
  const [site, setSite] = useState<'chesscom' | 'lichess'>('chesscom')
  const [user, setUser] = useState('')
  const [pgn, setPgn] = useState(''); const [side, setSide] = useState<'auto' | 'w' | 'b'>('auto'); const [showPgn, setShowPgn] = useState(false)
  const [msg, setMsg] = useState<{ tone: Tone; v: string; t: string } | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { warmEngine(); analyseQueue() }, [])

  async function run(fn: () => Promise<number> | number) {
    setBusy(true); setMsg({ tone: 'info', v: 'Importing', t: 'Fetching your games…' })
    try {
      const n = await fn()
      setMsg(n ? { tone: 'good', v: `Added ${n} game${n > 1 ? 's' : ''}`, t: 'Stockfish is analysing them now. You can keep training while it works.' } : { tone: 'info', v: 'Nothing new', t: 'No new games since your last import.' })
    } catch (e) { setMsg({ tone: 'bad', v: 'Couldn’t import', t: (e as Error).message }) } finally { setBusy(false) }
  }
  const link = () => { const u = user.trim(); if (!u) return; linkAccount(site, u); run(() => importNow()) }
  const addPgn = () => run(() => {
    const L = parsePgnGames(pgn, side, S.imp?.user)
    if (!L.length) throw new Error(side === 'auto' ? 'No games found for your username in that PGN. Choose the side you played, or check the PGN.' : 'No complete games found in that PGN.')
    const n = addGames(L); setPgn(''); return n
  })

  const I = S.imp
  const all = igList(), an = all.filter((g) => g.an), wait = all.filter((g) => !g.an && g.fm).length
  const Dg = diagnosis(), TS = an.length ? timeSummary() : null, R = repSummary()
  const known = OPENINGS.some((l) => S.lines[l.id]?.learned)
  const input = { borderWidth: 1, borderColor: c.line, borderRadius: radius.md, backgroundColor: c.surface, color: c.ink, paddingHorizontal: space.md, paddingVertical: 10, fontFamily: font.sans, fontSize: 16 }

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: space.lg, paddingBottom: 60, gap: space.sm }} contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: 'Your games' }} />
      <Muted>Bring in the games you play on Chess.com or Lichess. Stockfish checks each one on your device: your costliest mistakes come back as puzzles, every mistake is named by its motif, and every opening is compared with your repertoire.</Muted>

      {I && I.user ? (
        <Card style={{ gap: space.sm }}>
          <View><T v="headline">{`${SITE[I.site]} · ${I.user}`}</T><Muted>{I.last ? 'Last import ' + agoText(I.last) : 'Not imported yet'}</Muted></View>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button kind="primary" small title="Import new games" loading={busy} onPress={() => run(() => importNow())} style={{ flex: 1.3 }} />
            <Button small title="Change account" onPress={unlinkAccount} style={{ flex: 1 }} />
          </View>
        </Card>
      ) : (
        <Card style={{ gap: space.sm }}>
          <T v="headline">Link your games</T>
          <Segmented<'chesscom' | 'lichess'> value={site} options={[['chesscom', 'Chess.com'], ['lichess', 'Lichess']]} onChange={setSite} />
          <TextInput value={user} onChangeText={setUser} placeholder="Your username" placeholderTextColor={c.muted} autoCapitalize="none" autoCorrect={false} returnKeyType="go" onSubmitEditing={link} style={input} accessibilityLabel="Your username" />
          <Button kind="primary" title="Import games" loading={busy} disabled={!user.trim()} onPress={link} />
          <Muted style={{ fontSize: 13 }}>Uses each site’s public game data, so there’s no password to enter. Your username and short summaries of your games are saved with your progress.</Muted>
        </Card>
      )}

      <Card style={{ gap: space.sm }}>
        <Pressable onPress={() => setShowPgn(!showPgn)} accessibilityRole="button" accessibilityState={{ expanded: showPgn }} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}><T v="headline">Paste PGN instead</T><Muted style={{ fontSize: 13 }}>Any site, or a game from over the board</Muted></View>
          <T v="subhead" color={c.brassInk}>{showPgn ? 'Hide' : 'Show'}</T>
        </Pressable>
        {showPgn ? (<>
          <TextInput value={pgn} onChangeText={setPgn} multiline placeholder={'[White "You"]\n[Black "Opponent"]\n\n1. e4 e5 2. Nf3 Nc6 …'} placeholderTextColor={c.muted} autoCapitalize="none" autoCorrect={false}
            style={[input, { minHeight: 120, textAlignVertical: 'top', fontFamily: undefined, fontSize: 14 }]} accessibilityLabel="PGN" />
          <Segmented<'auto' | 'w' | 'b'> value={side} options={[['auto', 'Find me'], ['w', 'I was White'], ['b', 'I was Black']]} onChange={setSide} />
          <Button title="Add games" disabled={!pgn.trim() || busy} onPress={addPgn} />
        </>) : null}
      </Card>

      {msg ? <Coach tone={msg.tone} verdict={msg.v}>{msg.t}</Coach> : null}
      {AN.busy ? (
        <Coach tone="info" verdict={`Analysing game ${Math.min(AN.done + 1, AN.total)} of ${AN.total}`}>
          <T v="serif">Stockfish looks at every move. It takes a few seconds per game.</T>
          <Meter f={AN.total ? AN.done / AN.total : 0} />
        </Coach>
      ) : wait ? (
        <Coach tone="info" verdict={`${wait} game${wait > 1 ? 's' : ''} waiting`}>
          {AN.failed ? <T v="serif">The engine couldn’t load. Try again.</T> : null}
          <Button small title="Analyse now" onPress={() => analyseQueue()} style={{ alignSelf: 'flex-start', marginTop: 6 }} />
        </Coach>
      ) : null}

      {!all.length ? <Muted style={{ marginTop: space.md }}>No games yet. Import your recent games above, or paste a PGN.</Muted> : null}

      {an.length ? (<>
        <SectionTitle>What your games say</SectionTitle>
        <Card style={{ gap: space.md }}>
          <T v="body"><T v="body" style={{ fontFamily: font.sansBold }}>{(Dg.bpg || 0).toFixed(1)}</T>{` blunders per game in your last ${Dg.n} game${Dg.n > 1 ? 's' : ''}${Dg.bpgPrev != null ? ` (the 10 before: ${Dg.bpgPrev.toFixed(1)})` : ''}.`}</T>
          {Dg.cats.length ? (() => {
            const [k, n] = Dg.cats[0], L = leakInfo(k)
            return (
              <View style={{ gap: space.sm }}>
                <Coach tone="info" verdict={'Biggest leak: ' + L.name.toLowerCase()}>
                  <T v="serif">{`${n} of your ${Dg.mist} mistakes. ${L.desc}`}</T>
                  {L.act ? <Button small kind="primary" title={L.act[0]} onPress={L.act[1]} style={{ alignSelf: 'flex-start', marginTop: 8 }} /> : null}
                </Coach>
                {Dg.cats.slice(0, 6).map(([k2, n2]) => {
                  const L2 = leakInfo(k2)
                  return (
                    <Pressable key={k2} onPress={L2.act ? L2.act[1] : undefined} disabled={!L2.act} accessibilityRole={L2.act ? 'button' : undefined} accessibilityLabel={`${L2.name}: ${n2}${L2.act ? '. ' + L2.act[0] : ''}`} style={{ gap: 4 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="subhead" style={L2.act ? { textDecorationLine: 'underline' } : undefined}>{L2.name}</T><T v="subhead" style={{ fontFamily: font.sansBold }}>{n2}</T></View>
                      <Meter f={n2 / Dg.cats[0][1]} />
                    </Pressable>
                  )
                })}
              </View>
            )
          })() : null}
          {minePuzzleCount() ? (
            <View style={{ gap: space.sm }}>
              <Muted>{`${minePuzzleCount()} position${minePuzzleCount() > 1 ? 's' : ''} from your games in your review queue${mineDueCount() ? `, ${mineDueCount()} due now` : ''}.`}</Muted>
              <Button small title="Practise your mistakes" onPress={() => router.push({ pathname: '/puzzles', params: { kind: 'set', set: 'mine', title: 'Your mistakes' } })} style={{ alignSelf: 'flex-start' }} />
            </View>
          ) : null}
        </Card>

        {TS ? (<>
          <SectionTitle>How you use your clock</SectionTitle>
          <Card style={{ gap: space.sm }}>
            <Coach tone="info" verdict={TS.tip.h}>
              <T v="serif">{TS.tip.t}</T>
              {TS.tip.act ? <Button small kind="primary" title={TS.tip.act[0]} onPress={TS.tip.act[1]} style={{ alignSelf: 'flex-start', marginTop: 8 }} /> : null}
            </Coach>
            {[
              ['Average time per move', `${Math.round(TS.avg)} s`],
              ...(TS.msp != null ? [['On the moves that went wrong', `${Math.round(TS.msp)} s`]] : []),
              ['Mistakes in time trouble', `${TS.tt} of ${TS.ms}`],
              ['Mistakes made in under 5 seconds', `${TS.fast} of ${TS.ms}`],
              ['Clock spent on the first 10 moves', `${Math.round(TS.open * 100)}%`],
              ['Games lost on time', `${TS.to} of ${TS.n}`],
            ].map(([a, b]) => (
              <View key={a} style={{ flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 0.5, borderTopColor: c.line, paddingTop: 6 }}><T v="subhead">{a}</T><T v="subhead" style={{ fontFamily: font.sansBold }}>{b}</T></View>
            ))}
            <Muted style={{ fontSize: 12 }}>{`From the clock data in your last ${TS.n} game${TS.n > 1 ? 's' : ''} with a clock.`}</Muted>
          </Card>
        </>) : null}
      </>) : null}

      {all.length ? (<>
        <SectionTitle>Your openings</SectionTitle>
        <Card style={{ gap: space.sm }}>
          <T v="body">{R.depth != null ? `In your last games you stay in your repertoire until about move ${Math.round(R.depth)}${R.prev != null ? ` (before that: move ${Math.round(R.prev)})` : ''}.` : 'None of your recent games followed your repertoire lines yet.'}</T>
          {!known ? <Muted>Learn a few lines in Openings and every game you import is checked against them.</Muted> : null}
          {R.mine.map((g) => (
            <View key={g.id} style={{ gap: 6, borderTopWidth: 0.5, borderTopColor: c.line, paddingTop: space.sm }}>
              <T v="subhead">{opText(g)}</T><Muted style={{ fontSize: 13 }}>{`vs ${g.opp}, ${shortDate(g.t)}`}</Muted>
              <Button small title="Drill this line" onPress={() => router.push({ pathname: '/line', params: { id: g.op.line!, mode: 'drill' } })} style={{ alignSelf: 'flex-start' }} />
            </View>
          ))}
          {R.gaps.map((x) => {
            const r = eco().rows[x.eco], sd = x.c ? 'b' : 'w', learned = !!S.lines[ecoId(r, sd)]?.learned
            return (
              <View key={x.eco + '|' + x.c} style={{ gap: 6, borderTopWidth: 0.5, borderTopColor: c.line, paddingTop: space.sm }}>
                <T v="subhead">{`Opponents played ${r[1]} (${r[0]}) against you ${x.n > 1 ? x.n + ' times' : 'once'}. It’s not in your repertoire.`}</T>
                <Button small title={'Learn it as ' + (x.c ? 'Black' : 'White')} onPress={() => router.push({ pathname: '/line', params: { eco: String(x.eco), side: sd, mode: learned ? 'drill' : 'learn' } })} style={{ alignSelf: 'flex-start' }} />
              </View>
            )
          })}
        </Card>

        <SectionTitle>Games</SectionTitle>
        <View style={{ gap: space.sm }}>{all.map((g) => <GameCard key={g.id} g={g} cur={AN.cur === g.id} />)}</View>
      </>) : null}
    </ScrollView>
  )
}

function GameCard({ g, cur }: { g: GameRec; cur: boolean }) {
  const c = useTheme()
  const res = ({ win: ['Win', 'good'], loss: ['Loss', 'bad'], draw: ['Draw', 'neutral'] } as Record<string, [string, 'good' | 'bad' | 'neutral']>)[g.res] || ['–', 'neutral']
  return (
    <Card style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Tag label={res[0]} tone={res[1]} />
        <T v="headline" style={{ flex: 1 }} numberOfLines={1}>{`vs ${g.opp}${g.or ? ` (${g.or})` : ''}`}</T>
        {g.url ? <Pressable onPress={() => Linking.openURL(g.url)} accessibilityRole="link" accessibilityLabel="Open the game" hitSlop={8}><T v="footnote" color={c.brassInk}>Open ↗</T></Pressable> : null}
      </View>
      <Muted style={{ fontSize: 13 }}>{[g.c ? 'Black' : 'White', g.tc, shortDate(g.t), SITE[g.site], g.to ? 'lost on time' : ''].filter(Boolean).join(' · ')}</Muted>
      {g.op ? <T v="subhead">{opText(g)}{g.dm ? '  ·  back in your drills' : ''}</T> : null}
      {g.an ? (g.top && g.top.length ? g.top.map((x, i) => (
        <View key={i}>
          <T v="subhead">{`Move ${x.mv}: you played ${x.s}; ${x.b} was stronger (−${(x.l / 100).toFixed(1)}).`}</T>
          <Muted style={{ fontSize: 13 }}>{leakInfo(x.key || x.cat).name + (x.t != null && x.r != null ? ` · ${x.t} s on the move, ${fmtClock(x.r)} left` : '')}</Muted>
        </View>
      )) : <Muted>No costly mistakes. Clean game.</Muted>) : <Muted>{cur ? 'Analysing…' : 'Waiting for analysis'}</Muted>}
    </Card>
  )
}
