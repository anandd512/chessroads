// Sign in (or add an email address to your account, ?mode=link) with a 6-digit code. No password.
// Same endpoints, limits and wording as the website's sign-in dialog. iOS offers the code from Mail as autofill.
import React, { useEffect, useRef, useState } from 'react'
import { Linking, ScrollView, TextInput, View, type TextInputInstance } from 'react-native'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { T, Button, Muted } from '@/ui/kit'
import { font, radius, space, useTheme } from '@/ui/theme'
import { api, ApiError, authConfig, AuthConfig, signedIn, linkDone, track, PRIVACY_URL, useAccount } from '@/lib/account'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function SignIn() {
  const c = useTheme(); const acct = useAccount()
  const { mode } = useLocalSearchParams<{ mode?: string }>(); const link = mode === 'link' && !!acct.auth
  const [cfg, setCfg] = useState<AuthConfig | null>(null)
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState(''); const [code, setCode] = useState('')
  const [err, setErr] = useState(''); const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useState(0); const [expires, setExpires] = useState(10)
  const codeRef = useRef<TextInputInstance>(null)
  const startPath = link ? '/account/link/email/start' : '/auth/email/start'

  useEffect(() => { if (!link) track('signin_open'); authConfig().then(setCfg).catch((e) => setErr(e.message)) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t) }, [wait])

  async function send() {
    const e = email.trim(); setErr(''); setNote('')
    if (!EMAIL_RE.test(e)) { setErr('Enter a valid email address.'); return }
    setBusy(true); if (!link) track('email_submit')
    try { const d = await api<{ expiresInMinutes?: number; resendAfter?: number }>(startPath, { method: 'POST', body: { email: e } }); setExpires(d.expiresInMinutes || 10); setWait(d.resendAfter || 30); setStep('code'); setCode(''); setTimeout(() => codeRef.current?.focus(), 300) }
    catch (x) { setErr((x as Error).message); if (x instanceof ApiError && typeof x.data?.retryAfter === 'number') setWait(x.data.retryAfter as number) }
    setBusy(false)
  }
  async function resend() {
    setErr(''); try { const r = await api<{ resendAfter?: number }>(startPath, { method: 'POST', body: { email: email.trim() } }); setNote('We sent a new code. Use the newest email.'); setWait(r.resendAfter || 30) }
    catch (x) { setErr((x as Error).message); setWait((x instanceof ApiError && (x.data?.retryAfter as number)) || 30) }
  }
  async function verify(raw = code) {
    const cd = raw.replace(/\D/g, ''); if (cd.length !== 6) { setErr('Enter the 6-digit code from the email.'); return }
    if (busy) return; setBusy(true); setErr('')
    try {
      if (link) { const r = await api('/account/link', { method: 'POST', body: { method: 'email', email: email.trim(), code: cd } }); router.back(); await linkDone(r) }
      else { const r = await api('/auth/email/verify', { method: 'POST', body: { email: email.trim(), code: cd } }); router.back(); await signedIn(r) }
    } catch (x) {
      setBusy(false); setErr((x as Error).message)
      const reason = x instanceof ApiError ? x.data?.reason : undefined
      if (reason === 'too_many' || reason === 'expired') { setCode(''); setWait(0) } // that code is finished: point at "Send a new code"
    }
  }

  const title = step === 'code' ? 'Check your email' : link ? 'Add an email address' : 'Sign in to sync'
  const input = { minHeight: 52, borderRadius: radius.md, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, paddingHorizontal: space.md, color: c.ink, fontFamily: font.sans, fontSize: 17 }
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{
        title: step === 'code' ? 'Enter code' : link ? 'Add email' : 'Sign in',
        headerLeft: () => <Button kind="plain" small title="Cancel" onPress={() => router.back()} style={{ paddingHorizontal: 0 }} />,
      }} />
      {/* iOS moves the content above the keyboard natively; KeyboardAvoidingView mis-measures inside modals. */}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: space.xl, gap: space.md }} keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets contentInsetAdjustmentBehavior="automatic">
        <T v="title">{title}</T>
        {step === 'email' ? (<>
          <Muted>{link ? 'Add another email address you can use to open this account.' : 'Keep your progress in an account and carry on from any device, including the website. No password needed.'}</Muted>
          {cfg && !cfg.email ? <T v="subhead" color={c.bad}>Email sign-in isn’t available right now. Your progress is still saved on this device.</T> : null}
          <TextInput value={email} onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor={c.muted} keyboardType="email-address" textContentType="emailAddress" autoComplete="email"
            autoCapitalize="none" autoCorrect={false} returnKeyType="send" onSubmitEditing={send} accessibilityLabel="Email address" style={input} autoFocus />
          <Button kind="primary" full title={link ? 'Email me a code' : 'Email me a sign-in code'} loading={busy} onPress={send} disabled={!!cfg && !cfg.email} />
        </>) : (<>
          <Muted>{`We sent a 6-digit code to ${email.trim()} from “chessroads”. It expires in ${expires} minutes. If it isn’t there in a minute, check your spam or junk folder.`}</Muted>
          <TextInput ref={codeRef} value={code} onChangeText={(v) => { const d = v.replace(/\D/g, '').slice(0, 6); setCode(d); if (d.length === 6) verify(d) }}
            keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code" maxLength={6} placeholder="••••••" placeholderTextColor={c.muted} accessibilityLabel="6-digit code"
            style={[input, { fontSize: 28, letterSpacing: 12, textAlign: 'center', fontFamily: font.sansBold, fontVariant: ['tabular-nums'] }]} />
          <Button kind="primary" full title={link ? 'Add email' : 'Sign in'} loading={busy} onPress={() => verify()} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Button kind="plain" small title={wait > 0 ? `Send a new code (${wait}s)` : 'Send a new code'} disabled={wait > 0} onPress={resend} />
            <Button kind="plain" small title="Use a different email" onPress={() => { setStep('email'); setErr(''); setNote('') }} />
          </View>
        </>)}
        {err ? <T v="subhead" color={c.bad} accessibilityLiveRegion="assertive">{err}</T> : null}
        {note ? <T v="subhead" color={c.good}>{note}</T> : null}
        {!link ? (
          <T v="footnote" color={c.muted} style={{ marginTop: space.sm }}>
            {'By signing in you agree to the '}<T v="footnote" color={c.brassInk} style={{ textDecorationLine: 'underline' }} onPress={() => Linking.openURL(PRIVACY_URL)}>privacy and terms</T>{'. We store your email address and your progress, nothing else.'}
          </T>
        ) : null}
      </ScrollView>
    </View>
  )
}

// If anything here throws, show the error inside the modal rather than behind it.
export { ErrorBoundary } from 'expo-router'
