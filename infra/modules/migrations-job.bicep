param name string
param location string
param tags object
param environmentId string
param identityId string
param registryServer string
param image string
param databaseUrlSecretUri string

// Runs `migration:run` from the API image before a new revision is deployed.
// Same environment (VNet, so it reaches the private PostgreSQL), identity and
// database-url secret as the API.
resource job 'Microsoft.App/jobs@2024-03-01' = {
  name: name
  location: location
  tags: tags

  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: { '${identityId}': {} }
  }

  properties: {
    environmentId: environmentId
    configuration: {
      triggerType: 'Manual'
      manualTriggerConfig: { parallelism: 1, replicaCompletionCount: 1 }
      replicaTimeout: 600
      // A failed migration must stop the deploy, not run again.
      replicaRetryLimit: 0

      registries: [ { server: registryServer, identity: identityId } ]

      secrets: [ { name: 'database-url', keyVaultUrl: databaseUrlSecretUri, identity: identityId } ]
    }
    template: {
      containers: [ {
        name: 'migrate'
        image: image
        command: [ 'node', './node_modules/typeorm/cli.js', '-d', 'dist/database/data-source.js', 'migration:run' ]
        resources: { cpu: json('0.25'), memory: '0.5Gi' }
        env: [ { name: 'DATABASE_URL', secretRef: 'database-url' } ]
      } ]
    }
  }
}

output name string = job.name
