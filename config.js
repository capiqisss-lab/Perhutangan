"use strict";
/* Deployment configuration.
   There is exactly one production backend: the canonical NEXUS Supabase project.
   There is NO legacy fallback. The deployment must supply, before this file loads
   (see config.production.js / config.local.js):
     window.NEXUS_DATABASE = "nexus";
     window.NEXUS_SUPABASE_URL = "https://<project>.supabase.co";
     window.NEXUS_SUPABASE_KEY = "<publishable key>";
   If the mode, URL or key is missing or invalid, nothing connects (fail closed).
*/
function resolveNexusConfig(environment) {
    const configured = {
        database: environment.NEXUS_DATABASE || "",
        url: environment.NEXUS_SUPABASE_URL || "",
        key: environment.NEXUS_SUPABASE_KEY || "",
    };
    if (configured.database !== "nexus") {
        return { database: "nexus", url: "", key: "",
            error: "NEXUS database configuration is missing or invalid. Nothing was connected." };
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
