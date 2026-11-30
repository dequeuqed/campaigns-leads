using 'main.bicep'

param env = 'dev'
param owner = 'ivan'

param postgresAdminPassword = readEnvironmentVariable('PG_ADMIN_PASSWORD')
param apiImage = 'acrcampaignsdevl77h2a.azurecr.io/campaigns-api:d00d2b0'