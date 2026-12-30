# Database Migration Status

Existing shared PostgreSQL records are not deleted or modified by the Database URL workflow.

## Shared record counts

Client detail shows counts for students, parents, payments, attendance, and tasks still stored on the shared database.

## Dry-run only

`POST /api/platform/clients/:id/database/migrate` with `{ "execute": false }` returns counts.

`execute: true` returns 403:

> Live client data migration requires explicit approval.

## Existing-data clients

A client with shared student, payment, or attendance rows cannot activate an empty dedicated database. Activation stays blocked until:

- an approved one-client migration completes, or
- a separately approved data disposition is recorded.

## Required future migration controls

When approval is granted, migrate one client at a time and verify:

- record counts
- student relationships
- payments
- attendance
- rollback to the original shared rows

Keep original shared data until migration is verified and separately approved for cleanup.

## Current status

| Item | Status |
|---|---|
| Shared live CRM data | Unchanged |
| Dedicated URL workflow | Implemented for configuration, test, save, initialize, and gated activation |
| Live client migration | Blocked pending approval |
| Live dedicated cutover | Not performed |
