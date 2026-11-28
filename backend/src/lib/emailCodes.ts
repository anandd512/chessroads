import { createHmac, randomInt, timingSafeEqual } from 'crypto'
import { HttpRequest, InvocationContext } from '@azure/functions'
import { CodeDoc, codesContainer, isNotFound, readDoc } from './cosmos'
import { emailConfigured, sendSignInCode } from './email'
import { HttpError } from './http'
import { microsoftClientId } from './idp'
import { signingKey } from './session'

// One-time email codes, shared by sign-in (authEmail.ts) and "add an email to my
// account" (account.ts). Limits:
//   - per address: one code every 30 s, five an hour; a code lasts 10 min, works once,
//     and five wrong guesses discard it
//   - per IP address: EMAIL_IP_HOURLY_LIMIT codes an hour (default 6), so one person
//     can't spray codes at many addresses and use up the shared email quota
// Codes and IP addresses are stored only as HMACs keyed with the server secret.
export const CODE_MINUTES = 10
const RESEND_AFTER_MS = 30_000
const WINDOW_MS = 60 * 60_000
const MAX_SENDS_PER_WINDOW = 5
const MAX_ATTEMPTS = 5
const DOC_TTL_SECONDS = 60 * 60

const hmac = (value: string): string => createHmac('sha256', signingKey()).update(value).digest('hex')
const hashCode = (email: string, code: string): string => hmac(`${email}:${code}`)

function sameHash(a: string, b: string): boolean {
  const x = Buffer.from(a, 'hex')
  const y = Buffer.from(b, 'hex')
  return x.length === y.length && timingSafeEqual(x, y)
}

/** The caller's IP from the front end's X-Forwarded-For header ("1.2.3.4:5678", "[::1]:80" or a bare address). */
export function clientIp(request: HttpRequest): string | null {
  const first = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  if (!first) return null
  if (first.startsWith('[')) return first.slice(1, first.indexOf(']'))
  return first.split(':').length === 2 ? first.split(':')[0] : first
}

const orMicrosoft = (): string => (microsoftClientId() ? ', or sign in with Microsoft' : '')

interface IpDoc extends CodeDoc {}

/** Sends a code to `email`. Nothing is counted against the address or IP unless the email actually goes out. */
export async function startEmailCode(email: string, request: HttpRequest, context: InvocationContext): Promise<{ expiresInMinutes: number; resendAfter: number }> {
  if (!emailConfigured()) throw new HttpError(503, 'Email sign-in is not available right now')
  const container = codesContainer()
  const now = Date.now()

  const ip = clientIp(request)
  const ipLimit = Number(process.env.EMAIL_IP_HOURLY_LIMIT ?? 6)
  const ipId = ip ? `ip:${hmac(ip).slice(0, 32)}` : null
  const ipDoc = ipId ? await readDoc<IpDoc>(container, ipId) : undefined
  if (ipDoc && now - ipDoc.windowStart < WINDOW_MS && ipDoc.sends >= ipLimit) {
    throw new HttpError(429, `Too many codes have been requested from your network. Try again later${orMicrosoft()}.`, {
      retryAfter: Math.ceil((ipDoc.windowStart + WINDOW_MS - now) / 1000)
    })
  }

  const existing = await readDoc<CodeDoc>(container, email)
  let sends = 1
  let windowStart = now
  if (existing) {
    const wait = existing.lastSentAt + RESEND_AFTER_MS - now
    if (wait > 0) throw new HttpError(429, 'Please wait a few seconds before asking for another code', { retryAfter: Math.ceil(wait / 1000) })
    if (now - existing.windowStart < WINDOW_MS) {
      if (existing.sends >= MAX_SENDS_PER_WINDOW) {
        throw new HttpError(429, `Too many codes requested for this address. Try again later${orMicrosoft()}.`, {
          retryAfter: Math.ceil((existing.windowStart + WINDOW_MS - now) / 1000)
        })
      }
      sends = existing.sends + 1
      windowStart = existing.windowStart
    }
  }

  const code = randomInt(0, 1_000_000).toString().padStart(6, '0')
  const doc: CodeDoc = { id: email, codeHash: hashCode(email, code), expiresAt: now + CODE_MINUTES * 60_000, attempts: 0, sends, windowStart, lastSentAt: now, ttl: DOC_TTL_SECONDS }
  await container.items.upsert(doc)
  try {
    if (process.env.DEV_LOG_CODES === 'true') context.log(`[dev] sign-in code for ${email}: ${code}`)
    else await sendSignInCode(email, code, CODE_MINUTES)
  } catch (err) {
    // Put things back as they were, so a failed send doesn't use up the person's limits.
    if (existing) await container.items.upsert(existing)
    else await container.item(email, email).delete().catch((e) => { if (!isNotFound(e)) throw e })
    const status = (err as { statusCode?: number }).statusCode
    context.warn(`funnel email_send_failed status=${status ?? 'unknown'}`)
    if (status === 429) {
      throw new HttpError(503, `Lots of people are signing in right now, so we can't send the email yet. Try again in a few minutes${orMicrosoft()}.`, { retryAfter: 120 })
    }
    throw new HttpError(503, `We couldn't send the email. Try again in a minute${orMicrosoft()}.`, { retryAfter: 60 })
  }

  if (ipId) {
    const inWindow = ipDoc && now - ipDoc.windowStart < WINDOW_MS
    await container.items.upsert({ ...(ipDoc ?? {}), id: ipId, codeHash: null, expiresAt: 0, attempts: 0, sends: inWindow ? ipDoc!.sends + 1 : 1, windowStart: inWindow ? ipDoc!.windowStart : now, lastSentAt: now, ttl: DOC_TTL_SECONDS })
  }
  context.log('funnel email_code_sent')
  return { expiresInMinutes: CODE_MINUTES, resendAfter: RESEND_AFTER_MS / 1000 }
}

/** Checks and uses up a code. Throws a 401 HttpError with `reason` 'wrong' | 'too_many' | 'expired'. */
export async function consumeEmailCode(email: string, rawCode: unknown): Promise<void> {
  const code = typeof rawCode === 'string' ? rawCode.replace(/\D/g, '') : ''
  if (code.length !== 6) throw new HttpError(400, 'Enter the 6-digit code from the email')
  const container = codesContainer()
  const doc = await readDoc<CodeDoc>(container, email)
  if (doc?.codeHash && doc.attempts >= MAX_ATTEMPTS) throw new HttpError(401, 'Too many tries. Send a new code.', { reason: 'too_many' })
  if (!doc || !doc.codeHash || doc.expiresAt < Date.now()) throw new HttpError(401, 'That code has expired or was already used. Send a new code.', { reason: 'expired' })

  if (!sameHash(doc.codeHash, hashCode(email, code))) {
    const attempts = doc.attempts + 1
    const left = MAX_ATTEMPTS - attempts
    // Keep the hash after the last wrong guess so the next try says "too many tries", not "expired".
    await container.items.upsert({ ...doc, attempts })
    if (left <= 0) throw new HttpError(401, 'Too many tries. Send a new code.', { reason: 'too_many' })
    throw new HttpError(401, `That code isn't right. ${left} ${left === 1 ? 'try' : 'tries'} left.`, { reason: 'wrong', attemptsLeft: left })
  }
  // Used: clear the code but keep the rate-limit counters until the TTL removes the record.
  await container.items.upsert({ ...doc, codeHash: null })
}
