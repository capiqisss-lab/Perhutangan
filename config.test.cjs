"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { resolveNexusConfig } = require("./config.js");

test("legacy mode keeps the current production backend", () => {
  const resolved = resolveNexusConfig({});
  assert.equal(resolved.database, "legacy");
  assert.match(resolved.url, /ixcvfcismkqwjpubbbpm/);
  assert.equal(resolved.error, "");
});

test("nexus mode uses the provided canonical project", () => {
  const resolved = resolveNexusConfig({ NEXUS_DATABASE: "nexus",
    NEXUS_SUPABASE_URL: "https://srylmabptotkxfsyrtgd.supabase.co", NEXUS_SUPABASE_KEY: "sb_publishable_example_key_value" });
  assert.equal(resolved.database, "nexus");
  assert.match(resolved.url, /srylmabptotkxfsyrtgd/);
  assert.equal(resolved.error, "");
});

test("nexus mode fails closed without configuration", () => {
  const resolved = resolveNexusConfig({ NEXUS_DATABASE: "nexus" });
  assert.equal(resolved.url, "");
  assert.equal(resolved.key, "");
  assert.match(resolved.error, /missing or invalid/);
});

test("nexus mode rejects a non-Supabase URL", () => {
  const resolved = resolveNexusConfig({ NEXUS_DATABASE: "nexus",
    NEXUS_SUPABASE_URL: "https://evil.example.com", NEXUS_SUPABASE_KEY: "sb_publishable_example_key_value" });
  assert.equal(resolved.url, "");
  assert.match(resolved.error, /missing or invalid/);
});
