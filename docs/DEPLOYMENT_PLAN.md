# Deployment Plan

## Current production approach (keep unless approved otherwise)

- Frontend: Vercel (`frontend/`)
- Backend: Linode VPS, Node, PM2, Nginx
- Database today: one PostgreSQL database
- Helpers: `backend/deploy/setup-linode.sh`, `nginx-tusion-api.conf`, `deploy.sh`, `ecosystem.config.cjs`

Health check: `GET /api/health`

Cron currently runs inside the API process via `node-cron`.

## Target production topology

```
Vercel (CRM + Super Admin UI)
  -> HTTPS API (Linode / PM2 / Nginx)
       -> UrbanCode master PostgreSQL
       -> Tenant A PostgreSQL
       -> Tenant B PostgreSQL
       -> background worker (later)
```

## Do not change without approval

- Production `DATABASE_URL`
- Vercel rewrite / API host
- Nginx / PM2 process layout
- Live DNS

## Security

- HTTPS everywhere
- Secrets in server env or a secret manager, never in frontend env
- Tenant DB passwords encrypted at rest
- Deploy logs must not print connection strings
- PostgreSQL not exposed publicly if it can stay on private network
- Least-privilege DB users per tenant

## Backups

Before any approved split:

1. Full dump of the current shared database
2. Verify restore on a scratch instance
3. Keep the dump until the new topology is proven

Ongoing:

- Master DB backups
- Per-tenant DB backups
- Document restore steps

## Process management

- PM2 for API
- Later: separate worker for subscription checks, DB health, fee reminders, attendance, recurring tasks
- Idempotent jobs and per-tenant locks so the same tenant job does not create duplicate fee/task rows

## Monitoring

- `/api/health` liveness
- Master DB connectivity
- Tenant DB connection failures (`POST /api/platform/databases/health`)
- Local backup drill documented in `BACKUP_AND_RESTORE.md`; production backup still needs operator run
- Integration failure counts
- Error logs without secrets
- Rollback: previous PM2 release + previous frontend deploy

## Rollback

If a phase deploy fails:

1. Restore previous API build
2. Restore previous frontend
3. Do not run destructive down-migrations on live CRM tables
4. If a split was attempted, restore from the verified backup
