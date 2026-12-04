# Runbook: API Container App (dev)

App `ca-campaigns-api-dev` in `rg-campaigns-dev`. Revision mode `Single`, probes on `/api/health/live` (startup, liveness) and `/api/health/ready` (readiness). Images are tagged with the commit SHA in `acrcampaignsdevl77h2a`.

Requires `az login` with rights on the Container App (Owner, or Container Apps Contributor on the app).

```zsh
RG=rg-campaigns-dev
APP=ca-campaigns-api-dev
ACR=acrcampaignsdevl77h2a
FQDN=$(az containerapp show -g $RG -n $APP --query properties.configuration.ingress.fqdn -o tsv)
```

## Deploys

Every push to `dev` (a merged PR) runs `.github/workflows/deploy.yml`: CI, then build and push `campaigns-api:<short-sha>`, run migrations in the job `caj-campaigns-migrate-dev`, update the app, wait for the new revision to be healthy and smoke-test `/api/health/ready`.

- Migrations fail: the app is not updated, the previous revision keeps serving. Fix forward with a new commit.
- The new revision is not healthy or the smoke test fails: the workflow redeploys the image that was running before (step "Roll back to the previous image") and goes red. Check that it worked with step 5 below.
- Run it by hand from GitHub: Actions → Deploy → Run workflow.

## Deploy infrastructure by hand

The deploy workflow owns the image tag, so Bicep takes it from `API_IMAGE`. Always pass the image that is running now, otherwise an infra deploy rolls the API back:

```zsh
# The password the API uses now, read from the database-url secret without printing it.
export PG_ADMIN_PASSWORD=$(az keyvault secret show --vault-name kv-campaigns-dev-l77h2a --name database-url --query value -o tsv | python3 -c 'import sys, urllib.parse as u; print(u.unquote(u.urlsplit(sys.stdin.read().strip()).password or ""), end="")')
export API_IMAGE=$(az containerapp show -g $RG -n $APP --query "properties.template.containers[0].image" -o tsv)
read "ALERT_EMAIL?Email for alerts and the budget: " && export ALERT_EMAIL
az bicep build --file infra/main.bicep --stdout > /dev/null
az deployment group what-if -g $RG -f infra/main.bicep -p infra/main.dev.bicepparam
az deployment group create -g $RG -f infra/main.bicep -p infra/main.dev.bicepparam
```

The password must be the one the server has now: a different value changes the server password and the `database-url` secret. What-if cannot catch this, because Azure does not return the current value of secure parameters. Reading it from Key Vault needs read access to the vault's secrets; otherwise take it from the password manager.

`ALERT_EMAIL` is not committed because the repo is public. Use the address the budget `budget-campaigns-dev` already sends to.

## Monitoring

Telemetry goes to Application Insights `appi-campaigns-dev`, which stores it in `log-campaigns-dev`. Only Entra ID tokens may send (`DisableLocalAuth`): the API sends as `id-campaigns-dev` (role Monitoring Metrics Publisher). It starts in `src/instrumentation.ts` (`node --import`) only when `APPLICATIONINSIGHTS_CONNECTION_STRING` and `AZURE_CLIENT_ID` are set.

- Find one request: take `x-correlation-id` from the response (or `correlationId` from a log line) and search it as the operation ID in Application Insights → Transaction search.
- Saved queries: `infra/queries/*.kql`, run in Application Insights → Logs.
- Probes (`/api/health/*`) are not recorded. Query strings are replaced with `REDACTED`.

Alerts, both to the action group `ag-campaigns-dev` (email):

| Alert | Fires on | Notes |
|---|---|---|
| `alert-api-5xx-dev` | more than 5 requests with 5xx in 5 minutes, from Application Insights | Sees errors the API recorded. Email 5–10 minutes after the errors |
| `alert-ingress-5xx-dev` | more than 5 responses with 5xx in 5 minutes at the Container Apps ingress | Also fires when the API is down and records nothing |

A failing API usually sends both emails.

### Turn telemetry off

If telemetry ever causes trouble, turn it off without a new image (this creates a new revision):

```zsh
az containerapp update -g $RG -n $APP --set-env-vars OTEL_SDK_DISABLED=true
```

The next infra deploy removes the variable again, because Bicep does not set it.

### Test the alerts

`GET /api/debug/error` throws an unhandled error. It exists only while `DEBUG_ERROR_ROUTE=true`, so turn it on just for the test:

```zsh
az containerapp update -g $RG -n $APP --set-env-vars DEBUG_ERROR_ROUTE=true
for i in $(seq 1 8); do curl -s -o /dev/null -w '%{http_code}\n' "https://$FQDN/api/debug/error"; done
az containerapp update -g $RG -n $APP --remove-env-vars DEBUG_ERROR_ROUTE
curl -s -o /dev/null -w '%{http_code}\n' "https://$FQDN/api/debug/error"   # expect 404
```

Both alert emails arrive within about 10 minutes, and "Resolved" emails follow once errors stop.

## Roll back a bad release

The deploy workflow rolls back by itself when the new revision fails its checks. These steps are for a release that passed them but is buggy, or for a rollback the workflow could not finish.

### 1. Decide which case you are in

| The new image                                       | What the platform does                                                                                                               | What you do                                                                       |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| Fails its probes (crashes, missing health endpoint) | Keeps 100% of traffic on the previous revision; the new one restarts after the startup probe gives up (60 s) and never takes traffic | Users are not affected. Roll back anyway, so the app stops retrying the bad image |
| Passes its probes but is buggy (wrong data, 500s)   | Moves all traffic to it                                                                                                              | Roll back now                                                                     |

The `Traffic` column of `revision list` shows the desired split, not the actual one: a revision that is not ready shows `100` while the previous one still serves.

### 2. Find the last good image

```zsh
az containerapp revision list -g $RG -n $APP --all \
  --query "[].{name:name, active:properties.active, health:properties.healthState, running:properties.runningState, traffic:properties.trafficWeight, image:properties.template.containers[0].image, created:properties.createdTime}" -o table
az acr repository show-tags --name $ACR --repository campaigns-api --orderby time_desc -o tsv
```

Pick the newest image that was healthy before the bad release. `git show <sha>` shows what it contains.

### 3. Redeploy the good image (default)

```zsh
az containerapp update -g $RG -n $APP --image $ACR.azurecr.io/campaigns-api:<good-sha>
```

Creates a new revision from the good image; the app template points at it again. Measured on 2026-12-02: **43 s** from the command to the good revision being Healthy with 100% of traffic.

### 4. Or reactivate the previous revision (emergency only)

```zsh
az containerapp revision activate -g $RG -n $APP --revision <previous-revision-name>
```

Works only while that revision is still listed. Measured on 2026-12-02: traffic served by it after **about 55 s**, and the bad revision was deprovisioned. But the app template and `latestRevisionName` still point at the bad image, and `Traffic` shows `0`: the next change to the app (env var, scale, any deploy) creates a revision from the template and brings the bad image back. Follow it with step 3 straight away.

### 5. Verify

```zsh
curl -sS -m 40 -w '  [%{http_code}]\n' "https://$FQDN/api/health/ready"
az containerapp show -g $RG -n $APP --query "{latest:properties.latestRevisionName, image:properties.template.containers[0].image}" -o tsv
az containerapp replica list -g $RG -n $APP --query "[].{name:name, ready:properties.containers[0].ready, restarts:properties.containers[0].restartCount}" -o table
```

Expect `200` with `"database":{"status":"up"}`, the good image in the template, `Ready: True`, `Restarts: 0`. With `minReplicas: 0` the first request after idle takes up to ~40 s (cold start).

### 6. Afterwards

1. Nothing to change in Bicep: infra deploys read the running image (see "Deploy infrastructure by hand"). The next push to `dev` deploys again, so revert or fix the bad commit before merging anything else.
2. Record what happened and the rollback time in a Jira bug, and fix forward from there.

## Database unavailable

Expected behaviour, checked on 2026-12-02 by stopping the PostgreSQL server:

- Readiness answers `503` (system log: `Probe of Readiness failed with status code: 503`), the replica goes `Ready: False` and gets no traffic. Clients see their request held by ingress and then a timeout, for every path, `/api/health/live` included.
- Liveness keeps passing: no restarts, the same replica stays up.
- When the database is back, readiness passes again within seconds and the same replica returns to traffic.

Timeouts are ordered so the app, not the probe timer, decides: connect 2 s (`connectTimeoutMS`) → ping 1.5 s (`withTimeout`) → readiness probe 3 s (`timeoutSeconds`).

```zsh
az containerapp logs show -g $RG -n $APP --type system --tail 30
az postgres flexible-server show -g $RG -n psql-campaigns-dev-l77h2a --query state -o tsv
az postgres flexible-server start -g $RG -n psql-campaigns-dev-l77h2a
```

A stopped server starts by itself after 7 days.
