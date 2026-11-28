// chessroads backend: passwordless sign-in and progress sync on low-cost Azure services.
// Same building blocks as the Artha backend: Cosmos DB serverless + a Consumption
// Functions plan (both inside Azure's free allowances at this scale), Blob Storage,
// Key Vault for secrets, and Azure Communication Services Email for sign-in codes.
//
// Deploy (see backend/README.md for the full walkthrough):
//   az group create --name chessroads-rg --location <region>
//   az deployment group create --resource-group chessroads-rg --template-file infra/main.bicep --parameters namePrefix=chessroads<initials>

@description('Globally-unique-ish prefix for resource names, lowercase letters and digits, 3-14 characters.')
@minLength(3)
@maxLength(14)
param namePrefix string

@description('Azure region for all resources except the global email/communication services.')
param location string = resourceGroup().location

@description('Web origins allowed to call the API (the site, plus local dev).')
param allowedOrigins array = [
  'https://anandd512.github.io'
  'http://localhost:8000'
  'http://127.0.0.1:8000'
]

@description('Google OAuth client ID (public). Leave empty to hide the Google button.')
param googleClientId string = ''

@description('Microsoft Entra application (client) ID (public). Empty hides the Microsoft button. Default: the live "chessroads" app registration.')
param microsoftClientId string = '1cbf15f9-5411-48bd-b5fc-f35349b32915'

var storageAccountName = toLower('${namePrefix}st')
var emailServiceName = toLower('${namePrefix}-email')
var communicationServiceName = toLower('${namePrefix}-acs')
var cosmosAccountName = toLower('${namePrefix}-cosmos')
var keyVaultName = toLower('${namePrefix}-kv')
var functionAppName = toLower('${namePrefix}-func')
var appInsightsName = toLower('${namePrefix}-ai')
var planName = toLower('${namePrefix}-plan')
var databaseName = 'chessroads'

resource storage 'Microsoft.Storage/storageAccounts@2023-01-01' = {
  name: storageAccountName
  location: location
  sku: { name: 'Standard_LRS' }
  kind: 'StorageV2'
  properties: {
    minimumTlsVersion: 'TLS1_2'
    allowBlobPublicAccess: false
  }
}

resource blobService 'Microsoft.Storage/storageAccounts/blobServices@2023-01-01' = {
  parent: storage
  name: 'default'
}

// One JSON blob per user: progress/<userId>.json (see src/lib/progress.ts).
resource progressContainer 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-01-01' = {
  parent: blobService
  name: 'progress'
  properties: { publicAccess: 'None' }
}

resource cosmos 'Microsoft.DocumentDB/databaseAccounts@2024-05-15' = {
  name: cosmosAccountName
  location: location
  kind: 'GlobalDocumentDB'
  properties: {
    databaseAccountOfferType: 'Standard'
    capabilities: [{ name: 'EnableServerless' }]
    locations: [{ locationName: location, failoverPriority: 0 }]
    consistencyPolicy: { defaultConsistencyLevel: 'Session' }
  }
}

resource cosmosDb 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases@2024-05-15' = {
  parent: cosmos
  name: databaseName
  properties: { resource: { id: databaseName } }
}

resource usersContainer 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers@2024-05-15' = {
  parent: cosmosDb
  name: 'users'
  properties: { resource: { id: 'users', partitionKey: { paths: ['/id'], kind: 'Hash' } } }
}

resource identitiesContainer 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers@2024-05-15' = {
  parent: cosmosDb
  name: 'identities'
  properties: { resource: { id: 'identities', partitionKey: { paths: ['/id'], kind: 'Hash' } } }
}

// Pending sign-in codes. `defaultTtl: -1` turns TTL on without a default; each code
// document sets its own `ttl`, so Cosmos deletes stale codes without a cleanup job.
resource codesContainer 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers@2024-05-15' = {
  parent: cosmosDb
  name: 'codes'
  properties: { resource: { id: 'codes', partitionKey: { paths: ['/id'], kind: 'Hash' }, defaultTtl: -1 } }
}

// Email with the free Azure Managed Domain (DoNotReply@<guid>.azurecomm.net): no domain or DNS needed.
resource emailService 'Microsoft.Communication/emailServices@2023-04-01' = {
  name: emailServiceName
  location: 'global'
  properties: { dataLocation: 'United States' }
}

resource emailDomain 'Microsoft.Communication/emailServices/domains@2023-04-01' = {
  parent: emailService
  name: 'AzureManagedDomain'
  location: 'global'
  properties: { domainManagement: 'AzureManaged' }
}

resource communicationService 'Microsoft.Communication/communicationServices@2023-04-01' = {
  name: communicationServiceName
  location: 'global'
  properties: {
    dataLocation: 'United States'
    linkedDomains: [emailDomain.id]
  }
}

resource keyVault 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: keyVaultName
  location: location
  properties: {
    sku: { family: 'A', name: 'standard' }
    tenantId: subscription().tenantId
    enableRbacAuthorization: true
  }
}

resource appInsights 'Microsoft.Insights/components@2020-02-02' = {
  name: appInsightsName
  location: location
  kind: 'web'
  properties: { Application_Type: 'web' }
}

resource plan 'Microsoft.Web/serverfarms@2023-12-01' = {
  name: planName
  location: location
  sku: { name: 'Y1', tier: 'Dynamic' }
  properties: { reserved: true }
}

resource functionApp 'Microsoft.Web/sites@2023-12-01' = {
  name: functionAppName
  location: location
  kind: 'functionapp,linux'
  identity: { type: 'SystemAssigned' }
  properties: {
    serverFarmId: plan.id
    httpsOnly: true
    reserved: true
    siteConfig: {
      linuxFxVersion: 'Node|22'
      minTlsVersion: '1.2'
      ftpsState: 'Disabled'
      // Platform CORS answers the browser's preflight requests for the static site.
      cors: { allowedOrigins: allowedOrigins, supportCredentials: false }
      appSettings: [
        // A plain connection string on purpose (as in Artha): the publish tools read
        // AzureWebJobsStorage client-side and can't resolve a Key Vault reference.
        // It's the Functions runtime's own storage, not app data.
        {
          name: 'AzureWebJobsStorage'
          value: 'DefaultEndpointsProtocol=https;AccountName=${storage.name};AccountKey=${storage.listKeys().keys[0].value};EndpointSuffix=core.windows.net'
        }
        { name: 'FUNCTIONS_EXTENSION_VERSION', value: '~4' }
        { name: 'FUNCTIONS_WORKER_RUNTIME', value: 'node' }
        { name: 'WEBSITE_NODE_DEFAULT_VERSION', value: '~22' }
        { name: 'SCM_DO_BUILD_DURING_DEPLOYMENT', value: 'true' }
        { name: 'ENABLE_ORYX_BUILD', value: 'true' }
        { name: 'APPLICATIONINSIGHTS_CONNECTION_STRING', value: appInsights.properties.ConnectionString }
        { name: 'COSMOS_DATABASE', value: databaseName }
        // Progress blobs are reached with the managed identity (role assignment below), not a key.
        { name: 'PROGRESS_STORAGE_ACCOUNT_NAME', value: storage.name }
        { name: 'GOOGLE_CLIENT_ID', value: googleClientId }
        { name: 'MICROSOFT_CLIENT_ID', value: microsoftClientId }
        // Only known once the managed email domain has provisioned; set after deploy (README).
        { name: 'ACS_SENDER_ADDRESS', value: '' }
        // Secrets live in Key Vault, filled in after deploy with `az keyvault secret set`.
        { name: 'COSMOS_CONNECTION_STRING', value: '@Microsoft.KeyVault(VaultName=${keyVaultName};SecretName=cosmos-connection-string)' }
        { name: 'SESSION_SIGNING_KEY', value: '@Microsoft.KeyVault(VaultName=${keyVaultName};SecretName=session-signing-key)' }
        { name: 'ACS_CONNECTION_STRING', value: '@Microsoft.KeyVault(VaultName=${keyVaultName};SecretName=acs-connection-string)' }
      ]
    }
  }
}

// Key Vault Secrets User: lets the Function App resolve the Key Vault references above.
resource keyVaultSecretsUserRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(keyVault.id, functionApp.id, 'KeyVaultSecretsUser')
  scope: keyVault
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '4633458b-17de-408a-b874-0445c86b69e6')
    principalId: functionApp.identity.principalId
    principalType: 'ServicePrincipal'
  }
}

// Storage Blob Data Contributor: lets the Function App read and write progress blobs.
resource blobContributorRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(storage.id, functionApp.id, 'StorageBlobDataContributor')
  scope: storage
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', 'ba92f5b4-2d11-453d-a403-e96b0029c9fe')
    principalId: functionApp.identity.principalId
    principalType: 'ServicePrincipal'
  }
}

output functionAppName string = functionApp.name
output apiBaseUrl string = 'https://${functionApp.properties.defaultHostName}/api'
output cosmosAccountName string = cosmos.name
output keyVaultName string = keyVault.name
output storageAccountName string = storage.name
output communicationServiceName string = communicationService.name
output emailDomainMailFromSenderDomain string = emailDomain.properties.mailFromSenderDomain
