import { app } from '@azure/functions'
import { normalizeEmail, readJson, route } from '../lib/http'
import { publicUser, signIn } from '../lib/accounts'
import { issueSession } from '../lib/session'
import { consumeEmailCode, startEmailCode } from '../lib/emailCodes'

// Passwordless email sign-in: POST /auth/email/start sends a 6-digit code, and
// POST /auth/email/verify exchanges it for a session. The first successful sign-in
// for an address creates the account, so there is no separate "register" step.
// Limits and storage are described in lib/emailCodes.ts.

app.http('authEmailStart', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'auth/email/start',
  handler: route('authEmailStart', async (request, context) => {
    const body = await readJson<{ email?: unknown }>(request)
    const email = normalizeEmail(body.email)
    return { status: 200, jsonBody: { ok: true, ...(await startEmailCode(email, request, context)) } }
  })
})

app.http('authEmailVerify', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'auth/email/verify',
  handler: route('authEmailVerify', async (request, context) => {
    const body = await readJson<{ email?: unknown; code?: unknown }>(request)
    const email = normalizeEmail(body.email)
    await consumeEmailCode(email, body.code)
    const user = await signIn({ provider: 'email', identityId: `email:${email}`, email, label: email })
    context.log('funnel email_signed_in')
    return { status: 200, jsonBody: { token: await issueSession(user.id), user: publicUser(user) } }
  })
})
