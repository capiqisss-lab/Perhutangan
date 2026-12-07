"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const core = require("./membership-core.js");

const CAPIQ = "79d587ef-991e-453e-b223-c766097a8dcd";
const EISYA = "848f563e-3467-46d6-9899-987298edf195";

test("normalizes legacy category labels", () => {
  assert.equal(core.normalize("Eisya"), "Baby");
  assert.equal(core.normalize("Capiq"), "Sayang");
  assert.equal(core.normalize("Shared (Both)"), "Everyone");
  assert.equal(core.normalize("everyone"), "Everyone");
});

test("owner scope allows and manages all three categories", () => {
  const scope = core.buildScope(CAPIQ, [
    { person: "Sayang", can_manage: true }, { person: "Baby", can_manage: true }, { person: "Everyone", can_manage: true },
  ]);
  for (const person of ["Sayang", "Baby", "Everyone"]) {
    assert.equal(core.allows(scope, person), true, person + " read");
    assert.equal(core.manages(scope, person), true, person + " write");
  }
});

test("EISYA scope manages all three categories equally (admin is server-side only)", () => {
  const scope = core.buildScope(EISYA, [
    { person: "Sayang", can_manage: true }, { person: "Baby", can_manage: true }, { person: "Everyone", can_manage: true },
  ]);
  for (const person of ["Sayang", "Baby", "Everyone"]) {
    assert.equal(core.allows(scope, person), true, person + " read");
    assert.equal(core.manages(scope, person), true, person + " write");
  }
});

test("partial scope still denies categories without a membership row", () => {
  const partial = core.buildScope("22222222-2222-4222-8222-222222222222", [
    { person: "Baby", can_manage: true }, { person: "Everyone", can_manage: true },
  ]);
  assert.equal(core.allows(partial, "Sayang"), false);
  assert.equal(core.manages(partial, "Sayang"), false);
  assert.equal(core.allows(partial, "Baby"), true);
  assert.equal(core.manages(partial, "Everyone"), true);
});

test("no memberships means no access (fail closed)", () => {
  const scope = core.buildScope(EISYA, []);
  assert.equal(core.allows(scope, "Baby"), false);
  assert.equal(core.manages(scope, "Everyone"), false);
  assert.equal(core.allows(null, "Sayang"), false);
});

test("unknown and non-array rows are ignored", () => {
  const scope = core.buildScope(EISYA, [{ person: "Stranger", can_manage: true }, null]);
  assert.deepEqual(scope.allowed, []);
});

test("filters debts and dependent payments by authorized parent", () => {
  const scope = core.buildScope(EISYA, [{ person: "Baby", can_manage: true }]);
  const debts = [{ id: "a", person: "Baby" }, { id: "b", person: "Sayang" }];
  const visible = core.filterRows(scope, debts);
  assert.deepEqual(visible.map(row => row.id), ["a"]);
  const parentIds = new Set(visible.map(row => String(row.id)));
  const payments = [{ debt_id: "a", paid: true }, { debt_id: "b", paid: true }];
  assert.deepEqual(core.filterByParent(scope, payments, parentIds).map(row => row.debt_id), ["a"]);
});
