# Ka-Ching GitHub Pages release gate

**Production decision: NO-GO.** This is a development candidate. Do not merge or publish. Ka-Ching does not need the NEXUS app or API at runtime. Both applications target the existing Capiq Development database; no write, import, or duplication path is enabled in the Ka-Ching candidate.

| Gate | Status | Evidence / next step |
| --- | --- | --- |
| Existing production routing | PASS | GitHub Pages uses main. Live Perhutangan config targets Capiq Development, not legacy. |
| Historical archive digests | PASS | Recorded December 7 archive checksums matched. This does not prove recovery or verify a current backup. |
| Current baseline reconciliation | BLOCKED | Owner-authorized access is needed to collect current counts and match post-cutover additions and removals to trusted evidence. Counts alone do not establish row lineage. |
| Current financial RLS / CAPIQ, EISYA and Shared permissions | BLOCKED | The available Supabase session lists the Wedding Planner projects, not Capiq Development. An older denial check is not current RLS evidence. |
| Standalone browser login and data reads | PASS on synthetic data only | Local synthetic browser regressions and the real SDK talking to a fake HTTP fixture. The latter checks distinct signed-in users, Shared, and GET-only finance calls. |
| Actual authenticated read and app parity | NOT TESTED | Sign in privately with the two existing finance accounts. Compare authorized profile and result totals between Ka-Ching and the current clients without sending raw financial data. |
| Writable finance modules / live persistence | BLOCKED | This candidate reads original records only; To Buy persists in the current browser only. Wallet writes, new transactions, PayLater, commitments, budgets and savings are not hosted. No unapproved shared-ledger rewrites. |
| Production publication | NOT TESTED | Await explicit approval for one exact, reviewed build. |

## Obtain evidence without sharing credentials

1. A user who already has access opens the exact [Capiq Development project](https://supabase.com/dashboard/project/srylmabptotkxfsyrtgd), then **SQL Editor → New query**. Run `verify-live-catalog.sql` and `verify-live-counts.sql` in that project only. The scripts use read-only transactions and return metadata and counts, not rows or balances. Review/redact account IDs or expressions if any are present before sharing; never put credentials, real receipts, or query output in Git.
2. In **Database → Backups**, note the backup availability and latest completed timestamp/status. An archive checksum only verifies file identity. A separate restore verification, if wanted, requires explicit scope and must not overwrite an active database.
3. Collect authorized audit event totals for legitimate additions and removals since the migration receipt cutoff; reconcile metrics individually. Use `reconcile-baseline.cjs` for sanitized fixture or receipt counts. It cannot certify event provenance or detect offsets that hide a missing or replaced row. If no trustworthy per-row lineage exists, leave that gate unverified.
4. In the local candidate, each existing account signs in privately, in a separate browser profile. Record observed selectable profiles, permissions and aggregate results only. Compare the existing NEXUS results without reusing or exporting its browser session. Confirm Shared visibility according to its actual membership rules. A client-side check is not proof of server enforcement. Do not create an account or broaden an existing grant without approval.

## Publish checklist (approval required)

- All required live gates must pass or have an explicit, documented owner-approved scope reduction. Confirm whether the intended release is read-only or writable; do not hide disabled features behind a full-release claim.
- Pin the exact release commit and capture the current main commit and Pages build status before work. Keep the existing root index, routes, production config and legacy path unchanged. Assemble the tested artifact in a new local output directory with `node ka-ching/package-pages.cjs <new-output-directory>`. Publish only the reviewed app and runtime assets; exclude tests, local configuration, reports, backup artifacts and all private data.
- Confirm the build points only to Capiq Development with a browser-public key and no privileged key. Browser verification must include sign-out, reconnect, owner/partner/shared views, basic keyboard and touch navigation, and that old Pages links still work.
- Ask for approval of that exact revision before any change to main or publication. After the approved release, verify the exact Pages deployment and both old and new URLs. Stop if project identity, protection or data visibility differs from the verified result.

## Rollback after an approved release

Revert **only the approved Pages release commit** through a new reviewed commit; never reset or force-push main. Let Pages redeploy using its current source. Verify the previous live URLs, root configuration and current Pages deployment again. This read-only release has no database rollback. Do not switch to the legacy project, restore an archive over active records, or touch another app.
