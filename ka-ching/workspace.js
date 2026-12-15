/* Ka-Ching adapter. No service key and no writes to legacy tables. */
(function(root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KaChingWorkspace = api;
})(typeof self !== "undefined" ? self : globalThis, function() {
  "use strict";
  const PROJECT_ORIGIN = "https://srylmabptotkxfsyrtgd.supabase.co";
  const providerNames = Object.freeze({
    atomepaylater:"Atome PayLater", atomeloan:"Atome Loan", atomecard:"Atome Card",
    spaylater:"SPayLater", sloan:"SLoan", tiktokpaylater:"TikTok PayLater",
    tiktokloan:"TikTok Loan", boostpaylater:"Boost PayLater", other:"Other"
  });
  const validDate = (value) => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + "T00:00:00Z");
    return Number.isFinite(+date) && date.toISOString().slice(0,10) === value;
  };
  function addMonthsClamped(date, offset) {
    if (!validDate(date)) throw Error("Invalid due date");
    const [year, month, day] = date.split("-").map(Number);
    const next = new Date(Date.UTC(year, month - 1 + offset, 1));
    const finalDay = new Date(Date.UTC(next.getUTCFullYear(),next.getUTCMonth()+1,0)).getUTCDate();
    next.setUTCDate(Math.min(day, finalDay));
    return next.toISOString().slice(0,10);
  }
  function amountCents(value) {
    const str = String(value ?? "");
    if (!/^\d{1,10}(\.\d{1,2})?$/.test(str)) throw Error("Invalid RM amount");
    const [whole, frac = ""] = str.split(".");
    return Number(whole) * 100 + Number(frac.padEnd(2,"0"));
  }
  function snapshot(source) {
    const paid = new Set(source.payments.filter(p=>p.paid===true).map(p=>JSON.stringify([String(p.debt_id),p.due_date])));
    return {syncedAt:new Date().toISOString(),paymentsVerified:true,records:source.debts.map(row=>{
      const id=String(row.id), months=Number(row.months), amount=amountCents(row.amount)/100;
      if(!Number.isInteger(months)||months<1||months>600||amount<=0||!validDate(row.first_due_date)) throw Error("Invalid legacy debt schedule");
      const debtType=String(row.debt_type||"other").toLowerCase().replace(/[\s_-]/g,"");
      const provider=Object.hasOwn(providerNames,debtType)?providerNames[debtType]:"Other";
      return {id, person:String(row.person), name:String(row.name||"Commitment"), provider, debtType,
        note:String(row.note||""), isUmi:false, monthlyAmount:amount,
        schedule:Array.from({length:months},(_,i)=>{
          const due=addMonthsClamped(row.first_due_date,i);
          return {number:i+1,due,amount,paid:paid.has(JSON.stringify([id,due]))};
        })};
    })};
  }
  async function readUser(client) {
    const result=await client.auth.getUser();
    return result.error?null:result.data?.user??null;
  }
  const ledgerKinds = new Set(["Opening balance","Income","Expense","Debt repayment","Budget","Daily budget","Savings goal"]);
  function filterLedger(entries) {
    if (!Array.isArray(entries)) throw Error("Invalid ledger data");
    const seen=new Set();
    return entries.filter(row=>row && row.section==="Finance" && ledgerKinds.has(row.kind)).map(row=>{
      if(typeof row.id!=="string"||typeof row.title!=="string"||!Number.isFinite(row.amount)||row.amount<0||
        (row.date && !validDate(row.date))) throw Error("Invalid ledger row");
      amountCents(row.amount);
      if(seen.has(row.id))throw Error("Duplicate ledger row");
      seen.add(row.id);
      return row;
    });
  }
  async function load(client, core, debts) {
    const user=await readUser(client);
    if(!user) throw Error("Sign in required");
    const [source,ledger,history]=await Promise.all([
      debts.load(client,core),
      client.from("finance_ledgers").select("owner_id,entries").eq("owner_id",user.id).maybeSingle(),
      // Limit the requested columns; old_data/new_data may contain unrelated personal fields.
      client.from("debt_history").select("id,debt_id,action,created_at").order("created_at",{ascending:false}).limit(100)
    ]);
    if (source.scope.userId!==user.id) throw Error("Session changed");
    const ids=new Set(source.debts.map(debt=>String(debt.id)));
    const current=await readUser(client);
    if(current?.id!==user.id) throw Error("Session changed");
    let rows=null;
    let ledgerStatus=ledger.error || (ledger.data && ledger.data.owner_id!==user.id)?"unavailable":ledger.data?"available":"not-shared";
    if(ledgerStatus==="available"){try{rows=filterLedger(ledger.data.entries);}catch{ledgerStatus="unavailable";}}
    const activity=history.error?null:(history.data||[]).filter(row=>ids.has(String(row.debt_id))).map(row=>({
      id:String(row.id),debtId:String(row.debt_id),action:String(row.action),occurredAt:row.created_at,
      debtName:source.debts.find(debt=>String(debt.id)===String(row.debt_id))?.name||"Commitment"
    }));
    return {identity:user.id,scope:source.scope,commitments:snapshot(source),rows,ledgerStatus,activity};
  }
  function config(value) {
    if(!value || value.url!==PROJECT_ORIGIN || typeof value.key!=="string") return null;
    const key=value.key;
    try {
      if(/^sb_publishable_[\w-]{16,}$/.test(key)) return {url:value.url,key};
      const parts=key.split(".");
      const payload=JSON.parse(atob(parts[1].replace(/-/g,"+").replace(/_/g,"/")));
      if(parts.length===3 && payload.role==="anon" && payload.ref===new URL(value.url).hostname.split(".")[0]) return {url:value.url,key};
    } catch {}
    return null;
  }
  return Object.freeze({load,snapshot,addMonthsClamped,amountCents,filterLedger,config,PROJECT_ORIGIN});
});
