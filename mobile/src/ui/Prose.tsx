// Renders lesson HTML natively. The content only uses <p> <b> <i> <ul> <ol> <li> (checked by the extract script).
import React from 'react'
import { View } from 'react-native'
import { T } from './kit'
import { font, space, useTheme } from './theme'

type Node = string | { tag: string; kids: Node[] }

function parse(html: string): Node[] {
  const root: { tag: string; kids: Node[] } = { tag: 'root', kids: [] }; const stack = [root]
  const re = /<(\/?)([a-z0-9]+)[^>]*>|([^<]+)/gi; let m: RegExpExecArray | null
  const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, '’').replace(/&nbsp;/g, ' ')
  while ((m = re.exec(html))) {
    if (m[3] != null) { stack[stack.length - 1].kids.push(decode(m[3])); continue }
    const tag = m[2].toLowerCase()
    if (tag === 'br') { stack[stack.length - 1].kids.push('\n'); continue }
    if (m[1]) { for (let i = stack.length - 1; i > 0; i--) if (stack[i].tag === tag) { stack.length = i; break } }
    else { const n = { tag, kids: [] as Node[] }; stack[stack.length - 1].kids.push(n); stack.push(n) }
  }
  return root.kids
}

function Inline({ nodes }: { nodes: Node[] }): React.ReactElement {
  return <>{nodes.map((n, i) => typeof n === 'string' ? n
    : n.tag === 'b' || n.tag === 'strong' ? <T key={i} v="serif" style={{ fontFamily: font.serifSemi }}><Inline nodes={n.kids} /></T>
    : n.tag === 'i' || n.tag === 'em' ? <T key={i} v="serif" style={{ fontFamily: font.serifItalic }}><Inline nodes={n.kids} /></T>
    : <Inline key={i} nodes={n.kids} />)}</>
}

export function Prose({ html }: { html: string }) {
  const c = useTheme()
  const blocks = parse(html)
  return (
    <View style={{ gap: space.md }}>
      {blocks.map((b, i) => {
        if (typeof b === 'string') return b.trim() ? <T key={i} v="serif">{b}</T> : null
        if (b.tag === 'ul' || b.tag === 'ol') {
          const items = b.kids.filter((k) => typeof k !== 'string') as { tag: string; kids: Node[] }[]
          return (
            <View key={i} style={{ gap: space.sm }}>
              {items.map((li, j) => (
                <View key={j} style={{ flexDirection: 'row', gap: 10 }}>
                  <T v="serif" color={c.brassInk} style={{ width: 20, fontFamily: font.serifSemi }}>{b.tag === 'ol' ? `${j + 1}.` : '•'}</T>
                  <T v="serif" style={{ flex: 1 }}><Inline nodes={li.kids} /></T>
                </View>
              ))}
            </View>
          )
        }
        return <T key={i} v="serif"><Inline nodes={b.kids} /></T>
      })}
    </View>
  )
}
