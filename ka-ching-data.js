/* Read-only adapter for the existing Perhutangan Supabase project.
 * Caller supplies the configured Supabase client and existing MembershipCore.
 * Server-side RLS remains mandatory; client filtering is defense in depth.
 */
(function(root) {
  "use strict";
  async function load(client, core) {
    const {data: auth, error: authError} = await client.auth.getUser();
    if (authError || !auth?.user?.id) throw new Error("Sign in required");
    const uid = auth.user.id;
    const membership = await client.from("finance_profile_memberships")
      .select("person,can_manage").eq("user_id", uid);
    if (membership.error) throw membership.error;
    const scope = core.buildScope(uid, membership.data);
    if (!scope.allowed.length) throw new Error("No authorized finance profiles");
    const [debts, payments] = await Promise.all([
      client.from("debts").select("*").order("created_at", {ascending:false}),
      client.from("debt_payments").select("*")
    ]);
    if (debts.error) throw debts.error;
    if (payments.error) throw payments.error;
    const current = await client.auth.getUser();
    if (current.error || current.data?.user?.id !== uid) throw new Error("Session changed");
    const records = core.filterRows(scope, debts.data || []);
    const ids = new Set(records.map(row => String(row.id)));
    return {scope, debts: records, payments: core.filterByParent(scope, payments.data || [], ids)};
  }
  const api = Object.freeze({load});
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KaChingData = api;
})(typeof self !== "undefined" ? self : this);
