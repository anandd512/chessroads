import { app } from '@azure/functions'
import { readJson, route } from '../lib/http'

// POST /event { name } records a step of the sign-in funnel that only the browser sees
// (dialog opened, Microsoft redirect started, cancelled …). Names are allow-listed and
// nothing about the person is stored; the server-side steps are logged by the
// handlers themselves. See backend/README.md for the Application Insights query.
const ALLOWED = new Set([
  'signin_open',
  'email_submit',
  'microsoft_start',
  'microsoft_cancelled',
  'microsoft_admin_blocked',
  'microsoft_failed',
  'signin_prompt_home',
  'signin_prompt_welcome',
  'signin_prompt_whatsnew'
])

app.http('event', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'event',
  handler: route('event', async (request, context) => {
    const body = await readJson<{ name?: unknown }>(request).catch(() => ({ name: undefined }))
    if (typeof body.name === 'string' && ALLOWED.has(body.name)) context.log(`funnel ${body.name}`)
    return { status: 204 }
  })
})
