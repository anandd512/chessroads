// About, credits and licences. Stockfish is GPLv3: the app says so and links to the source, as the licence requires.
import React from 'react'
import { Linking, ScrollView } from 'react-native'
import Constants from 'expo-constants'
import { T, Group, Row, Muted, SectionTitle } from '@/ui/kit'
import { space, useTheme } from '@/ui/theme'
import { PRIVACY_URL } from '@/lib/account'

const open = (u: string) => () => Linking.openURL(u)

export default function About() {
  const c = useTheme()
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: space.lg, paddingBottom: 60 }} contentInsetAdjustmentBehavior="automatic">
      <T v="title">ChessRoads</T>
      <Muted>{`Version ${Constants.expoConfig?.version ?? '1.0.0'}. A guided road from club player to strong club player. Free, no ads.`}</Muted>
      <SectionTitle>Credits</SectionTitle>
      <Group>
        <Row title="Puzzles" subtitle="Lichess open database (CC0)" onPress={open('https://database.lichess.org/')} />
        <Row title="Engine" subtitle="Stockfish 19 via stockfish.js · GNU GPL v3" onPress={open('https://github.com/nmrugg/stockfish.js')} />
        <Row title="Stockfish source code" subtitle="github.com/official-stockfish/Stockfish" onPress={open('https://github.com/official-stockfish/Stockfish')} />
        <Row title="Chess pieces" subtitle="Cburnett set, Wikimedia Commons · BSD licence" onPress={open('https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces')} />
        <Row title="Sounds" subtitle="Kenney, Impact and Interface Sounds · CC0" onPress={open('https://kenney.nl/assets/interface-sounds')} />
        <Row title="Opening names" subtitle="Standard ECO classification" />
        <Row title="Fonts" subtitle="Bricolage Grotesque, Literata, Noto Sans Symbols 2 (SIL Open Font License)" />
      </Group>
      <SectionTitle>Your data</SectionTitle>
      <Group>
        <Row title="Privacy and terms" onPress={open(PRIVACY_URL)} />
        <Row title="Use ChessRoads on the web" subtitle="anandd512.github.io/chessroads" onPress={open('https://anandd512.github.io/chessroads/')} />
      </Group>
      <Muted style={{ marginTop: space.lg, fontSize: 13 }}>Without an account, progress stays on this device. Signed in, it is kept in your account and syncs with the website and your other devices. Only your email address and progress are stored.</Muted>
    </ScrollView>
  )
}
