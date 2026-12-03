# apps-trn: Campaigns & Leads

Practice project: an internal tool for a global sales and marketing team to run campaigns, collect leads and track campaign performance. NestJS API + React client + PostgreSQL, deployed to Azure.

| Folder    | What     | Stack                                        |
| --------- | -------- | -------------------------------------------- |
| `server/` | REST API | NestJS 12 (ESM), TypeORM, PostgreSQL, Vitest |
| `client/` | Web UI   | React 19, Vite, TypeScript                   |

## Run locally

Requirements: Node 22+, Docker Desktop.

```bash
cp server/.env.example server/.env         # API on the host: DATABASE_URL to localhost:55432
cp server/.env.test.example server/.env.test   # e2e tests: the separate app_test database
```

**Everything in Docker** (API on http://localhost:3000, client on http://localhost:5173):

```bash
docker compose up --build --watch
```

Edits are synced into the containers and reload on their own. A change to `package.json` or the lockfile rebuilds that image, so dependencies are never stale. Stop with Ctrl+C.

**Only the database in Docker**, API and client on the host (fastest, works with the debugger):

```bash
docker compose up -d db
cd server && npm install && npm run start:dev
cd client && npm install && npm run dev     # in another terminal; proxies /api to :3000
```

If `GET /api/health/ready` returns 200 with `"status":"ok"`, everything is wired up. `GET /api/health/live` only says the process is running and never touches the database.

### Where each connection string comes from

| Who connects                | Address           | Set in                                   |
| --------------------------- | ----------------- | ---------------------------------------- |
| `server` container          | `db:5432`         | `docker-compose.yml`, from `POSTGRES_*`  |
| API, migrations on the host | `localhost:55432` | `server/.env`                            |
| e2e tests                   | `localhost:55432` | `server/.env.test` (database `app_test`) |

The host port is `POSTGRES_PORT` (55432 by default, so a local Postgres on 5432 doesn't get in the way). Inside the Compose network Postgres always listens on 5432.

### Tests

`npm run test:e2e` builds the API, applies the migrations to `app_test` and runs the e2e tests, so they never touch your `app_db` data. The database is created on the first start of a fresh volume (`docker/postgres/init`). On an older volume, create it once: `docker compose exec db createdb -U app_user app_test`.

## Scripts

| Where  | Command                           | What it does                    |
| ------ | --------------------------------- | ------------------------------- |
| server | `npm run start:dev`               | API with watch mode             |
| server | `npm test`                        | Unit tests (Vitest)             |
| server | `npm run test:e2e`                | Migrate `app_test`, e2e tests   |
| server | `npm run lint`                    | oxlint (type-aware)             |
| server | `npm run format` / `format:check` | Prettier write / check          |
| server | `npm run build`                   | Compile to `dist/`              |
| client | `npm run dev`                     | Vite dev server                 |
| client | `npm run lint`                    | ESLint                          |
| client | `npm run build`                   | Type-check and production build |

## Workflow

- Every change starts from a Jira ticket (project key `CL`).
- Branch from `dev`: `feature/CL-12-short-name`, `fix/CL-34-...`, `chore/CL-56-...`.
- Commits and PR titles start with the Jira key: `CL-12: add lead import endpoint`.
- Open a PR into `dev` using the template. CI (lint, tests, build) must be green and the PR reviewed before merge.
- Squash merge, then delete the branch. Every merge into `dev` is deployed to the Azure dev environment (`.github/workflows/deploy.yml`); `main` is kept for a future production environment.
- Never commit `.env` files or secrets. If a secret leaks, rotate it immediately.

## Azure resources

All resources live in one resource group per environment and are created from Bicep (`infra/`).

- **Subscription:** Azure subscription 1 (free trial)
- **Region:** West Europe (`westeurope`): all services we need are available there
- **Resource group:** `rg-campaigns-<env>`, e.g. `rg-campaigns-dev`
- **Tags on every resource:** `project=campaigns`, `env=<env>`, `owner=<name>`
- **Budget:** `budget-campaigns-dev`, €5/month, email alerts at 50% and 100% actual and 100% forecasted

### Naming convention

Pattern: `<type>-campaigns-<env>`

| Resource                   | Type prefix | Example                     |
| -------------------------- | ----------- | --------------------------- |
| Resource group             | `rg`        | `rg-campaigns-dev`          |
| Container Apps environment | `cae`       | `cae-campaigns-dev`         |
| Container App (API)        | `ca`        | `ca-campaigns-api-dev`      |
| Log Analytics workspace    | `log`       | `log-campaigns-dev`         |
| Application Insights       | `appi`      | `appi-campaigns-dev`        |
| PostgreSQL Flexible Server | `psql`      | `psql-campaigns-dev`        |
| Virtual network            | `vnet`      | `vnet-campaigns-dev`        |
| Key Vault                  | `kv`        | `kv-campaigns-dev-<suffix>` |
| Container registry         | `acr`       | `acrcampaignsdev<suffix>`   |

Exceptions:

- **Container registry** names allow only letters and numbers (no hyphens) and must be globally unique.
- **Key Vault** names must be globally unique and at most 24 characters.
- `<suffix>` is a short random string (e.g. from `uniqueString(resourceGroup().id)` in Bicep) to keep names unique.
