// Design tokens: the website's palette (index.html :root) so the brand reads the same on every device.
import { useColorScheme } from 'react-native'

const light = {
  bg: '#eef1f4', surface: '#ffffff', sunk: '#e4e9ee', ink: '#1d2433', muted: '#5b6577', line: '#d3dae2',
  brass: '#8a5d00', brassInk: '#7a5200', onBrass: '#ffffff', brassSoft: '#f4e3bd',
  good: '#22784b', goodSoft: '#dcefe4', bad: '#b23a32', badSoft: '#f7dedb',
  sqL: '#dde5ea', sqD: '#7393a9', coL: '#3f586b', coD: '#0f1722',
  hl: 'rgba(224,169,58,0.55)', sel: 'rgba(224,169,58,0.75)', hint: 'rgba(70,160,110,0.55)',
  arrow: 'rgba(46,140,90,0.85)', arrowBad: 'rgba(190,60,50,0.85)', dot: 'rgba(20,30,45,0.28)',
  onInk: '#ffffff', scrim: 'rgba(15,20,30,0.5)',
}
export type Palette = typeof light
const dark: Palette = {
  ...light,
  bg: '#141a24', surface: '#1c2432', sunk: '#232c3b', ink: '#e7ebf1', muted: '#9aa5b5', line: '#2e3848',
  brass: '#e3ac3f', brassInk: '#e3ac3f', onBrass: '#141a24', brassSoft: '#3a3120',
  good: '#4cc184', goodSoft: '#1b3428', bad: '#ec7469', badSoft: '#3d2224',
  sqL: '#c9d3da', sqD: '#5d7c92', coL: '#2e4556', coD: '#05090f', onInk: '#141a24',
}

export function useTheme(): Palette { return useColorScheme() === 'dark' ? dark : light }
export const isDark = (c: Palette) => c.bg === dark.bg

export const font = {
  sans: 'BricolageGrotesque_400Regular',
  sansMedium: 'BricolageGrotesque_500Medium',
  sansSemi: 'BricolageGrotesque_600SemiBold',
  sansBold: 'BricolageGrotesque_700Bold',
  sansHeavy: 'BricolageGrotesque_800ExtraBold',
  serif: 'Literata_400Regular',
  serifItalic: 'Literata_400Regular_Italic',
  serifSemi: 'Literata_600SemiBold',
  pieces: 'NotoSansSymbols2_400Regular',
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 }
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 }
