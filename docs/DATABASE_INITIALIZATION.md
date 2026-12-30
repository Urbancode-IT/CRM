# Database Initialization

A successful connection test does not initialize schema.

## Separate Initialize Database action

`POST /api/platform/clients/:id/database/initialize`

The action:

1. Requires a saved encrypted URL.
2. Re-tests credentials, reachability, SSL, and permissions.
3. Requires schema create privilege.
4. Inspects existing tables and indexes.
5. Applies additive Prisma schema sync with `prisma db push --skip-generate`.
6. Re-inspects required CRM tables and indexes.
7. Copies the tenant control row into the dedicated database.
8. Leaves CRM traffic unchanged.

## Safety

- Destructive flags such as `--accept-data-loss` are not used.
- Existing client tables are not dropped or overwritten.
- If required tables already exist, schema sync is skipped.
- Initialization does not migrate student or fee rows.
- Initialization does not activate dedicated routing.

## Schema version

Current approved schema marker: `tusion-crm-1`.

Required tables include Student, Parent, Course, Batch, Instructor, Attendance, Payment, and Task. Each required table must also have at least one index.

## After initialization

Connection status becomes Ready for Activation only when migration status is `schema_ready` and routing is not yet active. Activation is a separate Super Admin confirmation.
