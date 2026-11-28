# chessroads backend

Azure Functions backend for chessroads' optional accounts. It provides passwordless sign-in (Microsoft, or a one-time code sent by email; Google is supported but switched off) and keeps each user's progress so it syncs across devices. The site itself is still a static page on GitHub Pages. With no backend configured, the page hides every account feature and works exactly as before.

It is built the same way as the Artha sync backend: Cosmos DB serverless and a Consumption Functions plan (both inside Azure's free allowances at this scale), Blob Storage, Key Vault for secrets, and Azure Communication Services Email using its free Azure Managed Domain.

## How sign-in works

| Method | Flow |
|---|---|
| **Email** | `POST /api/auth/email/start` emails a 6-digit code. `POST /api/auth/email/verify` exchanges it for a session. The first successful sign-in creates the account. There are no passwords. |
| **Google / Microsoft** | The page redirects to the provider with `response_type=id_token`, a random `state` and a `nonce`. The provider sends the browser back with a signed ID token. `POST /api/auth/oidc` checks the token's signature against the provider's published keys, plus the audience (our client ID), the issuer, that it was issued in the last 10 minutes, and the nonce. No client secret exists anywhere. |

All three methods give the same thing: a session token (HS256, 90 days). The page stores it in `localStorage` and sends it as `Authorization: Bearer …`. `GET /api/me` returns a fresh token each time, so people who use the app regularly stay signed in.

**Linking accounts.** Users are found by *identity* documents: `email:<address>`, `google:<sub>`, `microsoft:<tenant>:<oid>`. Signing in with Google as `alice@example.com` therefore reaches the same account, and the same progress, as an emailed code to `alice@example.com`. An address is only used for linking when it is proven:

- **Email:** the code proves it.
- **Google:** only when the token has `email_verified: true`.
- **Microsoft:** always for personal accounts. For work and school accounts, only when the optional `xms_edov` claim is true, because organisations can set unverified addresses. Without it, the Microsoft account still works but isn't linked by email.

**Abuse limits on email codes:**

- Each address can get one code every 30 seconds and at most 5 per hour.
- A code expires after 10 minutes and works once.
- 5 wrong guesses discard the code.
- Codes are stored only as an HMAC.
- The start endpoint answers the same way for every address, so it reveals nothing about which addresses have accounts.

## Endpoints

| Method and route | Auth | Purpose |
|---|---|---|
| `GET /api/auth/config` | none | Which sign-in methods are configured, plus the public client IDs |
| `POST /api/auth/email/start` | none | `{ email }`: send a code |
| `POST /api/auth/email/verify` | none | `{ email, code }`: returns `{ token, user }` |
| `POST /api/auth/oidc` | none | `{ provider: 'google' \| 'microsoft', idToken, nonce }`: returns `{ token, user }` |
| `GET /api/me` | session | `{ user, token }` with a refreshed token |
| `GET /api/progress` | session | `{ json, etag }`; `json` is `null` before the first save |
| `PUT /api/progress` | session | `{ json, etag }`: saves only if `etag` matches the stored version. Returns `409` if another device saved in between; the page then fetches, merges with its own `mergeState`, and retries |
| `DELETE /api/account` | session | Deletes the user, their identities and their progress |

## Data

- **Cosmos DB**, database `chessroads`. Every access is a point read or write by id.
  - `users` (`/id`): `{ id, email?, name?, providers[], identityIds[], createdAt, lastSignInAt }`
  - `identities` (`/id`): `{ id: 'email:…' | 'google:…' | 'microsoft:…', userId, createdAt }`
  - `codes` (`/id` = email): pending sign-in codes plus rate-limit counters. TTL is enabled on the container, so Cosmos deletes each record an hour after its last write.
- **Blob Storage**, container `progress`: one `<userId>.json` per user, holding the same JSON the page keeps in `localStorage`. Writes use ETag conditions, so two devices never overwrite each other's work. Blobs are used rather than Cosmos because a progress file is about 100–500 KB and saved every few seconds during a session; Cosmos bills by document size, Blob Storage by operation.

## Local development

1. Install [Azure Functions Core Tools v4](https://learn.microsoft.com/azure/azure-functions/functions-run-local) and [Azurite](https://learn.microsoft.com/azure/storage/common/storage-use-azurite).
2. Run `npm install`.
3. Copy `local.settings.json.example` to `local.settings.json` and fill in `COSMOS_CONNECTION_STRING`, `SESSION_SIGNING_KEY` (`openssl rand -base64 32`), and whichever sign-in methods you want to try. Set `DEV_LOG_CODES` to `true` to log email codes to the console instead of sending them; then `ACS_CONNECTION_STRING` and `ACS_SENDER_ADDRESS` only need placeholder values.
4. Run `npm start`. It builds, then runs `func start` on `http://localhost:7071` with CORS allowed for `http://localhost:8000`.
5. Serve the site on port 8000 (`python -m http.server 8000` in the repo root). In the browser console run `localStorage.setItem('chessroads_api','http://localhost:7071/api')`, then reload. Run `localStorage.removeItem('chessroads_api')` to go back.

## Deploying to Azure

Prerequisites: `az login`, Functions Core Tools v4, and `az extension add --name communication --yes`.

```bash
# 1. Resource group
az group create --name chessroads-rg --location centralindia

# 2. Everything else. namePrefix must be globally unique-ish (storage, Cosmos and Key Vault names are global).
#    Pass the client IDs now if you have them (steps 5–6), or set them later as app settings.
az deployment group create --resource-group chessroads-rg --template-file infra/main.bicep \
  --parameters namePrefix=chessroadsad googleClientId=<id> microsoftClientId=<id>

# 3. Secrets. The vault uses RBAC, so first grant yourself "Key Vault Secrets Officer" on it (allow a minute to apply).
az role assignment create --role "Key Vault Secrets Officer" --assignee-object-id $(az ad signed-in-user show --query id -o tsv)   --assignee-principal-type User --scope $(az keyvault show --name chessroadsad-kv --query id -o tsv)
COSMOS_CONN=$(az cosmosdb keys list --name chessroadsad-cosmos --resource-group chessroads-rg --type connection-strings --query "connectionStrings[0].connectionString" -o tsv)
ACS_CONN=$(az communication list-key --name chessroadsad-acs --resource-group chessroads-rg --query primaryConnectionString -o tsv)
az keyvault secret set --vault-name chessroadsad-kv --name cosmos-connection-string --value "$COSMOS_CONN"
az keyvault secret set --vault-name chessroadsad-kv --name acs-connection-string --value "$ACS_CONN"
az keyvault secret set --vault-name chessroadsad-kv --name session-signing-key --value "$(openssl rand -base64 32)"

# 4. Email sender. Only known once the managed domain has provisioned (a few minutes).
DOMAIN=$(az deployment group show --resource-group chessroads-rg --name main --query properties.outputs.emailDomainMailFromSenderDomain.value -o tsv)
az functionapp config appsettings set --name chessroadsad-func --resource-group chessroads-rg --settings "ACS_SENDER_ADDRESS=DoNotReply@$DOMAIN"

# 5. Code
npm run build
func azure functionapp publish chessroadsad-func --typescript
```

Then point the site at the API: set `API_DEFAULT` near the top of the account-and-sync section of `index.html` to the `apiBaseUrl` deployment output (`https://chessroadsad-func.azurewebsites.net/api`), and push.

> **Node version:** the Linux Consumption plan (Y1) only gets language versions released before its September 2028 retirement was announced. Node 22 works there. Node 24 and later show up in `az functionapp list-runtimes` but the host never starts on Y1 (every request returns 503 and nothing reaches Application Insights). Moving to Node 24+ means moving to the Flex Consumption plan first.

> **Gotcha (same as Artha):** `siteConfig.appSettings` in `main.bicep` *replaces* every app setting each time step 2 runs, wiping `ACS_SENDER_ADDRESS` and the package reference that `func … publish` set. If you re-run step 2, run steps 4 and 5 again straight after.

### Google client ID (optional, not enabled)

The live deployment doesn't use Google sign-in. The button stays hidden while `GOOGLE_CLIENT_ID` is empty. To turn it on:


1. Go to [Google Cloud Console](https://console.cloud.google.com/apis/credentials), then **Create credentials › OAuth client ID › Web application**.
2. Under **Authorized JavaScript origins**, add `https://anandd512.github.io` and `http://localhost:8000`.
3. Under **Authorized redirect URIs**, add `https://anandd512.github.io/chessroads/` and `http://localhost:8000/`. They must match exactly, including the trailing slash.
4. On the **OAuth consent screen**, set the app name, choose the scopes `openid`, `email` and `profile`, and publish the app so anyone can sign in.
5. Use the **Client ID** as `googleClientId` / `GOOGLE_CLIENT_ID`. The client secret is not used.

### Microsoft client ID

1. Go to [Entra admin center › App registrations › New registration](https://entra.microsoft.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade).
2. Under **Supported account types**, choose *Accounts in any organizational directory and personal Microsoft accounts*.
3. Under **Authentication**, choose **Add a platform › Web**. Add the redirect URIs `https://anandd512.github.io/chessroads/` and `http://localhost:8000/`, and tick **ID tokens (used for implicit and hybrid flows)**.
4. Optional: to link work and school accounts by email, go to **Token configuration › Add optional claim › ID** and add `email` and `xms_edov`.
5. Use the **Application (client) ID** as `microsoftClientId` / `MICROSOFT_CLIENT_ID`. No secret is needed.

### Live deployment

| | |
|---|---|
| Resource group | `chessroads-rg` (Central India) |
| API | `https://chessroadsad-func.azurewebsites.net/api` (Node 22, Linux Consumption) |
| Microsoft app registration | `chessroads`, client ID `1cbf15f9-5411-48bd-b5fc-f35349b32915`, personal and work/school accounts, with the `email` and `xms_edov` optional claims |
| Email sender | `DoNotReply@53162552-480a-4b16-8769-9d6b36b012f6.azurecomm.net` |
| Google | Not enabled |

### Cost

At this scale, Cosmos DB serverless, the Functions Consumption plan and Blob Storage are effectively free. Each sign-in email costs a fraction of a cent through ACS. Application Insights is the line item to watch if verbose logging stays on.

## Not here yet

- Rate limiting by IP address. The limits are per email address only.
- A custom email domain. Codes come from `DoNotReply@<guid>.azurecomm.net`, which some spam filters treat with suspicion. Adding a custom domain to the email service fixes this.
