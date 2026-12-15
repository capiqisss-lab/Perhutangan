"use strict";
/**
 * Compare sanitized nonnegative integer aggregate metrics. Deltas contain
 * caller-verified evidence references, never raw records. A reference is a
 * provenance label, not independently authenticated by this pure function.
 * Counts alone cannot verify record-level lineage, even when all match.
 */
function reconcile(baseline, current, adjustments = {}) {
  const metric = /^[a-z][a-z0-9_]{0,63}$/;
  const reference = /^[a-zA-Z0-9_-]{1,100}$/;
  const validObject = v => v && Object.getPrototypeOf(v) === Object.prototype;
  const count = n => Number.isSafeInteger(n) && n >= 0;
  if (![baseline,current,adjustments].every(validObject)) throw new TypeError("Invalid receipts");
  const names = [...new Set([...Object.keys(baseline), ...Object.keys(current), ...Object.keys(adjustments)])].sort();
  if (!names.length || names.some(k => !metric.test(k))) throw new TypeError("Invalid aggregate names");
  const metrics = names.map(name => {
    const hasBaseline = Object.hasOwn(baseline,name), hasCurrent = Object.hasOwn(current,name);
    const delta = Object.hasOwn(adjustments,name) ? adjustments[name] : [];
    if (!Array.isArray(delta)) throw new TypeError("Invalid adjustments");
    const seen = new Set();
    let adds = 0n, removes = 0n;
    for (const item of delta) {
      if (!validObject(item) || typeof item.evidenceRef !== "string" || !reference.test(item.evidenceRef) ||
        seen.has(item.evidenceRef) || !count(item.added) || !count(item.removed) || !(item.added || item.removed))
        throw new TypeError("Invalid or duplicate adjustment evidence");
      seen.add(item.evidenceRef);
      adds += BigInt(item.added);
      removes += BigInt(item.removed);
    }
    if ((hasBaseline && !count(baseline[name])) || (hasCurrent && !count(current[name])))
      throw new TypeError("Invalid aggregate value");
    if (!hasBaseline || !hasCurrent) return {name,status:"MISSING_RECEIPT"};
    const expected = BigInt(baseline[name]) + adds - removes;
    if (expected < 0n || expected > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError("Expected count out of range");
    return {name,baseline:baseline[name],current:current[name],expected:Number(expected),
      evidenceRefs:[...seen],status:expected === BigInt(current[name]) ? "MATCH" : "UNEXPLAINED_MISMATCH"};
  });
  return {aggregateStatus:metrics.some(x => x.status === "UNEXPLAINED_MISMATCH") ? "FAIL" :
    metrics.some(x => x.status === "MISSING_RECEIPT") ? "BLOCKED" : "PASS",
    recordLineageStatus:"NOT_VERIFIED",metrics};
}
module.exports = {reconcile};
