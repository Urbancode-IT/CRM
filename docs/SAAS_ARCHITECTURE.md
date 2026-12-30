# SaaS Architecture

## Current architecture

```
React (Vite)
  -> Express API
    -> auth / tenantId middleware
      -> one Prisma client (DATABASE_URL)
        -> one PostgreSQL database
             control-plane tables AND client business tables
```

Isolation today is logical (`tenantId` filters), not physical (separate databases).

Auth already uses httpOnly cookies, membership checks, CSRF, rate limits, and subscription checks. Super Admin currently can enter a tenant CRM context without membership. That bypass is not acceptable for the target design.

## Target architecture

```
UrbanCode Super Admin UI          Client CRM UI
            \                       /
             \                     /
              -> Tusion API
                    |
        +-----------+----------------------+
        |                                  |
 Master PostgreSQL                  Tenant DB Manager
 UrbanCode control plane            Client A PostgreSQL
                                    Client B PostgreSQL
                                    Client C PostgreSQL
```

### Control plane

UrbanCode Super Admin talks only to master-database services:

- tenants, owners, memberships
- plans, modules, entitlements
- subscriptions, invoices, usage
- integration and database connection metadata
- support and audit

### Data plane

Client CRM requests:

1. Authenticate
2. Resolve tenant membership from trusted server-side identity
3. Verify tenant status
4. Verify subscription
5. Verify module entitlement
6. Verify role permission
7. Open that tenant’s database
8. Reject if the tenant database is unavailable

A browser `X-Tenant-Id` header is a hint. Membership must be proven on the server.

## Application split

| Area | Users | Data |
|---|---|---|
| Super Admin | UrbanCode operators | Master DB |
| Client CRM | Tenant members | Tenant DB |
| Parent portal | Parents | Tenant DB, token-scoped |
| `/owner-rent` | Existing UrbanCode operational login | Keep; do not remove |

## Incremental strategy

Until the approved database split:

- Keep CRM reads/writes on the current shared PostgreSQL database
- Add master-plane tables additively
- Enforce membership so Super Admin cannot browse another tenant’s CRM by header spoofing
- Introduce the tenant DB manager only after approval, backup, and Phase 3

## Request path (target)

```
Route
  -> protect
  -> requireTenant
  -> requireActiveSubscription
  -> requireModule
  -> requireRole
  -> attachTenantDatabase
  -> controller
  -> service
  -> tenant repository / Prisma client
```
