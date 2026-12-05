// Optional accounts and sync, against the same Azure Functions backend as the website (backend/README.md).
// Signed out, progress stays on this device. Signed in, every save sends the version it last saw (etag); if
// another device saved in between the server answers 409, and we fetch, merge (mergeState keeps everything
// completed on either side) and retry. The session token lives in the iOS Keychain (expo-secure-store).
import { useSyncExternalStore } from 'react'
import { AppState } from 'react-native'
import Constants from 'expo-constants'
import * as SecureStore from 'expo-secure-store'
import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { PR, replaceProgress, localSave, onSaved, flushLocal } from './store'
import { blank, hasProgress, mergeState, migrate, Progress, progressSummary } from './progress'
import { ask, choose, toast } from './dialogs'

export interface Identity { id: string; type: 'email' | 'microsoft' | 'google'; label: string }
export interface User { id: string; email: string | null; name: string | null; providers: string[]; identities: Identity[] }
interface Auth { token: string; user: User }
export interface AuthConfig { email: boolean; google: string | null; microsoft: string | null }

const extra = (Constants.expoConfig?.extra || {}) as { apiBase?: string; microsoftSignIn?: boolean }
export const API_BASE = (extra.apiBase || 'https://chessroadsad-api.azurewebsites.net/api').replace(/\/+$/, '')
/** Microsoft sign-in in the app needs a mobile redirect URI on the Entra app registration first (see mobile/README.md). */
export const MICROSOFT_IN_APP = !!extra.microsoftSignIn
const AUTH_KEY = 'chessroads_auth'
export const PRIVACY_URL = 'https://anandd512.github.io/chessroads/privacy.html'

// ---- observable account state ----
interface AccountState { auth: Auth | null; syncOk: boolean; syncAt: number; busy: boolean; ready: boolean }
let state: AccountState = { auth: null, syncOk: true, syncAt: 0, busy: false, ready: false }
const listeners = new Set<() => void>()
function set(p: Partial<AccountState>) { state = { ...state, ...p }; listeners.forEach((l) => l()) }
export function useAccount() { return useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l) } }, () => state) }
export const signedInNow = () => !!state.auth

async function storeAuth(a: Auth | null) {
  set({ auth: a })
  try { if (a) await SecureStore.setItemAsync(AUTH_KEY, JSON.stringify(a)); else await SecureStore.deleteItemAsync(AUTH_KEY) } catch { /* keychain unavailable: session lasts until the app closes */ }
}

// ---- HTTP ----
export class ApiError extends Error { constructor(message: string, public status: number, public data?: Record<string, unknown>) { super(message) } }
export async function api<T = any>(path: string, { method = 'GET', body, timeout = 20000 }: { method?: string; body?: unknown; timeout?: number } = {}): Promise<T> {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (state.auth) headers.Authorization = 'Bearer ' + state.auth.token
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeout); let res: Response
  try { res = await fetch(API_BASE + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined, signal: ctl.signal }) }
  catch { throw new ApiError('Can’t reach chessroads right now. Check your connection and try again.', 0) }
  finally { clearTimeout(t) }
  let data: any = null; try { data = await res.json() } catch { /* empty body */ }
  if (!res.ok) throw new ApiError((data && data.error) || 'Something went wrong. Please try again.', res.status, data || undefined)
  return data as T
}

let cfg: AuthConfig | null = null
export async function authConfig() { if (!cfg) cfg = await api<AuthConfig>('/auth/config'); return cfg }

/** Anonymous sign-in funnel steps, allow-listed by backend/src/functions/event.ts. Never blocks the UI. */
export function track(name: 'signin_open' | 'email_submit' | 'signin_prompt_home' | 'signin_prompt_welcome') {
  fetch(API_BASE + '/event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) }).catch(() => {})
}

// ---- sync ----
let etag: string | null = null, lastPull = 0, busy = false, pending = false, timer: ReturnType<typeof setTimeout> | null = null

async function pull(): Promise<Progress | null> { const d = await api<{ json: string | null; etag: string | null }>('/progress'); etag = d.etag; lastPull = Date.now(); return d.json ? JSON.parse(d.json) : null }
async function push() {
  for (let i = 0; ; i++) {
    try { const d = await api<{ etag: string }>('/progress', { method: 'PUT', body: { json: JSON.stringify(PR()), etag } }); etag = d.etag; return }
    catch (e) { if (!(e instanceof ApiError) || e.status !== 409 || i >= 3) throw e; mergeRemote(await pull()) }
  }
}
function mergeRemote(remote: unknown) { if (!remote || typeof remote !== 'object') return; replaceProgress(mergeState(PR(), remote)); localSave() }
function syncOk() { set({ syncOk: true, syncAt: Date.now() }); SecureStore.setItemAsync('chessroads_synced', String(Date.now())).catch(() => {}) }
let warned = false
function syncFailed() { const was = state.syncOk; set({ syncOk: false }); if (was && !warned) { warned = true; toast('Couldn’t sync just now. Progress is saved on this device; we’ll keep trying.') } }

async function pushCloud() {
  if (!state.auth) return
  if (busy) { pending = true; return }
  busy = true; set({ busy: true }); if (timer) { clearTimeout(timer); timer = null }
  try { await push(); warned = false; syncOk() } catch (e) { if (e instanceof ApiError && e.status === 401) sessionEnded(); else syncFailed() }
  busy = false; set({ busy: false }); if (pending) { pending = false; pushCloud() }
}
async function idle() { for (let i = 0; i < 40 && busy; i++) await new Promise((r) => setTimeout(r, 250)) }
export async function flushCloud() { if (!state.auth) return; const due = !!timer || pending; if (timer) { clearTimeout(timer); timer = null } await idle(); if (due) await pushCloud(); await idle() }
export async function syncNow() {
  if (!state.auth) return
  try { mergeRemote(await pull()) } catch (e) { if (e instanceof ApiError && e.status === 401) sessionEnded(); else syncFailed(); return }
  await pushCloud()
}
// Every deliberate save schedules a cloud save 2.5 s later, like the website.
onSaved(() => { if (!state.auth) return; if (timer) clearTimeout(timer); timer = setTimeout(pushCloud, 2500) })
// Leaving the app saves straight away; coming back after a minute picks up other devices' work.
AppState.addEventListener('change', (s) => {
  if (s === 'background' || s === 'inactive') { flushLocal(); if (state.auth && (timer || pending)) pushCloud() }
  else if (s === 'active' && state.auth && Date.now() - lastPull > 60000) syncNow()
})

function dropSession() { storeAuth(null); etag = null; if (timer) { clearTimeout(timer); timer = null } set({ syncOk: true }) }
function sessionEnded() { dropSession(); toast('Your sign-in has expired. Sign in again to keep syncing.') }

export async function initAccount() {
  let saved: Auth | null = null
  try { const v = await SecureStore.getItemAsync(AUTH_KEY); saved = v ? JSON.parse(v) : null } catch { saved = null }
  try { const at = await SecureStore.getItemAsync('chessroads_synced'); if (at) state.syncAt = +at } catch { /* ignore */ }
  set({ ready: true })
  if (!saved || !saved.token) return
  set({ auth: saved })
  try { const me = await api<{ user: User; token: string }>('/me'); await storeAuth({ token: me.token, user: me.user }) }
  catch (e) { if (e instanceof ApiError && e.status === 401) { sessionEnded(); return } }
  await syncNow()
}

export function accountLabel(u: User | null | undefined = state.auth?.user) {
  if (!u) return 'your account'
  return u.email || u.name || (u.identities && u.identities[0] && u.identities[0].label) || 'your account'
}

/** After any successful sign-in. Asks before combining this device's progress with an account that has its own. */
export async function signedIn(d: { token: string; user: User }): Promise<boolean> {
  await storeAuth({ token: d.token, user: d.user }); etag = null
  let remote: Progress | null = null, pulled = false
  try { remote = await pull(); pulled = true } catch (e) { if (e instanceof ApiError && e.status === 401) { sessionEnded(); return false } }
  const local = PR()
  if (pulled && remote && hasProgress(migrate(remote)) && hasProgress(local) && local.owner !== d.user.id) {
    const fromOther = !!local.owner && local.owner !== d.user.id
    const v = await choose(
      fromOther ? 'This device has someone else’s progress' : 'Add this device’s progress to your account?',
      `This device: ${progressSummary(local)}. Your account: ${progressSummary(migrate(remote))}.\n\n` +
        (fromOther ? 'It looks like it came from a different account. Add it to yours only if it’s really your work.' : 'Adding it keeps everything you’ve done in both places.'),
      [['combine', 'Add it to my account'], ['account', 'Use my account only']],
      'Don’t sign in')
    if (!v) { dropSession(); toast('You’re not signed in. Nothing was changed.'); return false }
    if (v === 'account') { const keep = { seenVersion: local.seenVersion, welcomed: true }; replaceProgress(Object.assign(migrate(remote), keep)) }
    else mergeRemote(remote)
  } else if (remote) mergeRemote(remote)
  const now = PR(); now.owner = d.user.id; now.updatedAt = Date.now(); localSave()
  if (pulled) await pushCloud(); else syncFailed()
  toast('Signed in as ' + accountLabel(d.user) + '.')
  return true
}

/** After adding a sign-in method. If it had its own account, offer to merge that account into this one. */
export async function linkDone(r: { user: User; merge?: { token: string; json: string | null } }) {
  const auth = state.auth; if (!auth) return
  if (r.merge) {
    const other = r.merge.json ? migrate(JSON.parse(r.merge.json)) : null
    const ok = await ask('Merge the two accounts?', `That sign-in method already has its own chessroads account${other && hasProgress(other) ? ' (' + progressSummary(other) + ')' : ''}.\n\nMerging adds its progress to this account and closes the other one. Afterwards, either sign-in opens this account.`, 'Merge accounts')
    if (!ok) { await storeAuth({ token: auth.token, user: r.user }); return }
    try {
      if (other) mergeRemote(other)
      PR().updatedAt = Date.now(); localSave(); await flushCloud(); await push(); syncOk()
      const m = await api<{ user: User }>('/account/merge', { method: 'POST', body: { token: r.merge.token } })
      await storeAuth({ token: auth.token, user: m.user }); toast('Accounts merged.')
    } catch (e) { await ask('Couldn’t merge the accounts', (e as Error).message, 'OK', null) }
    return
  }
  await storeAuth({ token: auth.token, user: r.user }); toast('Sign-in method added.')
}

export async function signOutFlow() {
  const v = await choose('Sign out?', 'Your progress stays saved in your account. On a shared device, also remove the copy kept on this device.', [['keep', 'Sign out'], ['clear', 'Sign out and clear this device', 'destructive']])
  if (!v) return
  await flushCloud(); dropSession()
  if (v === 'clear') { const p = PR(); const keep = { seenVersion: p.seenVersion, welcomed: p.welcomed }; const fresh = Object.assign(migrate(blank()), keep); fresh.updatedAt = 1; replaceProgress(fresh) }
  toast(v === 'clear' ? 'Signed out, and this device’s copy was removed.' : 'Signed out. Progress on this device is still here.')
}

export async function deleteAccountFlow() {
  if (!(await ask('Delete your account?', `This permanently deletes your account, every way of signing in to it, and the progress saved in it (${progressSummary(PR())}). You can’t undo this.\n\nThe copy on this device stays, so you can keep using chessroads without an account.`, 'Delete account', 'Cancel', { danger: true }))) return
  if (timer) { clearTimeout(timer); timer = null } await idle()
  try { await api('/account', { method: 'DELETE' }) } catch (e) { if (!(e instanceof ApiError) || e.status !== 401) { await ask('Couldn’t delete your account', (e as Error).message, 'OK', null); return } }
  dropSession(); delete PR().owner; localSave(); toast('Your account was deleted.')
}

export async function removeIdentityFlow(idn: Identity) {
  const auth = state.auth; if (!auth) return
  if (!(await ask('Remove this way of signing in?', `You won’t be able to sign in with ${idn.label} any more. Your progress isn’t affected.`, 'Remove', 'Cancel', { danger: true }))) return
  try { const r = await api<{ user: User }>('/account/identity/remove', { method: 'POST', body: { id: idn.id } }); await storeAuth({ token: auth.token, user: r.user }); toast('Removed.') }
  catch (e) { await ask('Couldn’t remove it', (e as Error).message, 'OK', null) }
}

async function shareJson(name: string, data: string) {
  const f = new File(Paths.cache, name); f.create({ overwrite: true }); await f.write(data) // async since SDK 58
  await Sharing.shareAsync(f.uri, { mimeType: 'application/json', UTI: 'public.json' })
}
export async function downloadAccountData() {
  try { const d = await api('/account/export'); await shareJson('chessroads-account-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(d, null, 2)) }
  catch (e) { await ask('Couldn’t download your data', (e as Error).message, 'OK', null) }
}
export async function exportProgress() {
  await shareJson('chessroads-progress-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(PR()))
  PR().lastExport = Date.now(); localSave()
}
/** Loads a progress file (from the website's Export, or this app's) and merges it: completed items are always kept. */
export async function importProgress(uri: string) {
  const t = await new File(uri).text(); const data = JSON.parse(t)
  if (!data || typeof data !== 'object' || !('puz' in data || 'plan' in data)) throw new Error('not a progress file')
  replaceProgress(mergeState(PR(), data)); localSave()
}

export function signInMethodsText(c: AuthConfig | null) {
  const tail = ' No password.'; if (!c) return 'Sign in to keep your progress in an account.' + tail
  const m = [c.microsoft && MICROSOFT_IN_APP && 'Microsoft', c.email && 'a code sent to your email'].filter(Boolean) as string[]
  if (!m.length) return 'Sign-in isn’t available right now. Your progress is still saved on this device.'
  return 'Sign in with ' + (m.length > 1 ? m.slice(0, -1).join(', ') + ' or ' + m[m.length - 1] : m[0]) + '.' + tail
}
