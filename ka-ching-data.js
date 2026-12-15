
/* Read-only adapter for existing Perhutangan. RLS remains mandatory. */
(function(root) {
  "use strict";
  const PAGE = 200, LIMIT=20000;
  async function pages(query) {
    const out=[];
    for(let start=0; start<=LIMIT;) {
      const {data,error}=await query().range(start,start+PAGE-1);
      if(error)throw error;
      if(!Array.isArray(data))throw Error("Invalid query result");
      if(!data.length)return out;
      out.push(...data);
      if(out.length>LIMIT)break;
      start+=data.length;
    }
    throw Error("Too many results to verify");
  }
  async function membership(client,core,uid) {
    const {data,error}=await client.from("finance_profile_memberships")
      .select("person,can_manage").eq("user_id",uid);
    if(error)throw error;
    const scope=core.buildScope(uid,data);
    if(!scope.allowed.length)throw Error("No authorized finance profiles");
    return scope;
  }
  async function load(client, core) {
    const {data: auth,error: authError}=await client.auth.getUser();
    if(authError || !auth?.user?.id)throw Error("Sign in required");
    const uid=auth.user.id;
    const scope=await membership(client,core,uid);
    const debts=await pages(()=>client.from("debts")
      .select("id,person,name,amount,months,first_due_date,note,created_at,debt_type")
      .order("created_at",{ascending:false}).order("id",{ascending:true}));
    const records=core.filterRows(scope,debts);
    const ids=new Set(records.map(row=>String(row.id)));
    const keys=[...ids], payments=[];
    for(let index=0;index<keys.length;index+=60) {
      const group=keys.slice(index,index+60);
      payments.push(...await pages(()=>client.from("debt_payments").select("id,debt_id,due_date,paid")
        .in("debt_id",group).order("id",{ascending:true})));
      if(payments.length>LIMIT)throw Error("Too many payments to verify");
    }
    const current=await client.auth.getUser();
    if(current.error || current.data?.user?.id!==uid)throw Error("Session changed");
    const latest=await membership(client,core,uid);
    const unchanged=(a,b)=>a.length===b.length&&a.every(value=>b.includes(value));
    if(!unchanged(scope.allowed,latest.allowed)||!unchanged(scope.manageable,latest.manageable))throw Error("Profile access changed");
    return {scope:latest,debts:records,payments:core.filterByParent(latest,payments,ids)};
  }
  const api=Object.freeze({load});
  if(typeof module==="object" && module.exports)module.exports=api;
  else root.KaChingData=api;
})(typeof self!=="undefined"?self:this);
