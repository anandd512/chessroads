import { randomUUID } from 'crypto'
import { HttpRequest } from '@azure/functions'
import { SignJWT, jwtVerify } from 'jose'
import { identitiesContainer, IdentityDoc, isConflict, isNotFound, Provider, readDoc, UserDoc, usersContainer } from './cosmos'
import { HttpError } from './http'
import { requireUserId, signingKey } from './session'
import { deleteProgress } from './progress'

/** The signed-in user, checked against the database (so deleted accounts are rejected). */
export async function requireUser(request: HttpRequest): Promise<UserDoc> {
  const userId = await requireUserId(request)
  const user = await readDoc<UserDoc>(usersContainer(), userId)
  if (!user) throw new HttpError(401, 'This account no longer exists. Please sign in again.')
  return user
}

export interface PublicIdentity {
  id: string
  type: Provider
  label: string
}

export interface PublicUser {
  id: string
  email: string | null
  name: string | null
  providers: Provider[] // sign-in methods available on this account
  identities: PublicIdentity[]
}

const typeOf = (identityId: string): Provider => identityId.split(':')[0] as Provider

function labelFor(u: UserDoc, id: string): string {
  const stored = u.identityLabels?.[id]
  if (stored) return stored
  if (id.startsWith('email:')) return id.slice(6)
  return id.startsWith('microsoft:') ? 'Microsoft account' : 'Google account'
}

export const publicUser = (u: UserDoc): PublicUser => ({
  id: u.id,
  email: u.email ?? null,
  name: u.name ?? null,
  providers: [...new Set(u.identityIds.map(typeOf))],
  identities: u.identityIds.map((id) => ({ id, type: typeOf(id), label: labelFor(u, id) }))
})

export interface SignInClaims {
  provider: Provider
  identityId: string // email:<addr>, google:<sub>, microsoft:<tid>:<oid>
  email?: string // verified address, if any
  name?: string
  label?: string // shown in the account's list of sign-in methods
}

async function createIdentity(id: string, userId: string): Promise<string> {
  const doc: IdentityDoc = { id, userId, createdAt: new Date().toISOString() }
  try {
    await identitiesContainer().items.create(doc)
    return userId
  } catch (err) {
    // Someone (probably a second tab) linked it a moment ago. Use whichever user won.
    if (!isConflict(err)) throw err
    const existing = await readDoc<IdentityDoc>(identitiesContainer(), id)
    return existing?.userId ?? userId
  }
}

function addToUser(user: UserDoc, id: string, label: string | undefined): void {
  if (!user.identityIds.includes(id)) user.identityIds.push(id)
  if (label) user.identityLabels = { ...(user.identityLabels ?? {}), [id]: label }
  const type = typeOf(id)
  if (!user.providers.includes(type)) user.providers.push(type)
}

/**
 * Attaches identities to `user` where they are free (or left behind by a deleted
 * account). Returns the ids of other live accounts that already own one of them.
 */
async function attachIdentities(user: UserDoc, claims: SignInClaims): Promise<string[]> {
  const identities = identitiesContainer()
  const emailId = claims.email ? `email:${claims.email}` : undefined
  const owners = new Set<string>()
  for (const id of [claims.identityId, emailId]) {
    if (!id) continue
    const label = id === claims.identityId ? claims.label : claims.email
    if (user.identityIds.includes(id)) {
      if (label) addToUser(user, id, label)
      continue
    }
    const existing = await readDoc<IdentityDoc>(identities, id)
    if (existing && existing.userId !== user.id) {
      const owner = await readDoc<UserDoc>(usersContainer(), existing.userId)
      if (owner) {
        owners.add(owner.id)
        continue
      }
      await identities.item(id, id).replace({ ...existing, userId: user.id })
    } else if (!existing) {
      const winner = await createIdentity(id, user.id)
      if (winner !== user.id) {
        owners.add(winner)
        continue
      }
    }
    addToUser(user, id, label)
  }
  return [...owners]
}

/**
 * Finds the user for this sign-in, or creates one. Lookup order: the provider identity
 * itself, then the verified email address (so Microsoft and emailed codes for the same
 * address reach the same progress). Missing identity links are added.
 */
export async function signIn(claims: SignInClaims): Promise<UserDoc> {
  const identities = identitiesContainer()
  const emailId = claims.email ? `email:${claims.email}` : undefined

  let userId = (await readDoc<IdentityDoc>(identities, claims.identityId))?.userId
  if (!userId && emailId && emailId !== claims.identityId) userId = (await readDoc<IdentityDoc>(identities, emailId))?.userId

  const now = new Date().toISOString()
  let user = userId ? await readDoc<UserDoc>(usersContainer(), userId) : undefined
  if (!user) {
    // New user (or an identity left behind by a deleted account).
    user = { id: randomUUID(), email: claims.email, name: claims.name, providers: [], identityIds: [], identityLabels: {}, createdAt: now, lastSignInAt: now }
  }

  await attachIdentities(user, claims)
  if (!user.email && claims.email) user.email = claims.email
  if (!user.name && claims.name) user.name = claims.name
  user.lastSignInAt = now
  await usersContainer().items.upsert(user)
  return user
}

// ---- adding sign-in methods to an account you're signed in to ----

const MERGE_AUDIENCE = 'chessroads-merge'

/**
 * Links a verified identity (and its verified email) to `user`. If another account
 * already owns it, nothing moves yet: the caller gets that account's id plus a
 * short-lived merge token, so the browser can fold that account's progress in first
 * and then call absorbAccount().
 */
export async function linkToUser(user: UserDoc, claims: SignInClaims): Promise<{ user: UserDoc; mergeFrom?: string; mergeToken?: string }> {
  const owners = await attachIdentities(user, claims)
  if (!user.email && claims.email) user.email = claims.email
  await usersContainer().items.upsert(user)
  if (!owners.length) return { user }
  const mergeFrom = owners[0]
  const mergeToken = await new SignJWT({ absorb: mergeFrom })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setAudience(MERGE_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(signingKey())
  return { user, mergeFrom, mergeToken }
}

/** Moves every identity of the account named in `mergeToken` onto `user`, then deletes that account. */
export async function absorbAccount(user: UserDoc, mergeToken: string): Promise<UserDoc> {
  let absorb: string
  try {
    const { payload } = await jwtVerify(mergeToken, signingKey(), { audience: MERGE_AUDIENCE, algorithms: ['HS256'] })
    if (payload.sub !== user.id || typeof payload.absorb !== 'string') throw new Error('mismatch')
    absorb = payload.absorb
  } catch {
    throw new HttpError(400, 'That took too long. Try adding the sign-in method again.')
  }
  const other = await readDoc<UserDoc>(usersContainer(), absorb)
  if (!other || other.id === user.id) return user
  for (const id of other.identityIds) {
    const doc = await readDoc<IdentityDoc>(identitiesContainer(), id)
    if (doc && doc.userId === other.id) await identitiesContainer().items.upsert({ ...doc, userId: user.id })
    addToUser(user, id, other.identityLabels?.[id])
  }
  if (!user.email && other.email) user.email = other.email
  if (!user.name && other.name) user.name = other.name
  await usersContainer().items.upsert(user)
  await deleteProgress(other.id)
  await usersContainer().item(other.id, other.id).delete().catch((e) => { if (!isNotFound(e)) throw e })
  return user
}

/** Removes one sign-in method. The last one can't be removed (delete the account instead). */
export async function removeIdentity(user: UserDoc, id: string): Promise<UserDoc> {
  if (!user.identityIds.includes(id)) throw new HttpError(404, 'That sign-in method isn’t on this account')
  if (user.identityIds.length <= 1) throw new HttpError(400, 'This is your only way to sign in, so it can’t be removed. To leave, delete your account instead.')
  await identitiesContainer().item(id, id).delete().catch((e) => { if (!isNotFound(e)) throw e })
  user.identityIds = user.identityIds.filter((x) => x !== id)
  if (user.identityLabels) delete user.identityLabels[id]
  if (id === `email:${user.email}`) user.email = user.identityIds.find((x) => x.startsWith('email:'))?.slice(6)
  user.providers = [...new Set(user.identityIds.map(typeOf))]
  await usersContainer().items.upsert(user)
  return user
}
