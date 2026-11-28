# chessroads backend

Azure Functions backend for chessroads' optional accounts. It provides passwordless sign-in (Microsoft, or a one-time code sent by email; Google is supported but switched off) and keeps each user's progress so it syncs across devices. The site itself is still a static page on GitHub Pages. With no backend configured, the page hides every account feature and works exactly as before.

It runs on Cosmos DB serverless and a Flex Consumption Functions plan (Node 24), both inside Azure's free allowances at this scale. It also uses Blob Storage, Key Vault for secrets, and Azure Communication Services (ACS) Email on its free Azure Managed Domain.

## How sign-in works

| Method | Flow |
|---|---|
| **Email** | `POST /api/auth/email/start` emails a 6-digit code. `POST /api/auth/email/verify` exchanges it for a session. The first successful sign-in creates the account. There are no passwords. |
| **Microsoft** (and Google, if switched on) | The page redirects to the provider with `response_type=id_token`, a random `state` and a `nonce`. The provider sends the browser back with a signed ID token. `POST /api/auth/oidc` checks the token's signature against the provider's published keys, plus the audience (our client ID), the issuer, that it was issued in the last 10 minutes, and the nonce. No client secret exists anywhere. |

Every method gives the same thing: a session token (HS256, 90 days). The page stores it in `localStorage` and sends it as `Authorization: Bearer …`. `GET /api/me` returns a fresh token each time, so people who use the app regularly stay signed in.

**Linking accounts.** Users are found by *identity* documents: `email:<address>`, `google:<sub>`, `microsoft:<tenant>:<oid>`. Signing in with Microsoft as `alice@outlook.com` therefore reaches the same account, and the same progress, as an emailed code to `alice@outlook.com`. An address is only used for linking when it is proven:

- **Email:** the code proves it.
- **Google:** only when the token has `email_verified: true`.
- **Microsoft:** always for personal accounts. For work and school accounts, only when the optional `xms_edov` claim is true, because organisations can set unverified addresses. Without it, the Microsoft account still works but isn't linked by email.

**Adding and removing sign-in methods.** A signed-in person can add another email address or Microsoft account (`/api/account/link…`) and remove any method except the last one. If the added method already has its own chessroads account, the reply includes that account's progress and a 15-minute merge token. The page merges the progress and saves it, then calls `/api/account/merge`, which moves the other account's identities over and deletes it. So nothing is deleted before its progress is safely saved.

**Abuse limits on email codes** (`src/lib/emailCodes.ts`):

- Each address can get one code every 30 seconds and at most 5 per hour.
- Each IP address can request at most 6 codes per hour (`EMAIL_IP_HOURLY_LIMIT`), across all addresses. IP addresses are stored only as an HMAC.
- A code expires after 10 minutes and works once. 5 wrong guesses discard it.
- Codes are stored only as an HMAC.
- If ACS refuses or fails to send (for example, the managed domain's hourly cap), the person sees "try again in a few minutes, or sign in with Microsoft". Nothing is counted against their limits.
- The start endpoint answers the same way for every address, so it reveals nothing about which addresses have accounts.

## Endpoints

| Method and route | Auth | Purpose |
|---|---|---|
| `GET /api/auth/config` | none | Which sign-in methods are configured, plus the public client IDs |
| `POST /api/auth/email/start` | none | `{ email }`: send a code |
| `POST /api/auth/email/verify` | none | `{ email, code }`: returns `{ token, user }`. Failures carry `reason`: `wrong`, `too_many` or `expired` |
| `POST /api/auth/oidc` | none | `{ provider: 'google' \| 'microsoft', idToken, nonce }`: returns `{ token, user }` |
| `GET /api/me` | session | `{ user, token }` with a refreshed token. `user.identities` lists the sign-in methods |
| `GET /api/progress` | session | `{ json, etag }`; `json` is `null` before the first save |
| `PUT /api/progress` | session | `{ json, etag }`: saves only if `etag` matches the stored version. Returns `409` if another device saved in between; the page then fetches, merges with its own `mergeState`, and retries |
| `POST /api/account/link/email/start` | session | `{ email }`: send a code to an address you want to add |
| `POST /api/account/link` | session | `{ method: 'email', email, code }` or `{ method: 'microsoft', idToken, nonce }`: add a sign-in method; may return `merge: { token, json }` |
| `POST /api/account/merge` | session | `{ token }`: finish merging another account into this one |
| `POST /api/account/identity/remove` | session | `{ id }`: remove a sign-in method (never the last one) |
| `GET /api/account/export` | session | Everything stored about the account, as JSON |
| `DELETE /api/account` | session | Deletes the user, their identities and their progress |
| `POST /api/event` | none | `{ name }`: one allow-listed sign-in funnel step seen only by the browser (see below) |

## Data

- **Cosmos DB**, database `chessroads`. Every access is a point read or write by id.
  - `users` (`/id`): `{ id, email?, name?, providers[], identityIds[], identityLabels{}, createdAt, lastSignInAt }`
  - `identities` (`/id`): `{ id: 'email:…' | 'google:…' | 'microsoft:…', userId, createdAt }`
  - `codes` (`/id`): pending codes and rate-limit counters, keyed by email address, plus `ip:<hmac>` counters. TTL is on, so Cosmos deletes each record an hour after its last write.
- **Blob Storage**, container `progress`: one `<userId>.json` per user, holding the same JSON the page keeps in `localStorage`. Writes use ETag conditions, so two devices never overwrite each other's work. Container `app-package` holds Flex Consumption's code packages.

What's stored, and for how long, is explained to users in [privacy.html](../privacy.html). Keep that page in step with any change here.

## Sign-in funnel

The server logs `funnel email_code_sent`, `funnel email_send_failed status=…`, `funnel email_signed_in`, `funnel microsoft_signed_in`, `funnel link_*`, `funnel accounts_merged` and `funnel account_deleted`. The page reports the steps only it can see through `/api/event`: `signin_open`, `email_submit`, `microsoft_start`, `microsoft_cancelled`, `microsoft_admin_blocked`, `microsoft_failed` and `signin_prompt_home|welcome|whatsnew`. Nothing identifies the person. In Application Insights (`chessroadsad-ai`), run:

```kusto
traces
| where message startswith "funnel "
| extend step = tostring(split(message, " ")[1])
| summarize count() by step, bin(timestamp, 1d)
| order by timestamp desc, count_ desc
```

## Local development

1. Install [Azure Functions Core Tools v4](https://learn.microsoft.com/azure/azure-functions/functions-run-local) and [Azurite](https://learn.microsoft.com/azure/storage/common/storage-use-azurite).
2. Run `npm install`.
3. Copy `local.settings.json.example` to `local.settings.json` and fill in `COSMOS_CONNECTION_STRING`, `SESSION_SIGNING_KEY` (`openssl rand -base64 32`), and whichever sign-in methods you want to try. Set `DEV_LOG_CODES` to `true` to log email codes to the console instead of sending them; then `ACS_CONNECTION_STRING` and `ACS_SENDER_ADDRESS` only need placeholder values.
4. Run `npm start`. It builds, then runs `func start` on `http://localhost:7071` with CORS allowed for `http://localhost:8000`.
5. Serve the site on port 8000 (`python -m http.server 8000` in the repo root). In the browser console run `localStorage.setItem('chessroads_api','http://localhost:7071/api')`, then reload. Run `localStorage.removeItem('chessroads_api')` to go back.

The live API only accepts the GitHub Pages origin, so local pages must use a local backend.

## Deploying to Azure

Prerequisites: `az login`, Functions Core Tools v4, and `az extension add --name communication --yes`.

```bash
# 1. Resource group
az group create --name chessroads-rg --location centralindia

# 2. Everything else. namePrefix must be globally unique-ish (storage, Cosmos and Key Vault names are global).
az deployment group create --resource-group chessroads-rg --template-file infra/main.bicep --parameters namePrefix=chessroadsad

# 3. Secrets (first deploy only). The vault uses RBAC, so first grant yourself "Key Vault Secrets Officer" on it (allow a minute to apply).
az role assignment create --role "Key Vault Secrets Officer" --assignee-object-id $(az ad signed-in-user show --query id -o tsv) \
  --assignee-principal-type User --scope $(az keyvault show --name chessroadsad-kv --query id -o tsv)
COSMOS_CONN=$(az cosmosdb keys list --name chessroadsad-cosmos --resource-group chessroads-rg --type connection-strings --query "connectionStrings[0].connectionString" -o tsv)
ACS_CONN=$(az communication list-key --name chessroadsad-acs --resource-group chessroads-rg --query primaryConnectionString -o tsv)
az keyvault secret set --vault-name chessroadsad-kv --name cosmos-connection-string --value "$COSMOS_CONN"
az keyvault secret set --vault-name chessroadsad-kv --name acs-connection-string --value "$ACS_CONN"
az keyvault secret set --vault-name chessroadsad-kv --name session-signing-key --value "$(openssl rand -base64 32)"

# 4. Code
npm run build
func azure functionapp publish chessroadsad-api --typescript
```

Then point the site at the API: set `API_DEFAULT` near the top of the account-and-sync section of `index.html` to the `apiBaseUrl` deployment output, and push. `connect-src` in the page's Content Security Policy already allows `*.azurewebsites.net`.

Re-running step 2 is safe. The template computes the sender address itself, and Flex Consumption keeps the code package outside the app settings, so nothing that step 4 set is wiped. (The old Linux Consumption app had that problem, and it was limited to Node 22.)

### Microsoft client ID

1. Go to [Entra admin center › App registrations › New registration](https://entra.microsoft.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade).
2. Under **Supported account types**, choose *Accounts in any organizational directory and personal Microsoft accounts*.
3. Under **Authentication**, choose **Add a platform › Web**. Add the redirect URIs `https://anandd512.github.io/chessroads/` and `http://localhost:8000/`, and tick **ID tokens (used for implicit and hybrid flows)**.
4. Under **Token configuration › Add optional claim › ID**, add `email` and `xms_edov`, so work and school accounts with verified addresses link by email.
5. Under **Branding & properties**, add the logo (`icon-192.png`), home page `https://anandd512.github.io/chessroads/`, and privacy and terms URLs `https://anandd512.github.io/chessroads/privacy.html`. The consent screen shows them.
6. Use the **Application (client) ID** as `microsoftClientId` / `MICROSOFT_CLIENT_ID`. No secret is needed.

**Publisher verification** (still to do; needs you). Until it's done, the consent screen marks the app *unverified*. Some organisations then block their users with "Need admin approval", and the page explains that and offers email instead. To verify:

1. Join the Microsoft AI Cloud Partner Program (free) to get a Partner ID.
2. Add a domain you own to the Entra tenant and verify it with a DNS TXT record. Set it as the app's **Publisher domain**. This also replaces the `…onmicrosoft.com` domain shown today.
3. Under **Branding & properties › Publisher verification**, add the Partner ID.

### Custom email domain (recommended; needs DNS access)

The free managed domain sends from `DoNotReply@<guid>.azurecomm.net` (display name "chessroads"). ACS caps it at about 5 emails a minute and 10 an hour across the whole subscription, a cap Artha shares, and Microsoft won't raise it. A verified custom domain starts at 30 a minute and 100 an hour, can be raised, and looks less like spam.

1. In the Azure portal, open **chessroadsad-email › Provision domains › Add domain › Custom domain**, and add a subdomain such as `mail.<your-domain>`. A subdomain keeps your main domain's email records untouched.
2. At your DNS provider, add the TXT record it shows, then click **Verify**. Do the same for the SPF (TXT) and the two DKIM (CNAME) records.
3. On the domain, add a sender username such as `signin` with display name `chessroads`.
4. Under **chessroadsad-acs › Domains**, connect the new domain.
5. Redeploy with `--parameters namePrefix=chessroadsad emailSenderAddress=signin@mail.<your-domain>`.
6. If 100 an hour isn't enough, open an Azure support request of type *Azure Communication Services Email: Sending Limits*.

### Google client ID (optional, not enabled)

The live deployment doesn't use Google sign-in. The button stays hidden while `GOOGLE_CLIENT_ID` is empty. To turn it on:

1. Go to [Google Cloud Console](https://console.cloud.google.com/apis/credentials), then **Create credentials › OAuth client ID › Web application**.
2. Under **Authorized JavaScript origins**, add `https://anandd512.github.io`.
3. Under **Authorized redirect URIs**, add `https://anandd512.github.io/chessroads/`. It must match exactly, including the trailing slash.
4. On the **OAuth consent screen**, set the app name, logo and privacy URL, choose the scopes `openid`, `email` and `profile`, and publish the app.
5. Redeploy with `googleClientId=<id>`. The client secret is not used.

### Live deployment

| | |
|---|---|
| Resource group | `chessroads-rg` (Central India) |
| API | `https://chessroadsad-api.azurewebsites.net/api` (Flex Consumption, Node 24) |
| Old API | `chessroadsad-func` on the `chessroadsad-plan` Linux Consumption plan. The site no longer uses it, and it can be deleted |
| Microsoft app registration | `chessroads`, client ID `1cbf15f9-5411-48bd-b5fc-f35349b32915`. Personal and work/school accounts, `email` and `xms_edov` optional claims, logo, home page, privacy and terms URLs. Publisher not yet verified |
| Email sender | `DoNotReply@53162552-480a-4b16-8769-9d6b36b012f6.azurecomm.net`, display name "chessroads" (managed domain) |
| Google | Not enabled |

### Cost

At this scale, Cosmos DB serverless, Flex Consumption (its free monthly grant) and Blob Storage are effectively free. Each sign-in email costs a fraction of a cent through ACS. Application Insights is the line item to watch if verbose logging stays on.
