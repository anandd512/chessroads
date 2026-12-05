// Encyclopedia line rows: name, ECO code, moves, mastery, and learn/drill from either side.
import React, { useState } from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { T, Tag, Pips, Button, Card } from './kit'
import { font, space, useTheme } from './theme'
import { eco, ecoId, ecoSideOK, Side } from '../lib/content'
import { moveText } from '../lib/chess'
import { PR } from '../lib/store'
import { lineMastery } from '../lib/training'

export function ecoMastery(i: number, side?: Side) {
  const r = eco().rows[i]
  return side ? lineMastery(ecoId(r, side)) : Math.max(lineMastery(ecoId(r, 'w')), lineMastery(ecoId(r, 'b')))
}
const learned = (i: number, side: Side) => !!PR().lines[ecoId(eco().rows[i], side)]?.learned

export function VarRow({ i }: { i: number }) {
  const c = useTheme(); const r = eco().rows[i]
  const [base, vr] = r[1].includes(':') ? [r[1].split(':')[0], r[1].slice(r[1].indexOf(':') + 1).trim()] : [r[1], '']
  const open = (sd: Side) => router.push({ pathname: '/line', params: { eco: String(i), side: sd, mode: learned(i, sd) ? 'drill' : 'learn' } })
  const btn = (sd: Side) => { const m = ecoMastery(i, sd); return <Button small key={sd} title={(sd === 'w' ? 'As White' : 'As Black') + (m ? ` ${m}/3` : '')} onPress={() => open(sd)} accessibilityLabel={`${learned(i, sd) ? 'Drill' : 'Learn'} as ${sd === 'w' ? 'White' : 'Black'}: ${r[1]}`} /> }
  return (
    <Card style={{ padding: space.md, gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Tag label={r[0]} />
        <T v="callout" style={{ fontFamily: font.sansBold, flex: 1 }} numberOfLines={2}>{vr || base}</T>
        <Pips n={ecoMastery(i)} />
      </View>
      {vr ? <T v="footnote" color={c.muted}>{base}</T> : null}
      <T v="footnote" color={c.muted} style={{ fontVariant: ['tabular-nums'] }}>{moveText(r[2].split(' '), 0)}</T>
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: 2 }}>{btn('w')}{ecoSideOK(i, 'b') ? btn('b') : null}</View>
    </Card>
  )
}

/** Shows rows 30 at a time. */
export function VarList({ idxs }: { idxs: number[] }) {
  const [shown, setShown] = useState(30)
  return (
    <View style={{ gap: space.sm }}>
      {idxs.slice(0, shown).map((i) => <VarRow key={i} i={i} />)}
      {shown < idxs.length ? <Button title={`Show more (${idxs.length - shown} left)`} onPress={() => setShown(shown + 30)} /> : null}
    </View>
  )
}
