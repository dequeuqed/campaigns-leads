# Campaigns & Leads (CL)

Навчальний full-stack проєкт для підготовки до ролі Full Stack Tools Web Developer у Future Electronics.
Робота йде тікет за тікетом у Jira (проєкт `CL`, сайт Atlassian з cloudId `86ca0ef0-3140-4a7c-b8fa-5f4723cbf53e`).

## Як зі мною працювати

- Відповідай українською, звертайся на «ти».
- Це навчальний проєкт: на тікетах **не роби роботу замість мене**, а допомагай зрозуміти задачу й навчитися розв'язувати такі тікети. Пояснюй «чому», а не лише «що». Якщо я прямо прошу зробити щось за мене, роби.
- Для **кожної** команди пояснюй, що вона робить і які в неї ризики.
- Коли крок потребує команди (наприклад, `what-if`), давай **повну команду**, а не «запусти what-if».
- Не вгадуй значення, які можна перевірити (ID ролей, назви outputs, назви гілок). Спершу перевір в Azure, в коді чи в git.
- Перед деплоєм завжди `what-if` і пояснення його виводу.
- Стек: TypeScript, NestJS, React (Vite), PostgreSQL (TypeORM), Vitest, Bicep, Azure, GitHub Actions. Машина: macOS (zsh), Apple Silicon.

## Структура репо

- `server/` — NestJS API, глобальний префікс `/api`. Міграції TypeORM: `npm run typeorm -- migration:run` (працює зі скомпільованим `dist/database/data-source.js`).
- `client/` — React + Vite.
- `infra/` — Bicep: `main.bicep`, `main.dev.bicepparam`, `modules/*.bicep`.
- `.github/workflows/` — CI і тестовий workflow `azure-login-test.yml` (OIDC).
- Гілки: від `dev`, PR у `dev`. Default-гілка для `workflow_dispatch` — перевір `gh repo view --json defaultBranchRef`.

## Команди

Запускати в `server/` або `client/` (кореневого `package.json` немає). CI: GitHub Actions.

| Де | Lint | Format | Test | Build |
|---|---|---|---|---|
| `server/` | `npm run lint` (oxlint) | `npm run format:check` (Prettier) | `npm test` (Vitest); `npm run test:e2e` (build + міграції в `app_test`, потрібна база з `docker compose up -d db`) | `npm run build` |
| `client/` | `npm run lint` (ESLint) | — | `npm test` (Vitest) | `npm run build` (`tsc -b` + Vite) |

Локально все разом: `docker compose up --watch`.

## Конвенції

- ESM: відносні імпорти з `.js`; моки `vi.fn()`. Unit-тести поруч з кодом (`*.spec.ts`, `*.test.tsx`), e2e в `server/test/`.
- Гілки `CL-<n>-…`, коміти й PR з префіксом `CL-<n>:`, squash merge у `dev`. Кожен merge у `dev` = деплой (`deploy.yml`).
- Коментарі лише для неочевидного «чому».

## Azure (dev)

Підписка «Azure subscription 1», resource group `rg-campaigns-dev`, регіон `swedencentral`.

| Ресурс | Тікет | Примітки |
|---|---|---|
| `log-campaigns-dev` | CL-27 | Log Analytics |
| `acrcampaignsdevl77h2a` | CL-27 | ACR, admin user **вимкнений**, так і має бути |
| `vnet-campaigns-dev` | CL-28 | підмережі для бази й Container Apps |
| `psql-campaigns-dev-l77h2a` | CL-28 | PostgreSQL Flexible Server, private access, база `campaigns`. З Mac недоступна, це навмисно |
| private DNS zone `psql-…private.postgres.database.azure.com` | CL-28 | прив'язана до VNet |
| `cae-campaigns-dev` | CL-27/28 | Container Apps environment у VNet |
| `id-campaigns-dev` | CL-29 | identity застосунку: Key Vault Secrets User (KV), AcrPull (ACR) |
| `kv-campaigns-dev-l77h2a` | CL-29 | RBAC-режим, секрет `database-url` |
| `ca-campaigns-api-dev` | CL-29 | API, порт 3000, `minReplicas: 0`, `DATABASE_URL` через `secretRef` → Key Vault |
| `id-campaigns-deploy-dev` | CL-30 | identity пайплайна: AcrPush (ACR), Container Apps Contributor (застосунок), Reader (RG) |
| `appi-campaigns-dev` | CL-32 | Application Insights, workspace-based (`log-campaigns-dev`), `DisableLocalAuth: true`; `id-campaigns-dev` має Monitoring Metrics Publisher |
| `ag-campaigns-dev` | CL-32 | Action Group, email з `ALERT_EMAIL` |
| `alert-api-5xx-dev`, `alert-ingress-5xx-dev` | CL-32 | 5xx > 5 за 5 хв: KQL по App Insights і метрика ingress Container App |
| `budget-campaigns-dev` (підписка) | CL-32 | бюджет 150/міс, спершу створений у порталі, тепер у Bicep (`modules/budget.bicep`) |

- Managed RG `ME_cae-campaigns-dev_…` (load balancer, public IP) і `NetworkWatcherRG` створені Azure автоматично. Не чіпати.
- Federated credential `github-dev` на `id-campaigns-deploy-dev`: subject `repo:dequeuqed@361214441/campaigns-leads@1473109571:environment:dev` (GitHub дає формат з незмінними ID).
- GitHub environment `dev` має **variables** (не secrets): `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, `ACR_NAME`. Секретів Azure у GitHub немає.

## Деплой інфраструктури вручну

```
export PG_ADMIN_PASSWORD=$(az keyvault secret show --vault-name kv-campaigns-dev-l77h2a --name database-url --query value -o tsv | python3 -c 'import sys, urllib.parse as u; print(u.unquote(u.urlsplit(sys.stdin.read().strip()).password or ""), end="")')
export API_IMAGE=$(az containerapp show -g rg-campaigns-dev -n ca-campaigns-api-dev --query "properties.template.containers[0].image" -o tsv)
read "ALERT_EMAIL?Email для алертів (той самий, що в бюджеті): " && export ALERT_EMAIL
az deployment group what-if -g rg-campaigns-dev -f infra/main.bicep -p infra/main.dev.bicepparam
az deployment group create -g rg-campaigns-dev -f infra/main.bicep -p infra/main.dev.bicepparam
```
- `.bicepparam` читає пароль через `readEnvironmentVariable('PG_ADMIN_PASSWORD')`. Пароль має бути **тим самим**, що на сервері, інакше деплой змінить пароль сервера й секрет. Найнадійніше брати його з секрету `database-url` у Key Vault (перший рядок, нічого не друкує); запасний варіант — менеджер паролів (ротований 2026-12-02). **What-if неправильного пароля не покаже**: Azure не повертає secure-значення.
- `ALERT_EMAIL` не комітимо (репо публічне). Має бути той самий email, що в бюджеті, інакше сповіщення бюджету переїдуть.
- What-if «шум», який не є змінами: порядок probes, `[reference(...)]` замість значень, «Delete» властивостей, яких немає в Bicep (`workloadProfileName`, `storage.*` PostgreSQL, налаштування ACR тощо), role assignments як «Unsupported».
- Тегом образу володіє `deploy.yml` (CL-17), тому `apiImage` береться з `API_IMAGE`: завжди передавай образ, що працює зараз, інакше деплой інфраструктури відкотить API. Без змінної деплой упаде, і це навмисно.

## Статус тікетів (Sprint 3)

- ✅ CL-28 мережа й база, CL-29 Key Vault і managed identity, CL-30 OIDC для GitHub (PR #15, #16).
- ✅ Вручну: міграція `CreateCampaigns` застосована через `az containerapp exec … --command sh` → `npm run typeorm -- migration:run`. `/api/campaigns` працює, є тестова кампанія.
- ✅ CL-31 health probes, scaling, rollback (PR #17): `/api/health/live` і `/ready`, таймаути connect 2 с → ping 1.5 с → probe 3 с, rollback перевірено (43 с), `infra/RUNBOOK.md`. Тестова база `app_test`, e2e у CI, `docker compose up --watch`.
- 🔄 **CL-32 (зараз):** Application Insights + OpenTelemetry + алерти на 5xx. Гілка `CL-32-application-insights-with-open-telemetry-and-an-alert-on-5-xx-errors`. Інфра задеплоєна 2026-12-04 (App Insights, роль, env, action group, 2 алерти, бюджет у Bicep); код ще не змерджений, AC1/AC2 не перевірені.
- 🔄 **CL-17 (зараз):** `deploy.yml` (CI через `workflow_call` → build/push → міграції в job `caj-campaigns-migrate-dev` → update → smoke test → авто-rollback). Гілка `CL-17-cd-workflow-build-push-migrate-deploy`. Job і нові ролі deploy identity ще не задеплоєні.
- ⏳ CL-33 клієнт у Static Web Apps (`VITE_API_URL`, CORS лише для origin SWA).
- ⏳ CL-37 доступ до бази без пароля (Entra ID), CL-32 Application Insights.

## CL-31: прийняті рішення (виконано)

- Health виносимо в окремий модуль за офіційним рецептом NestJS: `server/src/health/` з `@nestjs/terminus` (у `dependencies`, бо Dockerfile робить `npm prune --omit=dev`).
- `GET /api/health/live`: `health.check([])`, **без бази** (щоб не було restart loop, коли база лежить).
- `GET /api/health/ready`: `health.check([() => db.pingCheck('database')])`, при збої 503.
- `AppController`/`AppService` (старий `/api/health`) видаляємо; `AppModule` лишається кореневим.
- Тести: unit + e2e на обидва ендпоінти, зокрема «live = 200, навіть коли база недоступна».
- Далі в `infra/modules/container-app.bicep`: probes (startup → `/api/health/live`, liveness → `/live`, readiness → `/ready`; `initialDelaySeconds` максимум 60), scale `min 0 / max 2` з HTTP concurrency rule, `activeRevisionsMode: 'Single'`, runbook rollback (повторний деплой попереднього тегу образу або активація попередньої revision).

## CL-17: прийняті рішення

- Міграції запускає Container Apps Job `caj-campaigns-migrate-dev` (той самий образ, identity `id-campaigns-dev`, секрет `database-url`), `replicaRetryLimit: 0`.
- Ролі deploy identity: Container Apps Contributor покриває лише `containerApps/*`, тому для job окрема **Container Apps Jobs Contributor** (scope: job); **Managed Identity Operator** лише на `id-campaigns-dev` (оновлення app/job вимагає `assign/action`).
- Тегом образу володіє pipeline; `apiImage` у `.bicepparam` = `readEnvironmentVariable('API_IMAGE')` (рішення проти drift).
- Деплой на push у **`dev`** (кожен змерджений PR → dev-середовище); `main` лишається для майбутнього prod. Тікет спершу казав `main`, але `main` відстає від `dev` і в роботі не бере участі.
- `ci.yml` reusable (`workflow_call`) + `pull_request`, **без** push-тригера (на `dev` CI запускає `deploy.yml`, інакше CI йшов би двічі); concurrency group включає `github.workflow`.
- GitHub environment `dev`: Deployment branches = лише гілка `dev` (federated credential перевіряє environment, а не гілку, тож без цього деплоїти могла б будь-яка гілка через `workflow_dispatch`).

## CL-32: прийняті рішення

- Ingestion лише через Entra ID (`DisableLocalAuth: true`), тож connection string — це конфіг, а не секрет: звичайна env, не Key Vault. `AZURE_CLIENT_ID` обов'язковий (user-assigned identity).
- `src/instrumentation.ts` вантажиться через `node --import` (ESM: імпорт у `main.ts` спрацював би запізно). Без конфігу або з `OTEL_SDK_DISABLED=true` модулі OTel не завантажуються взагалі; помилка старту телеметрії → `try/catch`, API працює без неї.
- `overrides` → `@opentelemetry/instrumentation-http@0.223.2` (GHSA-3v2p-hm54-8qcq: query string у server spans). Прибрати, коли `@azure/monitor-opentelemetry` залежатиме від `>=0.222`.
- Health probes не трейсяться (`ignoreIncomingRequestHook` → `suppressTracing`, разом з їхнім SQL). `url.query` → `REDACTED` повністю, а не за списком параметрів.
- `http.route` виставляє `RequestTelemetryInterceptor` (без нього експортер називає запит повним шляхом з UUID). `correlationId` = OTel `traceId`, віддається в `x-correlation-id`, від клієнта не приймається.
- Логи: stdout (JSON) **і** App Insights (`AppTraces`), бо stdout ловить падіння до старту OTel. Маскування через вбудований `redact` у `ConsoleLogger` (Nest 12): ключі в об'єктах, не рядки-повідомлення.
- Exceptions: `TelemetryExceptionFilter` записує в span лише не-`HttpException`. Відоме обмеження: повідомлення помилок Postgres можуть містити значення, переглянути з появою leads.
- Sampling у dev 100% (`tracesPerSecond: 0`, бо дефолт 5/с); KQL і алерт рахують `sum(itemCount)`. Statsbeat вимкнений.
- Два шари алертів в одну Action Group: KQL по `requests` (те, що записав застосунок) + metric alert на ingress (застосунок мертвий). Debug-ендпоінт `/api/debug/error` лише за `DEBUG_ERROR_ROUTE=true` (умова-функція: рядкова умова `ConditionalModule` вмикає модуль, коли змінна не задана).

## Відомі пастки (вже наступали)

- ID вбудованих ролей брати з Azure: `az role definition list --name "<Role>" --query "[0].name" -o tsv`.
- `az … -o table` ховає колонки з назвою `id`, тож для ID використовуй `-o tsv`.
- Bicep деплоїть в режимі incremental: ресурс, прибраний з коду (наприклад, старий role assignment), сам **не видаляється**.
- zsh: `!` у подвійних лапках ламає команду, бери аргументи в одинарні лапки. На macOS `cat -vet`, а не `cat -A`.
- Довгі операції Azure (видалення environment, деплой PostgreSQL): не тиснути Ctrl+C, операція триває у фоні.
- Назви гілок часто беруться з Jira (`CL-30-let-git-hub-…`), тож пуш через `git push -u origin HEAD`.
- Майстер «Deployment / Continuous deployment» у порталі Container App не використовувати: він вимагає ACR admin user і створює власний workflow.
