
(function(root) {
 "use strict";
 const deps = typeof module==="object"&&module.exports?require("./workspace.js"):root.KaChingWorkspace;
 const schemas={
  wallet:{name:"text",balanceCents:"cents",type:["Bank","E-wallet","Cash"]},
  transaction:{description:"text",amountCents:"positive",date:"date",flow:["Income","Expense"],walletId:"id",category:"text"},
  paylater:{name:"text",principalCents:"positive",feeCents:"cents",instalments:"months",due:"date"},
  commitment:{name:"text",amountCents:"positive",due:"date",frequency:["Once","Monthly"],occurrences:"months"},
  budget:{category:"text",limitCents:"positive",month:"month"},
  goal:{name:"text",targetCents:"positive",savedCents:"cents"},
  buy:{name:"text",priceCents:"cents",priority:["High","Medium","Low"],purchased:"bool"}
 };
 function validate(kind,value) {
   const schema=Object.hasOwn(schemas,kind) ? schemas[kind]:null;
   if(!schema) throw Error("Unsupported record type");
   const out={};
   for(const [key,type] of Object.entries(schema)) {
     const v=value?.[key];
     const ok=Array.isArray(type)?type.includes(v):{
       text:()=>typeof v==="string"&&!!v.trim()&&v.length<=100,
       id:()=>typeof v==="string"&&/^[a-zA-Z0-9_-]{1,100}$/.test(v),
       date:()=>{try{return deps.addMonthsClamped(v,0)===v}catch{return false}},
       month:()=>typeof v==="string"&&/^\d{4}-(0[1-9]|1[0-2])$/.test(v),
       bool:()=>typeof v==="boolean",
       months:()=>Number.isInteger(v)&&v>=1&&v<=120,
       positive:()=>Number.isSafeInteger(v)&&v>0&&v<=99999999999,
       cents:()=>Number.isSafeInteger(v)&&v>=0&&v<=99999999999
     }[type]();
     if(!ok)throw Error("Check "+key);
     out[key]=typeof v==="string"?v.trim():v;
   }
   return out;
 }
 function listFor(store) {
   return store.snapshot().filter(e=>Object.hasOwn(schemas,e.kind)).map(e=>({...e,payload:validate(e.kind,e.payload)}));
 }
 function record(store,{id,entityId=id,kind,...value}) {
   const payload=validate(kind,value), current=listFor(store);
   if(kind==="transaction"&&!current.some(e=>e.kind==="wallet"&&e.entityId===payload.walletId))
     throw Error("Select an existing wallet");
   if((kind==="transaction"||kind==="paylater") && current.some(e=>e.entityId===entityId&&e.kind===kind&&e.id!==id))
     throw Error("Existing financial entries cannot be replaced");
   if(kind==="budget"&&current.some(e=>e.kind==="budget"&&e.entityId!==entityId&&e.payload.month===payload.month&&e.payload.category.toLowerCase()===payload.category.toLowerCase()))
     throw Error("This category already has a budget for that month");
   return store.append({id,entityId,kind,payload});
 }
 function addPlanDates(payload) {
   const due=payload.due;
   const isPaylater=Number.isInteger(payload.instalments);
   const count=isPaylater?payload.instalments:payload.frequency==="Monthly"?payload.occurrences:1;
   const total=isPaylater?payload.principalCents+payload.feeCents:payload.amountCents*count;
   const base=Math.floor(total/count);
   return Array.from({length:count},(_,i)=>({due:deps.addMonthsClamped(due,i),
     amountCents:base+(i<total%count?1:0)}));
 }
 function snapshot(store,day){
   const events=listFor(store), month=day.slice(0,7);
   const active=events.filter(e=>e.kind==="transaction"&&e.payload.date<=day);
   const Wallets=Object.fromEntries(events.filter(e=>e.kind==="wallet").map(e=>[e.entityId,e.payload.balanceCents]));
   for(const {payload:p} of active) if(Object.hasOwn(Wallets,p.walletId)) Wallets[p.walletId]+=(p.flow==="Income"?1:-1)*p.amountCents;
   const monthly=active.filter(e=>e.payload.date.startsWith(month));
   const sum=(list,property)=>list.reduce((acc,e)=>acc+e.payload[property],0);
   return {events,Wallets,
     incomeCents:sum(monthly.filter(e=>e.payload.flow==="Income"),"amountCents"),
     expenseCents:sum(monthly.filter(e=>e.payload.flow==="Expense"),"amountCents"),
     budgets:events.filter(e=>e.kind==="budget"&&e.payload.month===month).map(e=>{
       const spent=sum(monthly.filter(x=>x.payload.flow==="Expense"&&x.payload.category.toLowerCase()===e.payload.category.toLowerCase()),"amountCents");
       return {entityId:e.entityId,spentCents:spent,remainingCents:e.payload.limitCents-spent};
     }),
     goals:events.filter(e=>e.kind==="goal").map(e=>({entityId:e.entityId,remainingCents:Math.max(0,e.payload.targetCents-e.payload.savedCents),progress:Math.min(100,Math.round(e.payload.savedCents*100/e.payload.targetCents))})),
     schedule:events.filter(e=>e.kind==="paylater"||e.kind==="commitment").flatMap(e=>addPlanDates(e.payload).map(x=>({...x,entityId:e.entityId}))).sort((a,b)=>a.due.localeCompare(b.due))
   };
 }
 const api=Object.freeze({schemas:Object.freeze(schemas),validate,record,snapshot,addPlanDates});
 if(typeof module==="object"&&module.exports)module.exports=api;
 else root.KaChingEntries=api;
})(globalThis);
