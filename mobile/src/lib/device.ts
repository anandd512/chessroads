// Preferences that belong to this device only (not synced): haptics. Synced settings live in PR().set.
import { useSyncExternalStore } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Haptics from 'expo-haptics'

const KEY = 'chessroads_device'
let prefs = { haptics: true }
const ls = new Set<() => void>()
export async function loadDevicePrefs() { try { const v = await AsyncStorage.getItem(KEY); if (v) prefs = { ...prefs, ...JSON.parse(v) } } catch { /* defaults */ } ls.forEach((l) => l()) }
export function setDevicePref<K extends keyof typeof prefs>(k: K, v: (typeof prefs)[K]) { prefs = { ...prefs, [k]: v }; AsyncStorage.setItem(KEY, JSON.stringify(prefs)).catch(() => {}); ls.forEach((l) => l()) }
export function useDevicePrefs() { return useSyncExternalStore((l) => { ls.add(l); return () => { ls.delete(l) } }, () => prefs) }

export const haptic = {
  move: () => { if (prefs.haptics) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}) },
  capture: () => { if (prefs.haptics) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}) },
  select: () => { if (prefs.haptics) Haptics.selectionAsync().catch(() => {}) },
  good: () => { if (prefs.haptics) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}) },
  bad: () => { if (prefs.haptics) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {}) },
}
