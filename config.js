"use strict";
/* Deployment configuration.
   NEXUS_DATABASE selects the intended backend:
   - "legacy": the current production project (fallback while pre-cutover).
   - "nexus": the canonical NEXUS Supabase project. URL and publishable key must be
     supplied by the deployment; if they are missing or invalid nothing connects.

   Cutover example (values injected by the deployment, never committed):
     window.NEXUS_DATABASE = "nexus";
     window.NEXUS_SUPABASE_URL = "https://<project>.supabase.co";
     window.NEXUS_SUPABASE_KEY = "<publishable key>";
*/
function resolveNexusConfig(environment) {
    const configured = {
        database: environment.NEXUS_DATABASE || "legacy",
        url: environment.NEXUS_SUPABASE_URL || "",
        key: environment.NEXUS_SUPABASE_KEY || "",
    };
    if (configured.database === "legacy") {
        return {
            database: "legacy",
            url: configured.url || "https://ixcvfcismkqwjpubbbpm.supabase.co",
            key: configured.key || "sb_publishable_fitSTYwCaLGS9lQXonwQJw_liwfZLi3",
            error: "",
        };
    }
    const valid = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(configured.url)
        && typeof configured.key === "string" && configured.key.length >= 20;
    if (!valid) {
        return { database: "nexus", url: "", key: "",
            error: "NEXUS database configuration is missing or invalid. Nothing was connected." };
    }
    return { database: "nexus", url: configured.url, key: configured.key, error: "" };
}

(function applyConfig(root) {
    const resolved = resolveNexusConfig(root);
    root.NEXUS_DATABASE = resolved.database;
    root.NEXUS_SUPABASE_URL = resolved.url;
    root.NEXUS_SUPABASE_KEY = resolved.key;
    root.NEXUS_CONFIG_ERROR = resolved.error;
})(typeof window !== "undefined" ? window : globalThis);

if (typeof module === "object" && module.exports) module.exports = { resolveNexusConfig };
