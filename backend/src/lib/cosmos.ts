import { Container, CosmosClient, Database, ItemDefinition } from '@azure/cosmos'

// Cosmos DB (serverless) holds the small, point-read records: users, the sign-in
// identities that map to them, and pending email codes. Every access is a point
// read/write by id (1 RU-ish), never a cross-partition query. The progress file
// itself is larger and lives in Blob Storage instead (see progress.ts).
let client: CosmosClient | null = null
let database: Database | null = null

function getDatabase(): Database {
  if (!database) {
    const connectionString = process.env.COSMOS_CONNECTION_STRING
    if (!connectionString) throw new Error('COSMOS_CONNECTION_STRING is not configured')
    client = new CosmosClient(connectionString)
    database = client.database(process.env.COSMOS_DATABASE ?? 'chessroads')
  }
  return database
}

export const usersContainer = (): Container => getDatabase().container('users')
export const identitiesContainer = (): Container => getDatabase().container('identities')
export const codesContainer = (): Container => getDatabase().container('codes')

export type Provider = 'email' | 'google' | 'microsoft'

export interface UserDoc extends ItemDefinition {
  id: string // user id (uuid), also the partition key
  email?: string // a verified email address, if we have one
  name?: string
  providers: Provider[] // legacy: sign-in methods used; publicUser derives the current list from identityIds
  identityIds: string[] // ids of every IdentityDoc pointing here (so account deletion can remove them)
  identityLabels?: Record<string, string> // what to show for each identity, e.g. the Microsoft account's email or name
  createdAt: string
  lastSignInAt: string
}

/**
 * One document per way of proving who you are, pointing at a user:
 *   email:<address>                 proven by an emailed code, or by Google/Microsoft vouching for the address
 *   google:<sub>                    a Google account
 *   microsoft:<tenant id>:<oid>     a Microsoft personal, work or school account
 * Signing in with Google as alice@example.com therefore lands on the same user as
 * signing in with an emailed code to alice@example.com.
 */
export interface IdentityDoc extends ItemDefinition {
  id: string // partition key
  userId: string
  createdAt: string
}

/** A pending one-time sign-in code (id = the email address). */
export interface CodeDoc extends ItemDefinition {
  id: string
  codeHash: string | null // HMAC of the code; null once used, kept so the rate-limit counters survive
  expiresAt: number // ms epoch
  attempts: number // wrong guesses against the current code
  sends: number // codes sent in the current rate-limit window
  windowStart: number // ms epoch
  lastSentAt: number // ms epoch
  ttl: number // seconds; Cosmos deletes the document this long after its last write
}

export function isNotFound(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: number }).code === 404
}

export function isConflict(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: number }).code === 409
}

export async function readDoc<T extends ItemDefinition>(container: Container, id: string): Promise<T | undefined> {
  try {
    const { resource } = await container.item(id, id).read<T>()
    return resource ?? undefined
  } catch (err) {
    if (isNotFound(err)) return undefined
    throw err
  }
}
