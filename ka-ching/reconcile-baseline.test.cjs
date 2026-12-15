const test=require("node:test");
const assert=require("node:assert/strict");
const {reconcile}=require("./reconcile-baseline.cjs");
test("matching counts cannot prove record lineage",()=>{
 const r=reconcile({debts:10},{debts:10});
 assert.equal(r.aggregateStatus,"PASS");
 assert.equal(r.recordLineageStatus,"NOT_VERIFIED");
});
test("independently evidenced additions and removals reconcile",()=>{
 const r=reconcile({debts:10},{debts:12},{debts:[
  {added:4,removed:0,evidenceRef:"add-01"},{added:0,removed:2,evidenceRef:"remove-01"}
 ]});
 assert.equal(r.aggregateStatus,"PASS");
 assert.equal(r.metrics[0].expected,12);
});
test("unknown current counts and unexplained deltas are distinguished",()=>{
 assert.equal(reconcile({debts:10},{}).aggregateStatus,"BLOCKED");
 assert.equal(reconcile({debts:10},{debts:12}).aggregateStatus,"FAIL");
});
test("rejects fabricated blank evidence, duplicate references and invalid counts",()=>{
 const d={added:2,removed:0,evidenceRef:"delta-01"};
 assert.throws(()=>reconcile({debts:10},{debts:12},{debts:[d,d]}),TypeError);
 assert.throws(()=>reconcile({debts:10},{debts:12},{debts:[{...d,evidenceRef:""}]}),TypeError);
 assert.throws(()=>reconcile({debts:1.2},{debts:12}),TypeError);
 assert.throws(()=>reconcile({debts:0},{debts:0},{debts:[{...d,added:0,removed:2}]}),RangeError);
});
