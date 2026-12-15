
const http=require('node:http'), fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'playwright-core');
const root=path.resolve(__dirname,'..');
const fixture=String.raw`
window.KA_CHING_CONFIG={url:"https://srylmabptotkxfsyrtgd.supabase.co",key:"sb_publishable_fixture0000000000"};
window.supabase={createClient(){
 let eventHandler, session=JSON.parse(sessionStorage.getItem("fixture-auth")||"null");
 const a={id:"fixture-owner"}, b={id:"fixture-other"};
 const data = {
    finance_profile_memberships:[{person:"Sayang",can_manage:false},{person:"Everyone",can_manage:true}],
    debts:[{id:"a",person:"Sayang",name:"Fixture private debt",amount:"123.45",months:3,first_due_date:"2028-01-31",debt_type:"spaylater"},
           {id:"b",person:"Baby",name:"Out-of-scope debt",amount:"99.11",months:3,first_due_date:"2028-01-31"}],
    debt_payments:[{debt_id:"a",due_date:"2028-01-31",paid:true}],
    finance_ledgers:{owner_id:a.id,entries:[{id:"cash",section:"Finance",kind:"Opening balance",title:"Fixture balance",amount:882.19,account:"Maybank",date:"2026-12-01"}]},
    debt_history:[{id:"c",debt_id:"a",action:"instalment_paid",created_at:"2026-12-15T00:00:00Z"}]
 };
 return {
    auth:{
      getSession:async()=>({data:{session}}),
      getUser:async()=>({data:{user:session?.user||null}}),
      onAuthStateChange(callback){eventHandler=callback;queueMicrotask(()=>callback("INITIAL_SESSION"));return{data:{subscription:{unsubscribe(){}}}}},
      async signInWithPassword({email,password}){if(password!=="synthetic-qa-only")return{error:{message:"wrong",status:400}};
        session={user:email==="owner@example.test"?a:b}; sessionStorage.setItem("fixture-auth",JSON.stringify(session));eventHandler("SIGNED_IN");return{}},
      async signOut(){session=null;sessionStorage.removeItem("fixture-auth");eventHandler("SIGNED_OUT");return{}}
    },
    from(table){
      const value=table==="finance_profile_memberships" && session?.user.id===b.id?[]:data[table];
      const q={select(){return q},order(){return q},limit(){return q},eq(){return q},maybeSingle(){return q},in(){return q},range(from,to){return Promise.resolve({data:value.slice(from,to+1),error:null});},
        then(callback){return Promise.resolve(callback({data:value,error:null}));}};
      return q;
    }
 };
}};`;
const mimes={'.js':'text/javascript','.html':'text/html','.css':'text/css'};
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname;
 if(name==='/ka-ching/config.preview.js'){res.writeHead(200,{'Content-Type':'text/javascript'});return res.end(fixture);}
 const file=path.resolve(root,'.'+name);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
 res.writeHead(200,{'Content-Type':mimes[path.extname(file)]||'application/octet-stream'});res.end(fs.readFileSync(file));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true});
 try{
  for(const width of [390,768,1440]){
   const page=await browser.newPage({viewport:{width,height:820},reducedMotion:"reduce"});
   const errors=[];page.setDefaultTimeout(6500);page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message)});
   await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
   await page.goto(origin+'/ka-ching/index.html');
   const submit=async(email,password)=>{
    await page.getByLabel('Email',{exact:true}).fill(email);
    await page.getByLabel('Password',{exact:true}).fill(password);
    await page.getByRole('button',{name:'Sign in',exact:true}).click();
   };
   assert.equal(await page.getByText('Fixture private debt').count(),0);
   await submit('owner@example.test','wrong');
   await page.getByRole('alert').getByText('Sign-in unsuccessful.',{exact:false}).waitFor();
   await submit('owner@example.test','synthetic-qa-only');
   await page.getByRole('heading',{name:'Overview',exact:true}).waitFor();
   const nav=async(name)=>{
    const navs=page.getByRole('navigation',{name:/^Finance navigation$|Mobile finance navigation/});
    const target=navs.getByRole('button',{name,exact:true});
    if(await target.count() && await target.first().isVisible()) return target.first().click();
    const mobile=page.getByRole('navigation',{name:'Mobile finance navigation'});
    const direct=mobile.getByRole('button',{name,exact:true});
    if(await direct.count())return direct.click();
    await mobile.getByRole('button',{name:'More',exact:true}).click();
    return page.getByRole('navigation',{name:'More finance sections'}).getByRole('button',{name,exact:true}).click();
   };
   for (const name of ['Commitments','Wallets','Payments','Insights','Budgets','Goals','To Buy','Settings']){
     await nav(name);
     await page.getByRole('heading',{name,exact:true,level:1}).waitFor();
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+name+' at '+width);
     if(name==='Payments'){ assert.equal(await page.getByRole('button',{name:'Add transaction',exact:true}).count(),0);assert.equal(await page.getByText('Incoming transaction review',{exact:true}).count(),0); }
     if(name==='Wallets'){
       const card=page.getByRole('button',{name:'Flip Maybank wallet card',exact:true});
       await card.click();
       assert.equal(await card.getAttribute('aria-pressed'),'true');
       const press={bubbles:true,isPrimary:true,pointerType:'touch',pointerId:21,clientY:100};
       await card.dispatchEvent('pointerdown',{...press,clientX:180});
       await card.dispatchEvent('pointermove',{...press,clientX:90});
       await card.dispatchEvent('pointerup',{...press,clientX:85});
       await page.getByRole('button',{name:'Flip RHB Bank wallet card',exact:true}).waitFor();
       await page.getByRole('button',{name:'Previous wallet',exact:true}).click();
       await card.waitFor();
       const minimum=await page.locator('.adaptive-nav button:visible').first().evaluate(e=>e.getBoundingClientRect().height);
       assert.ok(minimum>=48,'navigation target under 48px');
     }
     if(name==='Commitments'){
       await page.getByRole('button',{name:'Debts',exact:true}).click();
       assert.ok(await page.getByText('Fixture private debt',{exact:false}).count());
       assert.equal(await page.getByText("Out-of-scope debt").count(),0);
       const profiles=page.getByRole("combobox",{name:"Finance profile",exact:true});
       assert.equal(await profiles.locator("option").count(),3);
       await profiles.selectOption("Everyone");
       assert.equal(await page.getByText("Fixture private debt",{exact:false}).count(),0);
       await profiles.selectOption("Sayang");
       await page.getByText("Fixture private debt",{exact:false}).first().waitFor();
     }
     if(name==='To Buy'){
       await page.getByLabel('Item name').fill('Synthetic headphones');
       await page.getByLabel('Price (RM)').fill('10.12');
       await page.getByRole('button',{name:'+ Add item',exact:true}).click();
       await page.getByText('Synthetic headphones',{exact:true}).waitFor();
       await page.reload();
       await page.getByRole('heading',{name:'Overview',exact:true}).waitFor();
       await nav('To Buy');
       await page.getByText('Synthetic headphones',{exact:true}).waitFor();
     }
   }
   await page.getByRole("checkbox",{name:"Animations",exact:true}).uncheck();
   assert.equal(await page.locator(".kach-workspace").getAttribute("data-motion"),"off");
   await page.reload();
   await page.getByRole("heading",{name:"Overview",exact:true}).waitFor();
   assert.equal(await page.locator(".kach-workspace").getAttribute("data-motion"),"off");
   await nav("Settings");
   await page.getByRole('button',{name:'Sign out',exact:true}).click();
   await submit('nonmember@example.test','synthetic-qa-only');
   await page.getByRole('alert').getByText('Could not verify finance access.',{exact:false}).waitFor();
   assert.equal(await page.getByText('Fixture private debt').count(),0);
   assert.deepEqual(errors,[]);
   await page.close();
   console.log(width+'px: authentication, membership, layouts, To Buy persistence PASS with mock data');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
