# Backend Folder Structure

## Current layout (preserve)

```
backend/
  prisma/schema.prisma
  prisma/migrations/
  src/
    config/          db.js, mailer.js, ai.js
    constants/       moduleCatalog.js, templates, system extras
    controllers/
    jobs/            reminder, attendance, tasks, OTP cleanup, scheduler
    middleware/      auth, csrf, rateLimit, sanitize, ownerVault, instructorScope
    routes/
    services/        email, ai, dashboard, billing helpers, tenant bootstrap
    templates/
    utils/
    app.js
    server.js
    seed.js
  deploy/
  ecosystem.config.cjs
```

There is no `models/` Mongoose folder. Prisma schema is the model layer.

## Target additions (incremental)

```
backend/src/
  integrations/
    database/
    email/
    ai/
    payments/
    storage/
  tenancy/              tenant resolution + DB manager
  entitlements/         plan/module checks
  modules/ai/           Phase 7 feature services
  secrets/              encrypt/decrypt secret references
backend/tests/          isolation and SaaS tests
```

## Layering

```
React -> API route -> middleware -> controller -> service -> repository/Prisma -> database
```

Keep business logic out of React and out of Express controllers where services already exist.

Do not rewrite the app just to force this folder tree. Add new folders when a phase needs them. Existing controllers/routes stay until a feature is moved deliberately.

## Database clients

Today: one Prisma client in `config/db.js`.

Target:

- `masterPrisma` for control-plane queries
- Tenant manager returns a Prisma/pg client for the authenticated tenant
- CRM services stop importing the global client after Phase 5
