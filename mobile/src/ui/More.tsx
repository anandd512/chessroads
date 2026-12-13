// A collapsible "more" section: a tappable heading with a count, closed by default. Used to tuck away the parts of a
// library that aren't on your road yet, so each list leads with what you need now.
import React, { useState } from 'react'
import { Pressable, View } from 'react-native'
import { T, Icon } from './kit'
import { font, space, useTheme } from './theme'

export function More({ label, children, initiallyOpen = false }: { label: string; children: React.ReactNode; initiallyOpen?: boolean }) {
  const c = useTheme(); const [open, setOpen] = useState(initiallyOpen)
  return (
    <View style={{ marginTop: space.lg, borderTopWidth: 0.5, borderTopColor: c.line, paddingTop: space.sm }}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} hitSlop={6}
        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: space.sm }}>
        <T v="subhead" color={c.brassInk} style={{ fontFamily: font.sansSemi, flex: 1 }}>{label}</T>
        <Icon name={open ? 'chevron.up' : 'chevron.down'} size={13} color={c.brassInk} />
      </Pressable>
      {open ? <View style={{ gap: space.sm, marginTop: space.xs }}>{children}</View> : null}
    </View>
  )
}
