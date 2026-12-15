const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {createPaymentActions}=require("./payment-actions.cjs"),core=require("../../membership-core.js");
const EISYA=core.buildScope("fixture-eisya",[{person:"Baby",can_manage:true},{person:"Everyone",can_manage:true}]);
const record={id:"d4ed54c0-4190-4cec-87bc-850f7bcc4940",person:"Everyone",schedule:[{number:1,due:"2026-12-31"}]};
const receipt={payment_id:"21d1a2d0-b784-41aa-a78a-9f7b14801d02",due_date:"2026-12-31",outcome:"marked_paid"};
test("EISYA permitted shared payment uses expected date and coalesces double clicks",async()=>{
 const calls=[],actions=createPaymentActions({rpc:async(...x)=>{calls.push(x);return {data:[receipt]};}},core);
 const a=actions.markPaid(EISYA,record,1), b=actions.markPaid(EISYA,record,1);
 assert.equal(a,b);
 assert.equal(await a,"marked_paid");
 assert.deepEqual(calls,[["ka_ching_mark_debt_installment_paid",{p_debt_id:record.id,p_installment_number:1,p_expected_due_date:"2026-12-31"}]]);
});
test("non-member and unscheduled slot never call RPC",async()=>{
 let calls=0;const actions=createPaymentActions({rpc:async()=>{calls++;return {data:[receipt]};}},core);
 await assert.rejects(actions.markPaid(EISYA,{...record,person:"Sayang"},1),/unavailable/);
 await assert.rejects(actions.markPaid(EISYA,record,2),/existing/);
 assert.equal(calls,0);
});
test("stale date and failed receipts never show marked paid",async()=>{
 const actions=createPaymentActions({rpc:async()=>({data:[{...receipt,due_date:"2027-01-31"}]})},core);
 await assert.rejects(actions.markPaid(EISYA,record,1),/receipt/);
});
test("proposal checks the date before writing and skips backfilling already paid rows",()=>{
 const sql=fs.readFileSync(path.join(__dirname,"audited-debt-payment.sql"),"utf8");
 assert.ok(sql.indexOf("v_due IS DISTINCT FROM p_expected_due_date")<sql.indexOf("INSERT INTO public.debt_payments"));
 assert.ok(sql.indexOf("'already_paid'")<sql.indexOf("INSERT INTO public.ka_ching_debt_payment_audit"));
 assert.match(sql,/m.can_manage IS TRUE/);
});
