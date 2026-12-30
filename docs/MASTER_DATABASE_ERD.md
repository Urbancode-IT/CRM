# Master Database ERD

## Existing control-plane entities (already in Prisma)

- `User` — login identity; `isSuperAdmin` marks UrbanCode operators
- `Tenant` — client workspace identity
- `Membership` — user ↔ tenant role
- `Session`, `OtpChallenge`
- `Plan`, `Subscription`, `Invoice`, `Coupon`
- `AuditLog`

## New control-plane entities (additive)

### TenantOwner

Owner contact for a client. One row per tenant.

- `tenantId` unique
- `name`, `email`, `phone`, `address`

### PlatformModule

Central module registry.

- `key` unique (`dashboard`, `students`, `attendance`, …)
- `name`, `description`, `icon`, `route`
- `permissions[]`, `dependencies[]`
- `isActive`, `isAvailable`

### PlanModule

Plan ↔ module mapping.

- unique `(planId, moduleId)`
- optional permission JSON

### TenantModule

Effective modules for a client.

- unique `(tenantId, moduleId)`
- `source`: `plan` or `override`
- `enabled`, `config`

### SecretReference

Encrypted secret storage. Master APIs return the reference id and metadata, never plaintext.

- `kind` (`database`, `smtp`, `gemini`, …)
- `ciphertext`, `keyVersion`, `rotatedAt`

### DatabaseConnectionMetadata

Connection metadata only.

- provider, host, port, database name, username, SSL mode
- status, last success, last error
- `secretRefId` for the encrypted password

### Integration

Per-tenant provider status.

- `type`, `provider`, `status`
- non-secret `configMeta`
- last tested time / error
- `secretRefId`

### UsageRecord

Metered platform usage. Not a copy of student rows.

### SupportTicket

UrbanCode support queue, optionally linked to a tenant.

### PlatformSetting

Key/value platform configuration.

## Relationships

```
Plan 1---* PlanModule *---1 PlatformModule
Tenant 1---* TenantModule *---1 PlatformModule
Tenant 1---1 TenantOwner
Tenant 1---1 DatabaseConnectionMetadata *---0..1 SecretReference
Tenant 1---* Integration *---0..1 SecretReference
Tenant 1---1 Subscription *---1 Plan
Tenant 1---* Invoice
Tenant 1---* UsageRecord
Tenant 1---* SupportTicket
Tenant 1---* Membership *---1 User
```

## Constraints

- Foreign keys with cascade on tenant-owned control-plane rows
- Unique module keys
- Unique plan-module and tenant-module pairs
- Indexes on `tenantId`, subscription status, integration status, connection status

## Out of master DB after the split

`Student`, `Attendance`, `Payment`, `Task`, parent communication, uploaded CRM documents.
