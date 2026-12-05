// The one copy of the user's progress, persisted on device and (when signed in) synced to the account.
// Like the web app, code mutates `PR()` in place and then calls save(). React screens re-render through useProgress().
import { useSyncExternalStore } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { blank, migrate, Progress } from './progress'

const KEY = 'chessroads_v1' // same name as the website's localStorage key
let pr: Progress = migrate(blank())
let version = 0
let loaded = false
const listeners = new Set<() => void>()
let persistTimer: ReturnType<typeof setTimeout> | null = null
let afterSave: (() => void) | null = null

export const PR = () => pr
export const isLoaded = () => loaded

function notify() { version++; listeners.forEach((l) => l()) }
function subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l) } }

/** Re-renders the calling component whenever progress changes. Returns the live progress object. */
export function useProgress(): Progress {
  useSyncExternalStore(subscribe, () => version)
  return pr
}

export async function loadProgress() {
  try { const v = await AsyncStorage.getItem(KEY); if (v) pr = migrate(JSON.parse(v)) } catch { pr = migrate(blank()) }
  if (!pr.updatedAt) pr.updatedAt = 1
  loaded = true
  notify()
}

async function persistNow() {
  if (persistTimer) { clearTimeout(persistTimer); persistTimer = null }
  try { await AsyncStorage.setItem(KEY, JSON.stringify(pr)) } catch { /* storage full or unavailable: progress stays in memory */ }
}
function persistSoon() { if (persistTimer) clearTimeout(persistTimer); persistTimer = setTimeout(persistNow, 400) }
export const flushLocal = persistNow

/** Stores a change made on purpose by the user: stamps it, persists it and schedules a cloud save. */
export function save() {
  pr.updatedAt = Date.now()
  if (pr.rhist.length > 400) pr.rhist = pr.rhist.slice(-400)
  persistSoon(); notify(); afterSave?.()
}

/** Stores without stamping updatedAt (used after merging another device's copy). */
export function localSave() { persistSoon(); notify() }

/** Replaces the whole document (merge result, sign-out-and-clear, reset). */
export function replaceProgress(next: Progress) { pr = next; persistSoon(); notify() }

export function onSaved(fn: () => void) { afterSave = fn }
