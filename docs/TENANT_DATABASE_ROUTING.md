# Tenant Database Routing

## Request flow

1. Authenticate the user from the server session.
2. Resolve tenant membership on the master database. A frontend tenant ID is accepted only after membership is verified.
3. Load `DatabaseConnectionMetadata` for that tenant.
4. If dedicated routing is not active, CRM uses the shared compatibility database.
5. If dedicated routing is active, decrypt the stored URL in memory and use that tenant Prisma client.
6. If the dedicated database is unavailable, return HTTP 503. Do not fall back to the master database.

## When dedicated routing is used

Dedicated routing is used only when connection status is `connected` and a secret reference exists.

Saving a URL sets status to `configured`. That does not switch CRM traffic.

Activation sets status to `connected` only after:

- valid subscription
- enabled modules
- saved database URL
- successful connection
- initialized schema
- routing verification against the tenant database

## Fail-closed rules

- `connected` or `error` expects the tenant database.
- After routing is verified, `disconnected` also expects the tenant database.
- Missing or unreadable credentials return 503.
- A failed ping evicts the pool and returns 503.
- Tenant URLs may not reuse the shared master database name.

## CRM data plane

CRM routes attach the resolved tenant Prisma client through request context. Control-plane data stays on the master database: users, memberships, subscriptions, modules, billing, and connection metadata.

Until a client is activated onto a dedicated database, existing shared `tenantId` filtering remains in place so current CRM keeps working.

## Isolation status

Isolated local tests verified Client A and Client B on separate databases, including student and payment writes. Live clients are not cut over. Do not claim production isolation is complete until approved migration and cutover.
