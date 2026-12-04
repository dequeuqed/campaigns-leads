using 'main.bicep'

param env = 'dev'
param owner = 'ivan'

param postgresAdminPassword = readEnvironmentVariable('PG_ADMIN_PASSWORD')
// The deploy workflow owns the image tag. Pass the image that is running now
// (see infra/RUNBOOK.md), so an infra deploy never rolls the API back.
param apiImage = readEnvironmentVariable('API_IMAGE')
param alertEmail = readEnvironmentVariable('ALERT_EMAIL')
param monthlyBudget = 150