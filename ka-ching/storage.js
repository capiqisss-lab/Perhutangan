(function(root) {
"use strict";
const kinds = new Set(["wallet","transaction","paylater","commitment","budget","goal","buy","settings"]);
const safeId = /^[a-zA-Z0-9_-]{1,100}$/;
function clone(value, depth = 0) {
  if (depth > 8) throw new TypeError("Record too deeply nested");
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "number" && Number.isSafeInteger(value)) return value;
  if (typeof value === "string" && value.length <= 500) return value;
  if (Array.isArray(value) && value.length <= 100) return Array.from(value, item => clone(item, depth + 1));
  if (value && Object.getPrototypeOf(value) === Object.prototype) {
    const keys = Object.keys(value).sort();
    if (keys.length > 32 || keys.some(k => !safeId.test(k) || ["constructor","prototype","__proto__"].includes(k)))
      throw new TypeError("Invalid record fields");
    return Object.fromEntries(keys.map(k => [k, clone(value[k], depth + 1)]));
  }
  throw new TypeError("Invalid record value");
}
function createMemory({ownerId} = {}) {
  if (typeof ownerId !== "string" || !safeId.test(ownerId)) throw new TypeError("Owner required");
  const records = new Map();
  function append(input) {
    if (!input || typeof input.id !== "string" || !safeId.test(input.id) ||
        typeof input.entityId !== "string" || !safeId.test(input.entityId) || !kinds.has(input.kind) ||
        (input.ownerId !== undefined && input.ownerId !== ownerId) ||
        !input.payload || Object.getPrototypeOf(input.payload) !== Object.prototype)
      throw new TypeError("Invalid finance event");
    const record = {id:input.id, entityId:input.entityId,kind:input.kind,ownerId,payload:clone(input.payload)};
    const prior = records.get(input.id);
    if (prior && JSON.stringify(prior) !== JSON.stringify(record)) throw new Error("Event ID conflict");
    if (!prior) records.set(record.id, record);
    return clone(prior || record);
  }
  function list() { return Array.from(records.values(), record => clone(record)); }
  function snapshot() {
    const entities = new Map();
    for (const record of records.values()) entities.set(record.kind + ":" + record.entityId, record);
    return Array.from(entities.values(), record => clone(record));
  }
  return Object.freeze({append,list,snapshot});
}
const api = Object.freeze({createMemory});
if (typeof module === "object" && module.exports) module.exports = api;
else root.KaChingStorage = api;
})(globalThis);
