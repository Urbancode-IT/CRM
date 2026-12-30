# Database Connection Security

## Storage

- The full PostgreSQL URL is encrypted with the existing AES-256-GCM secret store.
- Only ciphertext and a secret reference are stored.
- The original URL is never returned to the frontend.
- API responses mask the database name and omit passwords.
- Credential updates create a new secret, switch the reference, and delete the previous secret.

## Test and error handling

Safe client messages include:

- Database URL format errors
- Database credentials were rejected
- Database is not reachable
- SSL connection failed
- Database permissions are insufficient
- Tenant database unavailable

API responses and logs must not include connection URLs or passwords. Error handling rejects payloads that contain `postgresql://` or `password=`.

## Runtime

- Tenant membership is resolved on the server.
- Frontend tenant IDs are membership-checked.
- Dedicated pools have a maximum pool count, per-client connection limits, idle eviction, ping on reuse, and disconnect cleanup.
- Health checks probe dedicated connections without exposing secrets.
- After dedicated routing is active, an unavailable tenant database returns 503 and does not use the shared master database.

## Operations not performed

- Production `DATABASE_URL` was not changed.
- Production deployment was not modified.
- Live records were not migrated or deleted.
- Destructive migrations were not run.
