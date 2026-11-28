import { app } from '@azure/functions'
import { identitiesContainer, isNotFound, usersContainer } from '../lib/cosmos'
import { HttpError, normalizeEmail, readJson, route } from '../lib/http'
import { absorbAccount, linkToUser, publicUser, removeIdentity, requireUser, SignInClaims } from '../lib/accounts'
import { issueSession } from '../lib/session'
import { deleteProgress, readProgress } from '../lib/progress'
import { consumeEmailCode, startEmailCode } from '../lib/emailCodes'
import { verifyGoogle, verifyMicrosoft } from '../lib/idp'

// GET /me: who is signed in, plus a fresh session token (sliding expiry).
app.http('me', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'me',
  handler: route('me', async (request) => {
    const user = await requireUser(request)
    return { status: 200, jsonBody: { user: publicUser(user), token: await issueSession(user.id) } }
  })
})

// DELETE /account: removes the user, every sign-in identity that points at it, and the
// saved progress. Progress kept in the browser is left alone (the client decides).
app.http('accountDelete', {
  methods: ['DELETE'],
  authLevel: 'anonymous',
  route: 'account',
  handler: route('accountDelete', async (request, context) => {
    const user = await requireUser(request)
    await deleteProgress(user.id)
    for (const id of user.identityIds) {
      await identitiesContainer()
        .item(id, id)
        .delete()
        .catch((err) => {
          if (!isNotFound(err)) throw err
        })
    }
    await usersContainer().item(user.id, user.id).delete()
    context.log('funnel account_deleted')
    return { status: 200, jsonBody: { ok: true } }
  })
})

// GET /account/export: everything stored about you, as one JSON file.
app.http('accountExport', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'account/export',
  handler: route('accountExport', async (request) => {
    const user = await requireUser(request)
    const stored = await readProgress(user.id)
    return {
      status: 200,
      jsonBody: {
        exportedAt: new Date().toISOString(),
        account: { ...publicUser(user), createdAt: user.createdAt, lastSignInAt: user.lastSignInAt },
        progress: stored ? JSON.parse(stored.json) : null
      }
    }
  })
})

// POST /account/link/email/start { email } sends a code to an address you want to add.
app.http('accountLinkEmailStart', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'account/link/email/start',
  handler: route('accountLinkEmailStart', async (request, context) => {
    await requireUser(request)
    const body = await readJson<{ email?: unknown }>(request)
    return { status: 200, jsonBody: { ok: true, ...(await startEmailCode(normalizeEmail(body.email), request, context)) } }
  })
})

// POST /account/link { method: 'email', email, code } | { method: 'microsoft' | 'google', idToken, nonce }
// adds a sign-in method to the signed-in account. If it already belongs to another
// account, the reply includes that account's progress and a merge token: the browser
// merges the progress, saves it, then calls /account/merge to finish.
app.http('accountLink', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'account/link',
  handler: route('accountLink', async (request, context) => {
    const user = await requireUser(request)
    const body = await readJson<{ method?: unknown; email?: unknown; code?: unknown; idToken?: unknown; nonce?: unknown }>(request)
    let claims: SignInClaims
    if (body.method === 'email') {
      const email = normalizeEmail(body.email)
      await consumeEmailCode(email, body.code)
      claims = { provider: 'email', identityId: `email:${email}`, email, label: email }
    } else if (body.method === 'microsoft' || body.method === 'google') {
      const idToken = typeof body.idToken === 'string' ? body.idToken : ''
      const nonce = typeof body.nonce === 'string' ? body.nonce : ''
      if (!idToken || idToken.length > 16_000) throw new HttpError(400, 'Missing sign-in token')
      const verified = body.method === 'google' ? await verifyGoogle(idToken, nonce) : await verifyMicrosoft(idToken, nonce)
      claims = { provider: body.method, ...verified }
    } else throw new HttpError(400, 'Unknown sign-in method')

    const result = await linkToUser(user, claims)
    context.log(`funnel link_${claims.provider}${result.mergeFrom ? '_needs_merge' : ''}`)
    if (!result.mergeFrom) return { status: 200, jsonBody: { user: publicUser(result.user) } }
    const other = await readProgress(result.mergeFrom)
    return { status: 200, jsonBody: { user: publicUser(result.user), merge: { token: result.mergeToken, json: other?.json ?? null } } }
  })
})

// POST /account/merge { token } finishes a link that found another account (see above).
app.http('accountMerge', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'account/merge',
  handler: route('accountMerge', async (request, context) => {
    const user = await requireUser(request)
    const body = await readJson<{ token?: unknown }>(request)
    if (typeof body.token !== 'string') throw new HttpError(400, 'Missing merge token')
    const merged = await absorbAccount(user, body.token)
    context.log('funnel accounts_merged')
    return { status: 200, jsonBody: { user: publicUser(merged) } }
  })
})

// POST /account/identity/remove { id } removes one sign-in method (never the last one).
app.http('accountIdentityRemove', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'account/identity/remove',
  handler: route('accountIdentityRemove', async (request) => {
    const user = await requireUser(request)
    const body = await readJson<{ id?: unknown }>(request)
    if (typeof body.id !== 'string') throw new HttpError(400, 'Missing id')
    return { status: 200, jsonBody: { user: publicUser(await removeIdentity(user, body.id)) } }
  })
})
