"use strict";
/* Runtime membership scope for the signed-in account.
   Authorization always comes from authenticated UUIDs and the membership table,
   never from email addresses, display names or client-side state. */
let financeScope = null;

async function loadFinanceScope(userId) {
    const { data, error } = await supabaseClient
        .from("finance_profile_memberships")
        .select("person,can_manage")
        .eq("user_id", userId);
    if (error) throw error;
    financeScope = MembershipCore.buildScope(userId, data);
    applyFinanceScopeUI();
    return financeScope;
}

function resetFinanceScope() {
    financeScope = null;
}

function scopeAllows(person) {
    return MembershipCore.allows(financeScope, person);
}

function scopeManages(person) {
    return MembershipCore.manages(financeScope, person);
}

function applyFinanceScopeUI() {
    const allowed = financeScope ? financeScope.allowed : [];
    for (const id of ["personFilter", "person"]) {
        const select = $(id);
        if (!select) continue;
        for (const option of [...select.options]) {
            if (option.value && !allowed.includes(MembershipCore.normalize(option.value))) option.remove();
        }
        if (select.options.length && ![...select.options].some(option => option.value === select.value)) {
            select.selectedIndex = 0;
        }
    }
    const badge = $("accountBadge");
    if (badge) {
        const labels = allowed.map(personLabel).join(", ");
        badge.textContent = allowed.length === MembershipCore.CATEGORIES.length
            ? "Full access · " + labels
            : "Finance member · " + labels;
    }
}
