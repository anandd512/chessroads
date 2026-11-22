import { app } from '@azure/functions'
import { HttpError, readJson, route } from '../lib/http'
import { requireUserId } from '../lib/session'
import { ProgressConflict, readProgress, writeProgress } from '../lib/progress'
import { requireUser } from '../lib/accounts'

// GET /progress → { json, etag } (json is null when nothing has been saved yet).
app.http('progressGet', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'progress',
  handler: route('progressGet', async (request) => {
    const userId = await requireUserId(request)
    const stored = await readProgress(userId)
    return { status: 200, jsonBody: stored ? { json: stored.json, etag: stored.etag } : { json: null, etag: null } }
  })
})

// PUT /progress { json, etag } → { etag }. `etag` is the version the client last read
// (null if it saw no file). 409 means another device saved in between: fetch, merge, retry.
app.http('progressPut', {
  methods: ['PUT'],
  authLevel: 'anonymous',
  route: 'progress',
  handler: route('progressPut', async (request) => {
    // Checks the account still exists, so a device holding an old session can't
    // recreate progress for a deleted account.
    const user = await requireUser(request)
    const body = await readJson<{ json?: unknown; etag?: unknown }>(request)
    if (typeof body.json !== 'string') throw new HttpError(400, 'json must be a string')
    let parsed: unknown
    try {
      parsed = JSON.parse(body.json)
    } catch {
      throw new HttpError(400, 'json is not valid JSON')
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || !('plan' in parsed || 'puz' in parsed)) {
      throw new HttpError(400, 'That is not chessroads progress')
    }
    const etag = typeof body.etag === 'string' && body.etag ? body.etag : null
    try {
      return { status: 200, jsonBody: { etag: await writeProgress(user.id, body.json, etag) } }
    } catch (err) {
      if (err instanceof ProgressConflict) throw new HttpError(409, 'Progress changed on another device')
      throw err
    }
  })
})
