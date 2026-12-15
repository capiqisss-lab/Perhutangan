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
