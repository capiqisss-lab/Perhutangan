/* Pure membership authorization helpers. Shared by the browser app and Node tests. */
(function (root, factory) {
    if (typeof module === "object" && module.exports) module.exports = factory();
    else root.MembershipCore = factory();
})(typeof self !== "undefined" ? self : this, function () {
    "use strict";
    const CATEGORIES = ["Sayang", "Baby", "Everyone"];

    function normalize(value) {
        const person = String(value || "").trim().toLowerCase();
        if (person === "baby" || person === "eisya") return "Baby";
        if (person === "sayang" || person === "capiq") return "Sayang";
        if (person === "everyone" || person === "both" || person.startsWith("shared")) return "Everyone";
        return String(value || "").trim();
    }

    function buildScope(userId, rows) {
        const memberships = (Array.isArray(rows) ? rows : [])
            .filter(row => row && typeof row === "object")
            .map(row => ({ person: normalize(row.person), canManage: row.can_manage === true }))
            .filter(row => CATEGORIES.includes(row.person));
        return {
            userId: userId || null,
            allowed: [...new Set(memberships.map(row => row.person))],
            manageable: [...new Set(memberships.filter(row => row.canManage).map(row => row.person))],
        };
    }

    function allows(scope, person) {
        return !!scope && scope.allowed.includes(normalize(person));
    }

    function manages(scope, person) {
        return !!scope && scope.manageable.includes(normalize(person));
    }

    function filterRows(scope, rows) {
        return (rows || []).filter(row => allows(scope, row.person));
    }

    function filterByParent(scope, rows, parentIds) {
        return (rows || []).filter(row => parentIds.has(String(row.debt_id)));
    }

    return { CATEGORIES, normalize, buildScope, allows, manages, filterRows, filterByParent };
});
