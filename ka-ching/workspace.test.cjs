
const test=require("node:test");
const assert=require("node:assert/strict");
const kc=require("./workspace.js");
const core=require("../membership-core.js");
const debt=require("../ka-ching-data.js");
const row={id:"a",person:"Sayang",name:"Fixture A",amount:"100.14",months:3,first_due_date:"2028-01-31",debt_type:"SPayLater"};
test("month-end instalments retain the anchor and leap day",()=>{
 const result=kc.snapshot({debts:[row],payments:[{debt_id:"a",due_date:"2028-02-29",paid:true}]});
 assert.deepEqual(result.records[0].schedule.map(x=>[x.due,x.amount,x.paid]),[
  ["2028-01-31",100.14,false],["2028-02-29",100.14,true],["2028-03-31",100.14,false]
 ]);
 assert.equal(result.records[0].provider,"SPayLater");
});
test("invalid dates and cents fail closed",()=>{
 assert.throws(()=>kc.addMonthsClamped("2027-02-29",1),/date/);
 assert.throws(()=>kc.amountCents("0.001"),/amount/);
 assert.equal(kc.amountCents("100.14"),10014);
});
test("strictly scopes membership, parent, history and owner ledger",async()=>{
 const data={
 finance_profile_memberships:[{person:"Sayang",can_manage:false}],
 debts:[row,{...row,id:"b",person:"Baby"}],
 debt_payments:[{debt_id:"a",due_date:row.first_due_date,paid:true},{debt_id:"b",due_date:row.first_due_date,paid:true}],
 finance_ledgers:{owner_id:"another",entries:[]},
 debt_history:[{id:"x",debt_id:"a",action:"added"},{id:"y",debt_id:"b",action:"added"}]};
 const calls=[];
 const client={auth:{getUser:async()=>({data:{user:{id:"mine"}}})},from(table){
 const q={select(){return q},order(){return q},limit(){return q},eq(...args){calls.push([table,...args]);return q},
 in(){return q},range(from,to){return Promise.resolve({data:data[table].slice(from,to+1)})},maybeSingle(){return q},then(fn){return Promise.resolve(fn({data:data[table]}))}};
 return q;
 }};
 const result=await kc.load(client,core,debt);
 assert.deepEqual(result.scope.manageable,[]);
 assert.deepEqual(result.commitments.records.map(x=>x.id),["a"]);
 assert.deepEqual(result.activity.map(x=>x.id),["x"]);
 assert.equal(result.rows,null);
 assert.deepEqual(calls.map(JSON.stringify).sort(),[["finance_profile_memberships","user_id","mine"],["finance_profile_memberships","user_id","mine"],["finance_ledgers","owner_id","mine"]].map(JSON.stringify).sort());
});
test("privileged keys and non-Supabase URLs rejected",()=>{
 const url=kc.PROJECT_ORIGIN;
 assert.equal(kc.config({url,key:"sb_secret_not-a-real-test-secret"}),null);
 assert.equal(kc.config({url:"https://testproject.supabase.co.invalid",key:"sb_publishable_mock_00000000000"}),null);
 assert.ok(kc.config({url,key:"sb_publishable_mock_00000000000"}));
 assert.equal(kc.config({url:"https://ixcvfcismkqwjpubbbpm.supabase.co",key:"sb_publishable_mock_00000000000"}),null);
 assert.equal(kc.config({url:"https://unrelated.supabase.co",key:"sb_publishable_mock_00000000000"}),null);
});
test("stored ledger never repurposes nonfinance rows",()=>{
 const income={id:"x",title:"fixture",section:"Finance",kind:"Income",amount:12.34,date:"2028-01-01"};
 assert.deepEqual(kc.filterLedger([income,{...income,section:"Personal"},null]),[income]);
 assert.throws(()=>kc.filterLedger([{...income,amount:12.345}]));
 assert.throws(()=>kc.filterLedger([income,{...income}]),/Duplicate ledger row/);
});

test("pagination reads beyond a short backend page and limits payment lookups",async()=>{
 const debts=Array.from({length:401},(_,i)=>({...row,id:"fixture-"+i}));
 const payments=[{debt_id:"fixture-400",paid:true,due_date:row.first_due_date}];
 const groups=[];
 const client={auth:{getUser:async()=>({data:{user:{id:"mine"}}})},from(table){
   let group;
   const q={select(){return q},order(){return q},eq(){return q},in(col,ids){assert.equal(col,"debt_id");group=ids;return q},
    range(start,end){const rows=table==="debts"?debts:payments.filter(p=>group.includes(p.debt_id));if(table==="debt_payments")groups.push(group.length);return Promise.resolve({data:rows.slice(start,Math.min(end+1,start+37))})},
    then(fn){return Promise.resolve(fn({data:[{person:"Sayang",can_manage:false}]}))}};
   return q;
 }};
 const result=await debt.load(client,core);
 assert.equal(result.debts.length,401);
 assert.equal(result.payments.length,1);
 assert.ok(groups.every(n=>n<=60));
});
