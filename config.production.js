"use strict";
/* PRODUCTION DEPLOYMENT CONFIG (explicit NEXUS mode).
   Values copied from nexus-ultimate/.env.local NEXUS_SUPABASE_* (== PERHUTANGAN_*).
   Publishable key is public by design (browser client). This file is included
   in the production deployment commit only; rollback = remove this file's
   script tag (config.js legacy fallback then applies) or restore prior revision.
   Local development may still use gitignored config.local.js instead. */
window.NEXUS_DATABASE = "nexus";
window.NEXUS_SUPABASE_URL = "https://srylmabptotkxfsyrtgd.supabase.co";
window.NEXUS_SUPABASE_KEY = "sb_publishable_l2Ln5WG0ZQdqrmrR17nNrA_1dAYKCwd";
