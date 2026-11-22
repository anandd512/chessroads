import { BlobServiceClient, ContainerClient, RestError } from '@azure/storage-blob'
import { DefaultAzureCredential } from '@azure/identity'

// Each user's progress is one JSON blob, progress/<userId>.json. Blob writes cost the
// same whatever the size, which suits a ~100–500 KB document saved every few seconds
// during a session far better than Cosmos (which bills by document size).
// The path is always built from the session's user id, never from client input.
// In Azure the Function App reaches the account with its managed identity (no key);
// locally PROGRESS_STORAGE_CONNECTION_STRING can point at Azurite.
let container: ContainerClient | null = null
let ensured = false

function getContainer(): ContainerClient {
  if (!container) {
    const conn = process.env.PROGRESS_STORAGE_CONNECTION_STRING
    const account = process.env.PROGRESS_STORAGE_ACCOUNT_NAME
    let service: BlobServiceClient
    if (conn) service = BlobServiceClient.fromConnectionString(conn)
    else if (account) service = new BlobServiceClient(`https://${account}.blob.core.windows.net`, new DefaultAzureCredential())
    else throw new Error('PROGRESS_STORAGE_ACCOUNT_NAME is not configured')
    container = service.getContainerClient('progress')
  }
  return container
}

async function ensureContainer(): Promise<ContainerClient> {
  const c = getContainer()
  if (!ensured) {
    await c.createIfNotExists()
    ensured = true
  }
  return c
}

const blobName = (userId: string): string => `${userId}.json`

export interface StoredProgress {
  json: string
  etag: string
}

export async function readProgress(userId: string): Promise<StoredProgress | null> {
  const blob = (await ensureContainer()).getBlockBlobClient(blobName(userId))
  try {
    const buf = await blob.downloadToBuffer()
    const props = await blob.getProperties()
    return { json: buf.toString('utf8'), etag: props.etag ?? '' }
  } catch (err) {
    if (err instanceof RestError && err.statusCode === 404) return null
    throw err
  }
}

export class ProgressConflict extends Error {}

/**
 * Writes the progress file. `etag` is what the client last read: the write only lands
 * if nobody else has written since (null = "only if there is no file yet"). On a
 * mismatch the client fetches, merges and retries, so two devices never overwrite
 * each other's work.
 */
export async function writeProgress(userId: string, json: string, etag: string | null): Promise<string> {
  const blob = (await ensureContainer()).getBlockBlobClient(blobName(userId))
  try {
    const res = await blob.upload(json, Buffer.byteLength(json), {
      blobHTTPHeaders: { blobContentType: 'application/json' },
      conditions: etag ? { ifMatch: etag } : { ifNoneMatch: '*' }
    })
    return res.etag ?? ''
  } catch (err) {
    if (err instanceof RestError && (err.statusCode === 412 || err.statusCode === 409)) throw new ProgressConflict()
    throw err
  }
}

export async function deleteProgress(userId: string): Promise<void> {
  await (await ensureContainer()).getBlockBlobClient(blobName(userId)).deleteIfExists()
}
