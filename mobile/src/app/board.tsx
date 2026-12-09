// Board settings: colours, piece set, coordinates, animation and the move list, with a live board to try them on
// (you can move both sides). Saved in the synced settings, so the website shows the same choices.
import React, { useRef, useState } from 'react'
import { Pressable, ScrollView, Switch, View } from 'react-native'
import { T, Group, Row, Muted, SectionTitle, Segmented } from '@/ui/kit'
import { font, radius, space, useTheme } from '@/ui/theme'
import { Board, Piece } from '@/ui/Board'
import { PIECE_SETS } from '@/ui/pieces'
import { BOARD_THEMES, Anim, Coords, setBprefs, useBoardPrefs } from '@/ui/boardPrefs'
import { Chess, Move } from '@/lib/chess'

const PREVIEW = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3'

export default function BoardSettings() {
  const c = useTheme(); const bp = useBoardPrefs()
  const g = useRef(new Chess(PREVIEW)).current; const [ply, setPly] = useState(0)
  const onMove = (m: Move) => { g.make(m); setPly((n) => n + 1) }
  const reset = () => { g.load(PREVIEW); setPly((n) => n + 1) }
  const swatch = (on: boolean) => ({ borderRadius: radius.md, borderWidth: on ? 2 : 1, borderColor: on ? c.brass : c.line, backgroundColor: c.surface, padding: 8, alignItems: 'center' as const, gap: 6, minWidth: 78 })
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: space.lg, paddingBottom: 60 }} contentInsetAdjustmentBehavior="automatic">
      <Board game={g} ply={ply} orient={0} movable="any" onMove={onMove} />
      <Pressable onPress={reset} accessibilityRole="button" style={{ alignSelf: 'flex-start', paddingVertical: 8 }}><T v="subhead" color={c.brassInk}>Reset the position</T></Pressable>

      <SectionTitle>Board colours</SectionTitle>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }} accessibilityRole="radiogroup">
        {Object.entries(BOARD_THEMES).map(([k, [name, l, d]]) => (
          <Pressable key={k} onPress={() => setBprefs({ theme: k })} accessibilityRole="radio" accessibilityState={{ checked: bp.theme === k }} accessibilityLabel={name} style={swatch(bp.theme === k)}>
            <View style={{ width: 46, height: 46, borderRadius: 6, overflow: 'hidden', flexDirection: 'row', flexWrap: 'wrap' }}>
              {[l, d, d, l].map((col, i) => <View key={i} style={{ width: 23, height: 23, backgroundColor: col }} />)}
            </View>
            <T v="caption" color={bp.theme === k ? c.ink : c.muted} style={{ fontFamily: font.sansSemi }}>{name}</T>
          </Pressable>
        ))}
      </ScrollView>

      <SectionTitle>Pieces</SectionTitle>
      <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }} accessibilityRole="radiogroup">
        {Object.entries(PIECE_SETS).map(([k, s]) => (
          <Pressable key={k} onPress={() => setBprefs({ pieces: k })} accessibilityRole="radio" accessibilityState={{ checked: bp.pieces === k }} accessibilityLabel={s.name} style={swatch(bp.pieces === k)}>
            <View style={{ flexDirection: 'row' }}><Piece code="wN" size={34} set={k} /><Piece code="bQ" size={34} set={k} /></View>
            <T v="caption" color={bp.pieces === k ? c.ink : c.muted} style={{ fontFamily: font.sansSemi }}>{s.name}</T>
          </Pressable>
        ))}
      </View>

      <SectionTitle>Display</SectionTitle>
      <T v="subhead" color={c.muted} style={{ marginBottom: 6 }}>Coordinates</T>
      <Segmented<Coords> value={bp.coords} options={[['inside', 'Inside'], ['outside', 'Outside'], ['off', 'Off']]} onChange={(v) => setBprefs({ coords: v })} />
      <T v="subhead" color={c.muted} style={{ marginTop: space.md, marginBottom: 6 }}>Piece animation</T>
      <Segmented<Anim> value={bp.anim} options={[['normal', 'Normal'], ['fast', 'Fast'], ['off', 'Off']]} onChange={(v) => setBprefs({ anim: v })} />
      <Group style={{ marginTop: space.lg }}>
        <Row title="Show legal moves" subtitle="Dots on the squares the selected piece can go to" right={<Switch value={bp.legal} onValueChange={(v) => setBprefs({ legal: v })} trackColor={{ true: c.brass }} />} />
        <Row title="Move list under the board" subtitle="Tap a move to look back at that position" right={<Switch value={bp.moves} onValueChange={(v) => setBprefs({ moves: v })} trackColor={{ true: c.brass }} />} />
        <Row title="Figurine notation" subtitle="Piece icons instead of letters in the move list" right={<Switch value={bp.fig} onValueChange={(v) => setBprefs({ fig: v })} trackColor={{ true: c.brass }} />} />
      </Group>
      <Muted style={{ marginTop: space.lg, fontSize: 13 }}>{`Pieces: Celtic and Spatial by Maurizio Monge (MIT licence); Chessnut by Alexis Luengas (Apache 2.0 licence). These settings sync with the website.`}</Muted>
    </ScrollView>
  )
}
