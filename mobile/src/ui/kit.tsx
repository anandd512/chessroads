// Shared building blocks. One visual language across screens: Bricolage for UI, Literata for coaching prose,
// brass for progress and the plan, ink for primary actions, green/red only for verdicts.
import React from 'react'
import { ActivityIndicator, Pressable, ScrollView, ScrollViewProps, StyleProp, StyleSheet, Text, TextProps, TextStyle, View, ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SymbolView, SFSymbol } from 'expo-symbols'
import { font, radius, space, useTheme } from './theme'

type Variant = 'largeTitle' | 'title' | 'title2' | 'headline' | 'body' | 'callout' | 'subhead' | 'footnote' | 'caption' | 'serif' | 'overline' | 'numeral'
const V: Record<Variant, TextStyle> = {
  largeTitle: { fontFamily: font.sansHeavy, fontSize: 34, lineHeight: 38, letterSpacing: -0.8 },
  title: { fontFamily: font.sansHeavy, fontSize: 26, lineHeight: 30, letterSpacing: -0.5 },
  title2: { fontFamily: font.sansBold, fontSize: 20, lineHeight: 25, letterSpacing: -0.2 },
  headline: { fontFamily: font.sansBold, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: font.sans, fontSize: 17, lineHeight: 23 },
  callout: { fontFamily: font.sans, fontSize: 16, lineHeight: 21 },
  subhead: { fontFamily: font.sans, fontSize: 15, lineHeight: 20 },
  footnote: { fontFamily: font.sans, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: font.sansSemi, fontSize: 12, lineHeight: 16 },
  serif: { fontFamily: font.serif, fontSize: 16.5, lineHeight: 26 },
  overline: { fontFamily: font.sansBold, fontSize: 12, lineHeight: 16, letterSpacing: 1.2, textTransform: 'uppercase' },
  numeral: { fontFamily: font.sansHeavy, fontSize: 28, lineHeight: 32, letterSpacing: -0.6, fontVariant: ['tabular-nums'] },
}

export function T({ v = 'body', color, style, ...p }: TextProps & { v?: Variant; color?: string }) {
  const c = useTheme()
  return <Text maxFontSizeMultiplier={1.6} {...p} style={[V[v], { color: color || c.ink }, style]} />
}

export function Icon({ name, size = 18, color, weight }: { name: SFSymbol; size?: number; color?: string; weight?: 'regular' | 'medium' | 'semibold' | 'bold' }) {
  const c = useTheme()
  return <SymbolView name={name} size={size} tintColor={color || c.ink} weight={weight} />
}

/** Scrolling page with the tab-screen large title pattern. */
export function Page({ title, overline, children, contentStyle, header, ...p }: ScrollViewProps & { title?: string; overline?: string; header?: React.ReactNode; contentStyle?: StyleProp<ViewStyle> }) {
  const c = useTheme(); const ins = useSafeAreaInsets()
  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentInsetAdjustmentBehavior="never" {...p}
      contentContainerStyle={[{ paddingTop: ins.top + space.md, paddingHorizontal: space.lg, paddingBottom: space.xxl * 2 }, contentStyle]}>
      {overline ? <T v="overline" color={c.brassInk} style={{ marginBottom: 2 }}>{overline}</T> : null}
      {title ? <T v="largeTitle" accessibilityRole="header" style={{ marginBottom: space.md }}>{title}</T> : null}
      {header}
      {children}
    </ScrollView>
  )
}

type BtnKind = 'primary' | 'secondary' | 'brass' | 'plain' | 'danger' | 'tinted'
export function Button({ title, onPress, kind = 'secondary', small, icon, disabled, loading, style, full, accessibilityLabel }: {
  title: string; onPress?: () => void; kind?: BtnKind; small?: boolean; icon?: SFSymbol; disabled?: boolean; loading?: boolean; style?: StyleProp<ViewStyle>; full?: boolean; accessibilityLabel?: string
}) {
  const c = useTheme()
  const bg = { primary: c.ink, secondary: c.surface, brass: c.brass, plain: 'transparent', danger: c.surface, tinted: c.brassSoft }[kind]
  const fg = { primary: c.onInk, secondary: c.ink, brass: c.onBrass, plain: c.brassInk, danger: c.bad, tinted: c.brassInk }[kind]
  const border = kind === 'secondary' ? c.line : kind === 'danger' ? c.bad : 'transparent'
  return (
    <Pressable onPress={onPress} disabled={disabled || loading} accessibilityRole="button" accessibilityLabel={accessibilityLabel || title} accessibilityState={{ disabled: !!(disabled || loading) }}
      style={({ pressed }) => [{
        minHeight: small ? 38 : 50, paddingHorizontal: small ? 14 : 20, borderRadius: small ? 10 : radius.md, backgroundColor: bg, borderWidth: kind === 'plain' ? 0 : 1, borderColor: border,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: disabled ? 0.45 : pressed ? 0.75 : 1, alignSelf: full ? 'stretch' : 'auto',
      }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} size={small ? 14 : 16} color={fg} weight="semibold" /> : null}
      <T v={small ? 'subhead' : 'headline'} color={fg} style={{ fontFamily: font.sansBold }} numberOfLines={1}>{title}</T>
    </Pressable>
  )
}

export function Card({ children, style, onPress, accent, accessibilityLabel }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; accent?: boolean; accessibilityLabel?: string }) {
  const c = useTheme()
  const base: ViewStyle = { backgroundColor: c.surface, borderRadius: radius.lg, padding: space.lg, borderWidth: accent ? 1.5 : StyleSheet.hairlineWidth, borderColor: accent ? c.brass : c.line, gap: space.sm }
  if (!onPress) return <View style={[base, style]}>{children}</View>
  return <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} style={({ pressed }) => [base, { opacity: pressed ? 0.8 : 1 }, style]}>{children}</Pressable>
}

export function Tag({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'brass' | 'good' | 'bad' }) {
  const c = useTheme()
  const bg = { neutral: c.sunk, brass: c.brassSoft, good: c.goodSoft, bad: c.badSoft }[tone]
  const fg = { neutral: c.muted, brass: c.brassInk, good: c.good, bad: c.bad }[tone]
  return <View style={{ backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3, alignSelf: 'flex-start' }}><T v="caption" color={fg}>{label}</T></View>
}

export function Pips({ n, max = 3 }: { n: number; max?: number }) {
  const c = useTheme()
  return (
    <View style={{ flexDirection: 'row', gap: 4 }} accessible accessibilityLabel={`Mastery ${n} of ${max}`}>
      {Array.from({ length: max }, (_, i) => <View key={i} style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: i < n ? c.brass : c.sunk, borderWidth: 1, borderColor: i < n ? c.brass : c.line }} />)}
    </View>
  )
}

export function Meter({ f, color }: { f: number; color?: string }) {
  const c = useTheme()
  return <View style={{ height: 6, backgroundColor: c.sunk, borderRadius: 3, overflow: 'hidden' }}><View style={{ height: 6, width: `${Math.round(Math.min(1, Math.max(0, f)) * 100)}%`, backgroundColor: color || c.brass }} /></View>
}

export type Tone = 'info' | 'good' | 'bad' | 'plain'
/** The coach panel: a verdict line in the UI face, then the explanation in serif. */
export function Coach({ tone = 'info', verdict, children, style }: { tone?: Tone; verdict: string; children?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useTheme()
  const bg = { info: c.brassSoft, good: c.goodSoft, bad: c.badSoft, plain: c.surface }[tone]
  const vc = { info: c.ink, good: c.good, bad: c.bad, plain: c.ink }[tone]
  const icon: SFSymbol | null = tone === 'good' ? 'checkmark.circle.fill' : tone === 'bad' ? 'xmark.circle.fill' : null
  return (
    <View style={[{ backgroundColor: bg, borderRadius: radius.md, padding: space.md + 2, gap: 2, borderWidth: tone === 'plain' ? StyleSheet.hairlineWidth : 0, borderColor: c.line }, style]} accessibilityLiveRegion="polite" accessible>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {icon ? <Icon name={icon} size={16} color={vc} /> : null}
        <T v="headline" color={vc} style={{ flexShrink: 1 }}>{verdict}</T>
      </View>
      {typeof children === 'string' ? (children ? <T v="serif">{children}</T> : null) : children}
    </View>
  )
}

export function Stat({ value, label, style }: { value: string | number; label: string; style?: StyleProp<ViewStyle> }) {
  const c = useTheme()
  return (
    <View style={[{ flex: 1, backgroundColor: c.surface, borderRadius: radius.md, padding: space.md, borderWidth: StyleSheet.hairlineWidth, borderColor: c.line, minWidth: 96 }, style]} accessible accessibilityLabel={`${label}: ${value}`}>
      <T v="numeral">{String(value)}</T>
      <T v="footnote" color={c.muted}>{label}</T>
    </View>
  )
}

export function SectionTitle({ children, action }: { children: string; action?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.xl, marginBottom: space.sm }}>
      <T v="title2" accessibilityRole="header">{children}</T>
      {action}
    </View>
  )
}

/** Grouped list (iOS settings style). */
export function Group({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useTheme(); const kids = React.Children.toArray(children).filter(Boolean)
  return (
    <View style={[{ backgroundColor: c.surface, borderRadius: radius.lg, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: c.line }, style]}>
      {kids.map((k, i) => <View key={i} style={i ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line, marginLeft: space.lg } : null}>{k}</View>)}
    </View>
  )
}
export function Row({ title, subtitle, onPress, right, icon, iconColor, chevron = !!onPress, destructive, accessibilityLabel }: {
  title: string; subtitle?: string; onPress?: () => void; right?: React.ReactNode; icon?: SFSymbol; iconColor?: string; chevron?: boolean; destructive?: boolean; accessibilityLabel?: string
}) {
  const c = useTheme()
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingRight: space.lg, minHeight: 52 }}>
      {icon ? <View style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: iconColor || c.ink, alignItems: 'center', justifyContent: 'center', marginLeft: -2 }}><Icon name={icon} size={15} color="#fff" weight="semibold" /></View> : null}
      <View style={{ flex: 1, gap: 1, paddingLeft: icon ? 0 : 0 }}>
        <T v="callout" color={destructive ? c.bad : c.ink} style={{ fontFamily: font.sansMedium }}>{title}</T>
        {subtitle ? <T v="footnote" color={c.muted}>{subtitle}</T> : null}
      </View>
      {right}
      {chevron ? <Icon name="chevron.right" size={13} color={c.muted} weight="semibold" /> : null}
    </View>
  )
  const pad = { paddingLeft: space.lg }
  if (!onPress) return <View style={pad} accessible accessibilityLabel={accessibilityLabel}>{body}</View>
  return <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel || title} style={({ pressed }) => [pad, { backgroundColor: pressed ? c.sunk : 'transparent' }]}>{body}</Pressable>
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  const c = useTheme()
  return (
    <View style={{ flexDirection: 'row', backgroundColor: c.sunk, borderRadius: 10, padding: 3, gap: 3 }} accessibilityRole="tablist">
      {options.map(([v, label]) => {
        const on = v === value
        return (
          <Pressable key={v} onPress={() => onChange(v)} accessibilityRole="tab" accessibilityState={{ selected: on }}
            style={{ flex: 1, minHeight: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.surface : 'transparent', shadowColor: '#000', shadowOpacity: on ? 0.1 : 0, shadowRadius: 2, shadowOffset: { width: 0, height: 1 } }}>
            <T v="subhead" color={on ? c.ink : c.muted} style={{ fontFamily: font.sansBold }}>{label}</T>
          </Pressable>
        )
      })}
    </View>
  )
}

/** Bottom action bar for board screens: actions stay in thumb reach, above the home indicator. */
export function ActionBar({ children }: { children: React.ReactNode }) {
  const c = useTheme(); const ins = useSafeAreaInsets()
  return (
    <View style={{ paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: Math.max(ins.bottom, space.md), backgroundColor: c.bg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line, flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
      {children}
    </View>
  )
}

export function Muted({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  const c = useTheme()
  return <T v="subhead" color={c.muted} style={style}>{children}</T>
}
