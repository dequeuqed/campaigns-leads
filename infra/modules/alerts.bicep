param location string
param tags object
param env string

@description('Receives alert emails. Comes from an environment variable because the repo is public.')
param alertEmail string

param appInsightsId string
param containerAppId string

resource actionGroup 'Microsoft.Insights/actionGroups@2023-01-01' = {
  name: 'ag-campaigns-${env}'
  location: 'global'
  tags: tags
  properties: {
    groupShortName: 'campaigns${env}'
    enabled: true
    emailReceivers: [
      { name: 'owner-email', emailAddress: alertEmail, useCommonAlertSchema: true }
    ]
  }
}

resource apiServerErrors 'Microsoft.Insights/scheduledQueryRules@2023-12-01' = {
  name: 'alert-api-5xx-${env}'
  location: location
  tags: tags
  properties: {
    displayName: 'API: more than 5 server errors in 5 minutes'
    severity: 1
    enabled: true
    scopes: [ appInsightsId ]
    evaluationFrequency: 'PT5M'
    windowSize: 'PT5M'
    criteria: {
      allOf: [
        {
          query: 'requests | where toint(resultCode) >= 500'
          // itemCount restores the real number of requests when telemetry is sampled.
          metricMeasureColumn: 'itemCount'
          timeAggregation: 'Total'
          operator: 'GreaterThan'
          threshold: 5
          failingPeriods: { numberOfEvaluationPeriods: 1, minFailingPeriodsToAlert: 1 }
        }
      ]
    }
    autoMitigate: true
    actions: { actionGroups: [ actionGroup.id ] }
  }
}

// Catches 5xx from the ingress even when the API is down and records no telemetry.
resource ingressServerErrors 'Microsoft.Insights/metricAlerts@2018-03-01' = {
  name: 'alert-ingress-5xx-${env}'
  location: 'global'
  tags: tags
  properties: {
    severity: 1
    enabled: true
    scopes: [ containerAppId ]
    evaluationFrequency: 'PT1M'
    windowSize: 'PT5M'
    criteria: {
      'odata.type': 'Microsoft.Azure.Monitor.SingleResourceMultipleMetricCriteria'
      allOf: [
        {
          criterionType: 'StaticThresholdCriterion'
          name: 'server-errors'
          metricNamespace: 'Microsoft.App/containerApps'
          metricName: 'Requests'
          dimensions: [ { name: 'statusCodeCategory', operator: 'Include', values: [ '5xx' ] } ]
          timeAggregation: 'Total'
          operator: 'GreaterThan'
          threshold: 5
        }
      ]
    }
    autoMitigate: true
    actions: [ { actionGroupId: actionGroup.id } ]
  }
}