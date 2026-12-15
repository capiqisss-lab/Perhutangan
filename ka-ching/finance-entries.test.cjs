
const test=require("node:test");
const assert=require("node:assert/strict");
const {createMemory}=require("./storage.js"), finance=require("./finance-entries.js");
const store=()=>createMemory({ownerId:"synthetic-owner"});
test("wallet and budget calculations exclude future transactions; replay doesn't double count",()=>{
 const s=store();
 finance.record(s,{id:"wallet",kind:"wallet",name:"Fixture bank",type:"Bank",balanceCents:50000});
 finance.record(s,{id:"budget",kind:"budget",category:"Food",month:"2028-01",limitCents:10000});
 const expense={id:"txn",kind:"transaction",description:"Fixture",flow:"Expense",date:"2028-01-11",walletId:"wallet",amountCents:1234,category:"food"};
 finance.record(s,expense); finance.record(s,expense);
 finance.record(s,{...expense,id:"future",date:"2028-01-30"});
 const result=finance.snapshot(s,"2028-01-20");
 assert.equal(result.Wallets.wallet,48766);
 assert.equal(result.expenseCents,1234);
 assert.equal(result.budgets[0].remainingCents,8766);
 assert.throws(()=>finance.record(s,{...expense,id:"replacement",entityId:"txn"}),/cannot be replaced/);
});
test("PayLater fee and rounding distribute exact cents; monthly commitments clamp dates",()=>{
 const s=store();
 finance.record(s,{id:"p",kind:"paylater",name:"Fixture",principalCents:10000,feeCents:1,instalments:3,due:"2028-01-31"});
 finance.record(s,{id:"c",kind:"commitment",name:"Fixture",amountCents:2200,due:"2028-01-31",frequency:"Monthly",occurrences:3});
 const result=finance.snapshot(s,"2028-01-20");
 assert.deepEqual(result.schedule.filter(x=>x.entityId==="p").map(x=>[x.due,x.amountCents]),[["2028-01-31",3334],["2028-02-29",3334],["2028-03-31",3333]]);
 assert.equal(result.schedule.filter(x=>x.entityId==="c").reduce((acc,x)=>acc+x.amountCents,0),6600);
});
test("savings and buy records don't change wallet balances",()=>{
 const s=store();
 finance.record(s,{id:"g",kind:"goal",name:"Fixture goal",targetCents:5000,savedCents:1250});
 finance.record(s,{id:"b",kind:"buy",name:"Fixture",priceCents:1000,priority:"High",purchased:true});
 const result=finance.snapshot(s,"2028-01-20");
 assert.deepEqual(result.Wallets,{});
 assert.deepEqual(result.goals,[{entityId:"g",remainingCents:3750,progress:25}]);
});
test("rejects invalid transaction and calendar input",()=>{
 const s=store();
 assert.throws(()=>finance.record(s,{id:"bad",kind:"budget",category:"food",limitCents:100,month:"2028-13"}),/month/);
 assert.throws(()=>finance.record(s,{id:"bad",kind:"transaction",description:"Fixture",amountCents:100,date:"2028-01-01",flow:"Income",walletId:"absent",category:"Other"}),/existing wallet/);
});
