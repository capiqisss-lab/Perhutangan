/* Review adapter only. Not in the Pages build; no live write client uses it. */
"use strict";
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
function createPaymentActions(client,core) {
 if(!client||typeof client.rpc!=="function")throw new TypeError("Approved client required");
 const inflight=new Map();
 function markPaid(scope, record, installment) {
  if(!scope?.userId||!record||!core.manages(scope,record.person))return Promise.reject(Error("Payment management is unavailable for this profile"));
  const slot=record.schedule?.find(x=>x.number===installment);
  if(!uuid.test(record.id||"")||!Number.isSafeInteger(installment)||installment<1||!slot||!/^\d{4}-\d{2}-\d{2}$/.test(slot.due))
    return Promise.reject(Error("Choose an existing instalment"));
  const key=scope.userId+":"+record.id+":"+slot.due;
  if(inflight.has(key))return inflight.get(key);
  const task=Promise.resolve().then(async()=>{
    const result=await client.rpc("ka_ching_mark_debt_installment_paid",{
      p_debt_id:record.id,p_installment_number:installment,p_expected_due_date:slot.due
    });
    if(result.error)throw Error("Payment was not confirmed. Refresh before trying again.");
    const row=Array.isArray(result.data)&&result.data.length===1?result.data[0]:null;
    if(!row||!uuid.test(row.payment_id||"")||row.due_date!==slot.due||!["marked_paid","already_paid"].includes(row.outcome))
      throw Error("Payment receipt could not be verified. Refresh before trying again.");
    return row.outcome;
  }).finally(()=>inflight.delete(key));
  inflight.set(key,task);
  return task;
 }
 return Object.freeze({markPaid});
}
module.exports={createPaymentActions};
