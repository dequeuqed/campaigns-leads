param name string
param location string
param tags object
param environmentId string         
param identityId string            
param registryServer string       
param image string                
param databaseUrlSecretUri string 
param appInsightsConnectionString string
param identityClientId string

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

      activeRevisionsMode: 'Single'
    }
    template: {
      containers: [ {
        name: 'api'
        image: image
        resources: { cpu: json('0.5'), memory: '1Gi' }
        env: [
          { name: 'DATABASE_URL', secretRef: 'database-url' }
          { name: 'APPLICATIONINSIGHTS_CONNECTION_STRING', value: appInsightsConnectionString }
          { name: 'AZURE_CLIENT_ID', value: identityClientId }
          { name: 'OTEL_SERVICE_NAME', value: 'campaigns-api' }
          { name: 'APPLICATIONINSIGHTS_STATSBEAT_DISABLED', value: 'true' }
        ]
        probes: [
          {
            type: 'Startup'
            httpGet: {
              path: '/api/health/live'
              port: 3000
            }
            initialDelaySeconds: 5
            periodSeconds: 5
            failureThreshold: 12
          }
          {
            type: 'Liveness'
            httpGet: {
              path: '/api/health/live'
              port: 3000
            }
            initialDelaySeconds: 10
            periodSeconds: 10
            failureThreshold: 3
          }
          {
            type: 'Readiness'
            httpGet: {
              path: '/api/health/ready'
              port: 3000
            }
            initialDelaySeconds: 5
            timeoutSeconds: 3
            periodSeconds: 5
            failureThreshold: 3
          }
        ]
      }]
      scale: {
        minReplicas: 0
        maxReplicas: 2
        rules: [
          {
            name: 'http-scaling-rule'
            http: {
              metadata: {
                concurrentRequests: '50'
              }
            }
          }
        ]
      }
    }
  }
}

output name string = app.name
output fqdn string = app.properties.configuration.ingress.fqdn
output id string = app.id