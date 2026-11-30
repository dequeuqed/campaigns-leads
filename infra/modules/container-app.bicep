param name string
param location string
param tags object
param environmentId string         
param identityId string            
param registryServer string       
param image string                
param databaseUrlSecretUri string 

resource app 'Microsoft.App/containerApps@2024-03-01' = {
  name: name
  location: location
  tags: tags

  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: { '${identityId}': {} }
  }

  properties: {
    managedEnvironmentId: environmentId
    configuration: {
      ingress: { external: true, targetPort: 3000 }

      registries: [ { server: registryServer, identity: identityId } ]

      secrets: [ { name: 'database-url', keyVaultUrl: databaseUrlSecretUri, identity: identityId } ]
    }
    template: {
      containers: [ {
        name: 'api'
        image: image
        resources: { cpu: json('0.5'), memory: '1Gi' }
        env: [ { name: 'DATABASE_URL', secretRef: 'database-url' } ]
      } ]
      scale: { minReplicas: 0, maxReplicas: 1 }
    }
  }
}

output name string = app.name
output fqdn string = app.properties.configuration.ingress.fqdn