"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const core = require("./membership-core.js");

const CAPIQ = "79d587ef-991e-453e-b223-c766097a8dcd";
const EISYA = "11111111-1111-4111-8111-111111111111";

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

test("restricted member manages Baby and Everyone only", () => {
  const scope = core.buildScope(EISYA, [
    { person: "Baby", can_manage: true }, { person: "Everyone", can_manage: true },
  ]);
  assert.equal(core.allows(scope, "Sayang"), false);
  assert.equal(core.manages(scope, "Sayang"), false);
  assert.equal(core.allows(scope, "Baby"), true);
  assert.equal(core.manages(scope, "Everyone"), true);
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
