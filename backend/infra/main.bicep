// chessroads backend: passwordless sign-in and progress sync on low-cost Azure services.
// Cosmos DB serverless and a Flex Consumption Functions plan (both inside Azure's free
// allowances at this scale), Blob Storage, Key Vault for secrets, and Azure
// Communication Services Email for sign-in codes.
//
// The API moved from the Linux Consumption plan (retiring September 2028, and limited
// to Node 22, which ends April 2027) to Flex Consumption on Node 24. Re-running this
// template is safe: nothing it sets is changed by publishing code.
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

@description('Web origins allowed to call the API. Local development runs its own backend (npm start), so only the live site is listed.')
param allowedOrigins array = [
  'https://anandd512.github.io'
]

@description('Google OAuth client ID (public). Leave empty to hide the Google button.')
param googleClientId string = ''

@description('Microsoft Entra application (client) ID (public). Empty hides the Microsoft button. Default: the live "chessroads" app registration.')
param microsoftClientId string = '1cbf15f9-5411-48bd-b5fc-f35349b32915'

@description('Sender for code emails. Empty uses the free managed domain (DoNotReply@<guid>.azurecomm.net); set it once a custom domain is verified (see README).')
param emailSenderAddress string = ''

var storageAccountName = toLower('${namePrefix}st')
var emailServiceName = toLower('${namePrefix}-email')
var communicationServiceName = toLower('${namePrefix}-acs')
var cosmosAccountName = toLower('${namePrefix}-cosmos')
var keyVaultName = toLower('${namePrefix}-kv')
var functionAppName = toLower('${namePrefix}-api')
var appInsightsName = toLower('${namePrefix}-ai')
var planName = toLower('${namePrefix}-flex')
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

// Flex Consumption keeps each published code package here.
resource packageContainer 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-01-01' = {
  parent: blobService
  name: 'app-package'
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

// The sender's display name, so code emails arrive from "chessroads" rather than "DoNotReply".
resource senderUsername 'Microsoft.Communication/emailServices/domains/senderUsernames@2023-04-01' = {
  parent: emailDomain
  name: 'donotreply'
  properties: { username: 'DoNotReply', displayName: 'chessroads' }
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

var storageConnection = 'DefaultEndpointsProtocol=https;AccountName=${storage.name};AccountKey=${storage.listKeys().keys[0].value};EndpointSuffix=core.windows.net'

resource plan 'Microsoft.Web/serverfarms@2024-04-01' = {
  name: planName
  location: location
  kind: 'functionapp'
  sku: { name: 'FC1', tier: 'FlexConsumption' }
  properties: { reserved: true }
}

resource functionApp 'Microsoft.Web/sites@2024-04-01' = {
  name: functionAppName
  location: location
  kind: 'functionapp,linux'
  identity: { type: 'SystemAssigned' }
  properties: {
    serverFarmId: plan.id
    httpsOnly: true
    functionAppConfig: {
      deployment: {
        storage: {
          type: 'blobContainer'
          value: '${storage.properties.primaryEndpoints.blob}${packageContainer.name}'
          authentication: { type: 'StorageAccountConnectionString', storageAccountConnectionStringName: 'DEPLOYMENT_STORAGE_CONNECTION_STRING' }
        }
      }
      scaleAndConcurrency: { maximumInstanceCount: 40, instanceMemoryMB: 512 }
      runtime: { name: 'node', version: '24' }
    }
    siteConfig: {
      minTlsVersion: '1.2'
      ftpsState: 'Disabled'
      // Platform CORS answers the browser's preflight requests for the static site.
      cors: { allowedOrigins: allowedOrigins, supportCredentials: false }
      appSettings: [
        // Plain connection strings on purpose (as in Artha): the publish tools read these
        // client-side and can't resolve Key Vault references. They cover the Functions
        // runtime's own storage and the code packages, not app data.
        { name: 'AzureWebJobsStorage', value: storageConnection }
        { name: 'DEPLOYMENT_STORAGE_CONNECTION_STRING', value: storageConnection }
        { name: 'APPLICATIONINSIGHTS_CONNECTION_STRING', value: appInsights.properties.ConnectionString }
        { name: 'COSMOS_DATABASE', value: databaseName }
        // Progress blobs are reached with the managed identity (role assignment below), not a key.
        { name: 'PROGRESS_STORAGE_ACCOUNT_NAME', value: storage.name }
        { name: 'GOOGLE_CLIENT_ID', value: googleClientId }
        { name: 'MICROSOFT_CLIENT_ID', value: microsoftClientId }
        { name: 'ACS_SENDER_ADDRESS', value: empty(emailSenderAddress) ? 'DoNotReply@${emailDomain.properties.mailFromSenderDomain}' : emailSenderAddress }
        // Secrets live in Key Vault, filled in after the first deploy with `az keyvault secret set`.
        { name: 'COSMOS_CONNECTION_STRING', value: '@Microsoft.KeyVault(VaultName=${keyVaultName};SecretName=cosmos-connection-string)' }
        { name: 'SESSION_SIGNING_KEY', value: '@Microsoft.KeyVault(VaultName=${keyVaultName};SecretName=session-signing-key)' }
        { name: 'ACS_CONNECTION_STRING', value: '@Microsoft.KeyVault(VaultName=${keyVaultName};SecretName=acs-connection-string)' }
      ]
    }
  }
  dependsOn: [senderUsername, communicationService]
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
