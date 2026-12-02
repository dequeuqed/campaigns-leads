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

- Managed RG `ME_cae-campaigns-dev_…` (load balancer, public IP) і `NetworkWatcherRG` створені Azure автоматично. Не чіпати.
- Federated credential `github-dev` на `id-campaigns-deploy-dev`: subject `repo:dequeuqed@361214441/campaigns-leads@1473109571:environment:dev` (GitHub дає формат з незмінними ID).
- GitHub environment `dev` має **variables** (не secrets): `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, `ACR_NAME`. Секретів Azure у GitHub немає.

## Деплой інфраструктури вручну

```
read -s "PG_ADMIN_PASSWORD?Пароль PostgreSQL: " && export PG_ADMIN_PASSWORD
az deployment group what-if -g rg-campaigns-dev -f infra/main.bicep -p infra/main.dev.bicepparam --result-format ResourceIdOnly
az deployment group create -g rg-campaigns-dev -f infra/main.bicep -p infra/main.dev.bicepparam
```
- `.bicepparam` читає пароль через `readEnvironmentVariable('PG_ADMIN_PASSWORD')`. Пароль має бути **тим самим**, що на сервері, інакше деплой змінить пароль сервера й секрет (тоді треба перезапустити revision).
- `apiImage` у `.bicepparam` має вказувати на поточний тег образу в ACR, інакше Bicep поверне старий образ.

## Статус тікетів (Sprint 3)

- ✅ CL-28 мережа й база, CL-29 Key Vault і managed identity, CL-30 OIDC для GitHub (PR #15, #16).
- ✅ Вручну: міграція `CreateCampaigns` застосована через `az containerapp exec … --command sh` → `npm run typeorm -- migration:run`. `/api/campaigns` працює, є тестова кампанія.
- 🔄 **CL-31 (зараз):** health probes, scaling, rollback.
- ⏳ CL-17 пайплайн `deploy.yml` (потребує `/api/health/ready` з CL-31). Частину кроків уже пройдено руками: build `linux/amd64`, тег SHA, push в ACR, міграції.
- ⏳ CL-33 клієнт у Static Web Apps (`VITE_API_URL`, CORS лише для origin SWA).
- ⏳ CL-37 доступ до бази без пароля (Entra ID), CL-32 Application Insights.

## CL-31: прийняті рішення

- Health виносимо в окремий модуль за офіційним рецептом NestJS: `server/src/health/` з `@nestjs/terminus` (у `dependencies`, бо Dockerfile робить `npm prune --omit=dev`).
- `GET /api/health/live`: `health.check([])`, **без бази** (щоб не було restart loop, коли база лежить).
- `GET /api/health/ready`: `health.check([() => db.pingCheck('database')])`, при збої 503.
- `AppController`/`AppService` (старий `/api/health`) видаляємо; `AppModule` лишається кореневим.
- Тести: unit + e2e на обидва ендпоінти, зокрема «live = 200, навіть коли база недоступна».
- Далі в `infra/modules/container-app.bicep`: probes (startup → `/api/health/live`, liveness → `/live`, readiness → `/ready`; `initialDelaySeconds` максимум 60), scale `min 0 / max 2` з HTTP concurrency rule, `activeRevisionsMode: 'Single'`, runbook rollback (повторний деплой попереднього тегу образу або активація попередньої revision).
- Можлива пастка CL-17: оновлення застосунку може вимагати `Microsoft.ManagedIdentity/userAssignedIdentities/assign/action` на `id-campaigns-dev` (роль Managed Identity Operator).

## Відомі пастки (вже наступали)

- ID вбудованих ролей брати з Azure: `az role definition list --name "<Role>" --query "[0].name" -o tsv`.
- `az … -o table` ховає колонки з назвою `id`, тож для ID використовуй `-o tsv`.
- Bicep деплоїть в режимі incremental: ресурс, прибраний з коду (наприклад, старий role assignment), сам **не видаляється**.
- zsh: `!` у подвійних лапках ламає команду, бери аргументи в одинарні лапки. На macOS `cat -vet`, а не `cat -A`.
- Довгі операції Azure (видалення environment, деплой PostgreSQL): не тиснути Ctrl+C, операція триває у фоні.
- Назви гілок часто беруться з Jira (`CL-30-let-git-hub-…`), тож пуш через `git push -u origin HEAD`.
- Майстер «Deployment / Continuous deployment» у порталі Container App не використовувати: він вимагає ACR admin user і створює власний workflow.
