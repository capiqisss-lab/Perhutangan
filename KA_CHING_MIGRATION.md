# Ka-Ching V2 migration

Development branch only. Preserve existing Supabase project, authentication, debts, debt_payments and finance_profile_memberships. Audit schema and access policies before integration. Replace prototype demo data with authenticated data; never publish real financial data in this public repository. Additional schema changes require owner approval. Verify persistence, calculations and profile isolation before merging. Production remains unchanged.

## V2 read-only integration checkpoint

- Baseline: feature/ka-ching-v2 e223d4b; private local Git bundle, complete history, SHA-256 verified. GitHub Pages publishes main at the repository root. Do not change that source, merge, or promote a deployment.
- Separate entry: ka-ching/index.html. The existing root app and blue/index.html are unchanged. The candidate reuses the Baby Blue V2 style blocks and component layout. Supabase JS 2.120.0 and its MIT license are bundled to keep authentication scripts same-origin. The checked-in configuration has no backend values and fails closed. Treat the existing Supabase project as shared infrastructure; there is no NEXUS app dependency and no NEXUS RPC call.
- Authenticated candidate reads membership-scoped debts and payment status, owner-scoped ledger entries, and recent matching debt-history events. The gateway permits read requests to PostgREST only. Unsupported or unavailable ledger data is shown as unavailable, not sample balances. To Buy is device-only and separated by authenticated user; it does not write financial records to Supabase.
- Validate hosted policy definitions, permissions and history schema before binding a real backend. The repo's legacy supabase-schema.sql contains obsolete permissive policies and must not be applied. Its contents do not establish the current hosted configuration. No live login, real financial data, or hosted RLS test has occurred in this checkpoint.

### Writable Ka-Ching: approval gate

The existing shared ledger save operation replaces an account's full entry array. This candidate deliberately does not call it. Proposed: add a dedicated Ka-Ching schema surface in an isolated, synthetic test database first. Use a separate owner-only record store with explicit validated types, integer cents, authenticated owner checks/RLS, and versioned updates. Store new wallet transactions, PayLater plans, budgets, savings and To Buy items separately. Do not copy, alter, or delete any existing debts, payments, history, profiles or legacy ledger rows. Keep legacy amounts read-only and distinguish them from Ka-Ching records. Approval is required before applying any schema change. A hosted change or release to the existing live site is a separate gate.

### Checks

- node --test config.test.cjs membership-core.test.cjs ka-ching/workspace.test.cjs: 17 PASS.
- ka-ching/browser-check.cjs: 390, 768 and 1440 px with synthetic auth/API responses. Pass: bad login, authorized sign-in, missing membership, debt filtering, layout of all nine sections, device-local To Buy persistence, sign-out. Run with an installed playwright-core and Chromium; PLAYWRIGHT_CORE_PATH and CHROMIUM_EXECUTABLE are optional local overrides.
- Not tested: real sign-in, server-side RLS, physical phone, writable hosted finance features and any deployment. Do not report this checkpoint as the complete release.

## Follow-up checkpoint

- GitHub backup branch backup/ka-ching-v2-20261215 and remote feature baseline both verified at e223d4b4da25de6d0b00aed0c3f05c9e9ecb0537. The local Git bundle verifies source only, not database recovery.
- Profile selector shows only granted profiles and filters commitments and matching debt history; a personal wallet ledger is never switched to another profile. Settings add an account-specific animation preference. Primary controls and navigation have 48 px minimum height.
- storage.js and finance-entries.js implement isolated in-memory event storage and validate wallet changes, transactions, PayLater schedules, commitments, budgets, savings and To Buy calculations in integer cents. These are development modules; no hosted persistence or production editing is enabled. Transaction replay is tested by event ID. The feature is not complete until a real, approved backend is verified.
- Live catalog and database backup: BLOCKED. The configured project was identified; browser dashboard requires owner sign-in. ka-ching/verify-live-catalog.sql reads catalog metadata only and has not been run against the hosted database. Check the existing backup's status/date in the dashboard; do not create or transfer a backup without authorization.
- Vercel account access verified, but no dedicated project or protected Preview has been verified. Do not deploy to a different project's environment or publish the incomplete app. GitHub Pages remains on main. No schema/permission change, GitHub push, or deployment in this checkpoint.
- Rollback: the live website has not changed. The feature branch baseline is e223d4b; ignore the local candidate or revert its local commits. There is no database rollback because no hosted write was made.

## Database access and paging follow-up

- Signed in to Supabase Dashboard, but the verified project returned "You do not have access to this project". Live permission policies, financial aggregates and database backup integrity remain BLOCKED. The source backup does not stand in for a database backup. No live SQL or data changes were attempted.
- The read-only adapter now reads pages using deterministic ordering, limits payment queries to allowed debt IDs, and rechecks the account and memberships before releasing data to the UI. Missing access or excessive result size fails closed.
- Local checks: 26 unit tests and synthetic browser checks at 390, 768 and 1440 px passed. The new write models remain synthetic; do not treat them as verified cloud persistence.
- A development-branch checkpoint is not a production release. Do not update the Pages source or bind a hosted Preview to financial records until the live access checks pass.

## Capiq Development cutover verification

- Owner confirmed legacy Perhutangan was ixcvfcismkqwjpubbbpm and Capiq Development (srylmabptotkxfsyrtgd) is the permanent target. On December 15, the live GitHub Pages index and its referenced production config returned HTTP 200 and named only Capiq Development. The December 10 historical database audit independently recorded the same consolidation. Application routing cutover: PASS. Do not rerun the import or touch the legacy project.
- The December 7 source and target database archive SHA-256 checks match their historical receipts. This verifies those files against their recorded digests, not fresh backup coverage, restorability, or current row parity.
- Current hosted account and policy clearance: BLOCKED. The signed-in dashboard denied project access. The checked-in verifier documents the intended CAPIQ and EISYA visibility for their finance profiles and shared records, but it is not a current audit receipt. No raw balance, financial record, credential, or row-level data was copied.
- Ka-Ching now accepts only the Capiq Development Supabase origin; the legacy and all unrelated endpoints are rejected. npm, NEXUS sign-in, and NEXUS service hosts are not required at runtime. Build the standalone static candidate with node ka-ching/package-pages.cjs <new-output-directory>. This copies only the app, the two runtime finance adapters and approved browser-public configuration. It does not publish or migrate. The checked-in app remains unconfigured until that separate build step.
- 27 unit tests and the 390/768/1440 px synthetic browser runs passed. A live data read, actual permissions and publication remain unverified. GitHub Pages stays on main and any publication requires separate approval.
