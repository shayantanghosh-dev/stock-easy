# Release readiness checklist

Audit scope: 30 December 2026. This is an engineering portfolio release with synthetic data and free-tier hosting, not a production certification. The controls below distinguish implemented protections from remaining verification or operational work.

| Control | Evidence and remaining work |
|---|---|
| Authentication | Separate JWT access and refresh tokens, bcrypt and read-only portfolio guest. |
| Authorization | RBAC middleware and tenant scoping; real PostgreSQL tenant-isolation regression suite. |
| Input validation | Zod schemas, strict JSON limit; malformed JSON now returns 400 and oversized body 413 without echoing payload. |
| Database transactions | FEFO row/advisory locking, transactional bill and inventory ledger, returns/voids. Existing concurrency and idempotency tests. |
| API rate limiting | General, auth and AI limits; general limiter now executes before parsing bodies with consistent JSON error envelope. |
| Error handling | Normalized application/Zod/Prisma errors and safe parser responses; unexpected 500s stay generic. |
| Automated testing | CI runs TypeScript/build/lint and Testcontainers PostgreSQL 16 tests. New parser regression; local package directories unavailable. |
| Secret management | Hosting variables for distinct JWT secrets, database and Gemini. Avoid real patient or KYC data in sample; seed only fresh DB. |
| Dependency scanning | CI npm audit for production dependencies; Dependabot weekly updates added. Advisory status changes. |
| Database migrations | Prisma migrations tested on a fresh PostgreSQL 16 database, then replayed and restored in CI. Do not seed an existing environment; review data compatibility before deploying. |
| Deployment pipeline | GitHub Actions + Vercel web + Render API + PostgreSQL; follow docs/DEPLOYMENT.md. |
| Application monitoring | Public liveness /health, provider logs and documented observability plan; database readiness and monitored alerts require validation. |
| Request logging | Structured request IDs; incoming IDs bounded to safe characters; path only, no query params or raw errors. |
| Performance testing | Historical Lighthouse report, API concurrency suite and automated local Chromium interaction timings; no sustained load or production p95 claim. |
| Accessibility | Automated axe WCAG A/AA checks of login, sample dashboard and FEFO cart; accessible selectors, field errors, focus and contrast. No complete manual assistive-technology audit. |
| Mobile responsiveness | Chromium verifies 320, 390, 768 and 1440 CSS pixels. Checkout/cart and navigation layouts wrap on narrow widths without document overflow. |
| Backup and recovery | Synthetic PostgreSQL backup and restoration verify a fixture plus migration ledger. Use provider-backed backups where available; no production recovery drill performed. |
| Rollback strategy | Record previous Vercel/Render revision and database migration; roll back application only if schema compatible. See operations docs. |
| Code review | PR checklist and reviewable diff; independent human review not performed. |
| Security testing | Tenant isolation, read-only demo restrictions, concurrency, validation and new malformed/oversize API tests; no full pentest. |

## Release and rollback checklist

1. Review the diff and dependency advisory results. Run the repository CI and all applicable isolated tests; do not deploy a failed build.
2. Record the currently working deployment revision(s), configuration names (never values), and health endpoint. For persistent data, take a backup before any migration and prove a restore on a separate disposable database.
3. Deploy the reviewed revision; smoke test anonymous access, sign-in, ownership boundaries, invalid inputs and mobile navigation with synthetic data only. Never stress-test a free public deployment.
4. Check provider logs, error frequency and response latency. On regression, restore the previous compatible deployment, verify health and test the critical journey again. Data/schema rollback must be separately planned and validated.
5. Track outstanding controls as release blockers for real production use; do not claim independent review, zero vulnerabilities, availability SLOs or tested disaster recovery without evidence.


## Browser and migration regression checks

Chromium verifies sign-in, sample pharmacy and FEFO cart at 320, 390, 768 and 1440 CSS pixels. Checks cover document overflow, keyboard focus, accessible names, WCAG A/AA contrast, and a 20-second local interaction budget. The POS uses wrapping layouts, named GST/payment selectors and a wrapping checkout control. PostgreSQL 16 CI exercises Prisma migrate deploy, safe replay and restoration of a disposable synthetic database using the matching PostgreSQL container client. No live pharmacy records are involved.

- [Browser verification](https://github.com/shayantanghosh-dev/stock-easy/actions/workflows/browser-verification.yml)
- [Database verification](https://github.com/shayantanghosh-dev/stock-easy/actions/workflows/database-verification.yml)

These are regression checks, not a full accessibility certification, a production capacity test, or a guarantee of recovery of live data.
