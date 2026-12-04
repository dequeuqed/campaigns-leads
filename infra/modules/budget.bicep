targetScope = 'subscription'

param name string
param amount int
param contactEmail string

resource budget 'Microsoft.Consumption/budgets@2023-11-01' = {
  name: name
  properties: {
    category: 'Cost'
    amount: amount
    timeGrain: 'Monthly'
    // Matches the budget first created in the portal, so deploys do not reset its period.
    timePeriod: { startDate: '2026-11-01', endDate: '2028-10-31' }
    notifications: {
      actual_GreaterThan_50_Percent: {
        enabled: true
        operator: 'GreaterThan'
        threshold: 50
        thresholdType: 'Actual'
        contactEmails: [ contactEmail ]
        locale: 'en-us'
      }
      actual_GreaterThan_100_Percent: {
        enabled: true
        operator: 'GreaterThan'
        threshold: 100
        thresholdType: 'Actual'
        contactEmails: [ contactEmail ]
        locale: 'en-us'
      }
      forecasted_GreaterThan_100_Percent: {
        enabled: true
        operator: 'GreaterThan'
        threshold: 100
        thresholdType: 'Forecasted'
        contactEmails: [ contactEmail ]
        locale: 'en-us'
      }
    }
  }
}