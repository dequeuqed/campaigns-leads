targetScope = 'resourceGroup'

@description('Environment name, used in resource names and tags.')
@allowed(['dev'])
param env string = 'dev'

@description('GitHub repository allowed to deploy, owner/name.')
@description('GitHub repo as it appears in the OIDC subject claim: owner@ownerId/repo@repoId.')
param githubRepo string = 'dequeuqed@361214441/campaigns-leads@1473109571'

@description('Azure region for all resources. Defaults to the resource group region.')
param location string = resourceGroup().location

@description('Owner tag value.')
param owner string

@description('Full API image reference. CI/CD overrides it with the commit SHA.')
param apiImage string

@description('PostgreSQL administrator login.')
param postgresAdminLogin string = 'campaignsadmin'

@secure()
@description('PostgreSQL administrator password. Passed at deploy time, never committed.')
param postgresAdminPassword string

var project = 'campaigns'
var suffix = take(uniqueString(resourceGroup().id), 6)
var tags = {
  project: project
  env: env
  owner: owner
}

module logs 'modules/log-analytics.bicep' = {
  name: 'logs'
  params: {
    name: 'log-${project}-${env}'
    location: location
    tags: tags
  }
}

module network 'modules/network.bicep' = {
  name: 'network'
  params: {
    name: 'vnet-${project}-${env}'
    location: location
    tags: tags
  }
}

module postgres 'modules/postgres.bicep' = {
  name: 'postgres'
  params: {
    serverName: 'psql-${project}-${env}-${suffix}'
    location: location
    tags: tags
    vnetId: network.outputs.id
    subnetId: network.outputs.dbSubnetId
    administratorLogin: postgresAdminLogin
    administratorPassword: postgresAdminPassword
  }
}

module registry 'modules/container-registry.bicep' = {
  name: 'registry'
  params: {
    name: 'acr${project}${env}${suffix}'
    location: location
    tags: tags
    principalId: identity.outputs.principalId
  }
}

module containerAppsEnv 'modules/container-apps-env.bicep' = {
  name: 'containerAppsEnv'
  params: {
    name: 'cae-${project}-${env}'
    location: location
    tags: tags
    logAnalyticsWorkspaceName: logs.outputs.name
    infrastructureSubnetId: network.outputs.appsSubnetId
  }
}

module identity 'modules/identity.bicep' = {
   name: 'identity' 
   params: {                                     
    name: 'id-${project}-${env}'           
    location: location
    tags: tags
  }
}

module keyVault 'modules/key-vault.bicep' = {
  name: 'key-vault'
  params: {
    name: 'kv-${project}-${env}-${suffix}'
    location: location
    tags: tags
    principalId: identity.outputs.principalId
    databaseUrl: 'postgresql://${postgresAdminLogin}:${uriComponent(postgresAdminPassword)}@${postgres.outputs.fqdn}:5432/${postgres.outputs.databaseName}?sslmode=require'
  }
}

module api 'modules/container-app.bicep' = {
  name: 'api'
  params: {
    name: 'ca-${project}-api-${env}'   
    location: location
    tags: tags
    environmentId: containerAppsEnv.outputs.id
    identityId: identity.outputs.identityId       
    registryServer: registry.outputs.loginServer
    image: apiImage
    databaseUrlSecretUri: keyVault.outputs.databaseUrlSecretUri
  }
}

module deployIdentity 'modules/deploy-identity.bicep' = {
  name: 'deploy-identity'
  params: {
    name: 'id-${project}-deploy-${env}'
    location: location
    tags: tags
    githubRepo: githubRepo
    githubEnvironment: env
    registryName: 'acr${project}${env}${suffix}'
    containerAppName: api.outputs.name
  }
}

output apiUrl string = 'https://${api.outputs.fqdn}'
output registryLoginServer string = registry.outputs.loginServer
output containerAppsEnvironmentId string = containerAppsEnv.outputs.id
output postgresHost string = postgres.outputs.fqdn
output postgresDatabase string = postgres.outputs.databaseName
output deployClientId string = deployIdentity.outputs.clientId
output deployPrincipalId string = deployIdentity.outputs.principalId