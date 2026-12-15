const test=require("node:test");
const assert=require("node:assert/strict");
const {createMemory}=require("./storage.js");
const item={id:"op1",entityId:"thing",kind:"buy",payload:{amountCents:1234,title:"Fixture"}};
test("same ID is idempotent regardless of payload key order",()=>{
 const store=createMemory({ownerId:"one"});
 const before=store.append(item);
 assert.deepEqual(store.append({...item,payload:{title:"Fixture",amountCents:1234}}),before);
 assert.throws(()=>store.append({...item,payload:{amountCents:10}}),/conflict/);
 assert.equal(store.list().length,1);
});
test("keeps history and latest revision in separate views",()=>{
 const store=createMemory({ownerId:"one"});
 store.append(item);
 store.append({...item,id:"op2",payload:{amountCents:1000}});
 assert.equal(store.snapshot()[0].payload.amountCents,1000);
 assert.deepEqual(store.list().map(x=>x.payload.amountCents),[1234,1000]);
});
test("isolates owners and rejects foreign owner tags",()=>{
 const a=createMemory({ownerId:"one"}),b=createMemory({ownerId:"two"});
 a.append(item);
 assert.deepEqual(b.list(),[]);
 assert.throws(()=>b.append({...item,ownerId:"one"}),TypeError);
});
test("rejects fractional cents and does not retain input/output references",()=>{
 const store=createMemory({ownerId:"one"});
 const payload={amountCents:1234};
 const output=store.append({...item,payload});
 payload.amountCents=2;
 output.payload.amountCents=3;
 assert.equal(store.list()[0].payload.amountCents,1234);
 assert.throws(()=>store.append({...item,id:"op2",payload:{amountCents:1.5}}),TypeError);
});
