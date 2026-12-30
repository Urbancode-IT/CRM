# Tenant Data Inventory

**Phase:** 1  
**Privacy rule:** counts only. No student, parent, or staff names, phones, emails, or notes.

**Source:** local shared PostgreSQL via `backend/scripts/privacy-safe-inventory.js`  
**Generated:** 2026-12-21T05:40:15.207Z  
**Scope:** this developer database, not a production dump

## Platform totals

| Metric | Count |
|---|---|
| Tenants | 2 |
| Students | 9 |
| Parents | 6 |
| Courses | 0 |
| Batches | 0 |
| Staff | 0 |
| Attendance | 71 |
| Instructor attendance | 0 |
| Payments | 10 |
| Tasks | 7 |
| Custom records | 0 |
| Documents | 0 |
| Forms | 0 |
| Workflows | 2 |
| Custom modules | 10 |
| Dedicated DB metadata rows | 0 |

## Per client

| Client slug | Status | Students | Parents | Courses | Batches | Staff | Attendance | Payments | Tasks | Other |
|---|---|---|---|---|---|---|---|---|---|---|
| `tutor-manager` | active | 9 | 6 | 0 | 0 | 0 | 71 | 10 | 7 | workflows 2, custom modules 5 |
| `siva-sankara-pandian-s-institute` | active | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | custom modules 5 |

## Interpretation

- All counted CRM rows currently live on the **shared** database.
- No client is cut over to a dedicated database.
- `tutor-manager` is the only client with student and fee rows. A future split of that tenant needs an approved backup and migration.
- Production inventory must be regenerated on the production database after approval. Do not copy this local count into a production runbook as if it were live.

## Regeneration

```bash
cd backend
node scripts/privacy-safe-inventory.js
```

The script prints slugs, statuses, and counts only.
