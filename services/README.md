# Services

All services read configuration from environment variables only (validated with zod at startup) and never
store or log private keys, note secrets, IP addresses or request headers.

| Service      | Entry                                   | Environment                                                                                                          |
| ------------ | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `indexer`    | `node services/indexer/dist/main.js`    | `DATABASE_URL`, `CHAIN_ID`, `POOL_ADDRESS`, `START_BLOCK`, `POLL_INTERVAL_MS`, optional `CIPHER_RPC_<chainId>`       |
| `api`        | `node services/api/dist/main.js`        | `DATABASE_URL`, `PORT`, `HOST`, `RATE_LIMIT_PER_MINUTE`, `ALLOWED_ORIGIN`, `API_TOKEN_ROLES` (sha256(token) → roles) |
| `monitoring` | `node services/monitoring/dist/main.js` | `CHAIN_ID`, `ALERT_WEBHOOK_URL` (https), `INTERVAL_MS`, `MAX_BLOCK_AGE_SEC`                                          |

- The indexer only stores events up to the **finalized** block, in one transaction with its cursor.
- The API is read-only. `/v1/admin/audit-log` requires a bearer token with the `auditor` role; every read is
  itself written to the append-only audit log. Tokens are configured as SHA-256 hashes, never in plaintext.
- Monitoring alerts on state transitions (RPC down/stale, deposits paused, non-canonical chain, indexer lag)
  and sends "resolved" notices; config changes (fee, oracle, ASP roots) are reported as notes.

Local Postgres/Redis: `docker compose up -d postgres` (requires Docker). Tests use PGlite (embedded Postgres).
