# Client Database URL Setup

Super Admin configures one PostgreSQL database per client from `/platform/clients` and the client detail page.

## Fields

| Field | Source |
|---|---|
| Database Provider | Always PostgreSQL |
| Database Connection URL | Pasted by Super Admin. Never returned after save |
| Connection Status | Derived label: Not Configured, Connection Failed, Connected, Schema Pending, Ready for Activation, Active, Suspended |
| Last Tested | `lastTestedAt` |
| Database Name | Masked in API responses |
| Schema Version | Set after Initialize Database |
| Migration Status | `not_initialized` or `schema_ready`. Live row migration stays blocked |

## Super Admin actions

1. Paste a PostgreSQL URL.
2. **Test Connection** validates format, credentials, reachability, SSL, and permissions. The URL is not stored by this action.
3. **Save URL** re-tests, encrypts the full URL, and stores a secret reference on the client. CRM traffic stays on the shared database until activation.
4. **Initialize Database** is a separate action. A successful connection does not mean the schema is ready.
5. **Migration dry-run** returns shared record counts only. Execute is refused until approval.
6. **Activate routing** requires subscription, modules, saved URL, initialized schema, routing verification, and no remaining shared student/fee/attendance rows.

## What this screen does not do

- It does not return the original connection URL.
- It does not migrate or delete existing shared CRM records.
- It does not change production `DATABASE_URL`.
- It does not activate an existing-data client onto an empty dedicated database.

## Current live clients

Local inventory still has CRM rows on the shared database. Those clients remain on shared routing until an approved migration and cutover.
