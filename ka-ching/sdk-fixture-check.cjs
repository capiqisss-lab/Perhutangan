/* Actual vendored Supabase SDK exercised against a fully intercepted fixture.
 * Nothing in this test reaches any real Supabase network service. */
const http=require("node:http"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||"playwright-core");
const {PROJECT_ORIGIN}=require("./workspace.js");
const root=path.resolve(__dirname,"..");
const fixtureUsers=[
 {id:"aab87da0-0000-4000-8000-000000000001",email:"fixture-a@example.test",aud:"authenticated",role:"authenticated",app_metadata:{},user_metadata:{},created_at:"2026-01-01T00:00:00Z"},
 {id:"aab87da0-0000-4000-8000-000000000002",email:"fixture-b@example.test",aud:"authenticated",role:"authenticated",app_metadata:{},user_metadata:{},created_at:"2026-01-01T00:00:00Z"}
];
const encode=data=>Buffer.from(JSON.stringify(data)).toString("base64url");
const token=user=>encode({alg:"HS256",typ:"JWT"})+"."+encode({sub:user.id,role:user.role,iss:"local-fixture-only",exp:Math.floor(Date.now()/1000)+3600})+".fixture-only";
const tokens=new Map(fixtureUsers.map(u=>[token(u),u]));
const fixtureDebit={
 a:{id:"d1",person:"Sayang",name:"Owner fixture only",amount:75,months:2,first_due_date:"2026-12-01",debt_type:"spaylater",created_at:"2026-01-01"},
 b:{id:"d2",person:"Baby",name:"Partner fixture only",amount:81,months:2,first_due_date:"2026-12-01",debt_type:"atomepaylater",created_at:"2026-02-01"},
 shared:{id:"d3",person:"Everyone",name:"Shared fixture",amount:23,months:1,first_due_date:"2026-12-21",debt_type:"sloan",created_at:"2026-03-01"}
};
const mime={".html":"text/html",".css":"text/css",".js":"application/javascript"};
const server=http.createServer((req,res)=>{
 const pathname=new URL(req.url,"http://localhost").pathname;
 if(pathname==="/ka-ching/config.preview.js"){res.writeHead(200,{"Content-Type":"application/javascript"});return res.end("window.KA_CHING_CONFIG="+JSON.stringify({url:PROJECT_ORIGIN,key:"sb_publishable_sdk_fixture_only"})+";");}
 const file=path.resolve(root,"."+pathname);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
 res.writeHead(200,{"Content-Type":mime[path.extname(file)]||"application/octet-stream"});res.end(fs.readFileSync(file));
});
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const origin="http://127.0.0.1:"+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true});
 try{
   for(const [i,fixture] of fixtureUsers.entries()){
    const ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:"reduce",serviceWorkers:"block"});
    const requests=[], failedPaths=[];
    let finishSignIn;const holdSignIn=new Promise(resolve=>{finishSignIn=resolve;});
    await ctx.route("**/*",async route=>{
      const req=route.request(),u=new URL(req.url());
      if(u.origin===origin)return route.continue();
      if(u.origin!==PROJECT_ORIGIN){failedPaths.push(u.origin);return route.abort();}
      const method=req.method(), api=u.pathname;
      const headers={"access-control-allow-origin":origin,"access-control-allow-headers":"authorization, apikey, content-type, x-client-info, x-supabase-api-version, accept-profile, content-profile, range, prefer","access-control-allow-methods":"GET,POST,OPTIONS","access-control-expose-headers":"content-range"};
      const send=(status,json)=>route.fulfill({status,headers,contentType:"application/json",body:JSON.stringify(json)});
      if(method==="OPTIONS")return route.fulfill({status:204,headers});
      requests.push(method+" "+api);
      const who=tokens.get((req.headers().authorization||"").replace(/^Bearer /,""));
      if(method==="POST" && api==="/auth/v1/token"){
        await holdSignIn;
        const entered=req.postDataJSON();
        const user=fixtureUsers.find(x=>x.email===entered.email && entered.password==="fixture-password-only");
        if(!user)return send(400,{message:"Invalid fixture credentials",error_code:"invalid_credentials"});
        const access_token=[...tokens].find(([_,x])=>x===user)[0];
        return send(200,{access_token,refresh_token:"fixture-refresh-not-real",expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,token_type:"bearer",user});
      }
      if(method==="GET" && api==="/auth/v1/user" && who)return send(200,who);
      if(method==="POST" && api==="/auth/v1/logout" && who)return route.fulfill({status:204,headers});
      if(method!=="GET" || !who){failedPaths.push(method+" "+api);return send(403,{message:"Not allowed in fixture"});}
      const owner=who.id===fixtureUsers[0].id, own=owner?fixtureDebit.a:fixtureDebit.b;
      const rows={
        finance_profile_memberships:[{person:own.person,can_manage:owner},{person:"Everyone",can_manage:true}],
        debts:[own,fixtureDebit.shared],
        debt_payments:[],
        finance_ledgers:owner?[{owner_id:who.id,entries:[{id:"balance",section:"Finance",kind:"Opening balance",title:"Local fixture",account:"Maybank",amount:150.5,date:"2026-12-01"}]}]:[],
        debt_history:[]
      };
      const table=api.replace("/rest/v1/","");
      if(!Object.hasOwn(rows,table)){failedPaths.push(api);return send(404,{message:"Unknown fixture table"});}
      if(table==="finance_ledgers" && u.searchParams.get("owner_id")!=="eq."+who.id)failedPaths.push("ledger owner filter absent");
      if(table==="finance_profile_memberships" && u.searchParams.get("user_id")!=="eq."+who.id)failedPaths.push("membership filter absent");
      const start=Number(u.searchParams.get("offset")||0);
      return send(200,rows[table].slice(start,start+Number(u.searchParams.get("limit")||200)));
    });
    const page=await ctx.newPage(); page.setDefaultTimeout(9000);
    const uncaught=[];page.on("pageerror",e=>uncaught.push(e.message));
    await page.goto(origin+"/ka-ching/index.html");
    await page.getByRole("button",{name:"Sign in",exact:true}).waitFor();
    assert.equal(requests.some(x=>x.includes("/rest/v1/")),false);
    await page.getByLabel("Email",{exact:true}).fill(fixture.email);
    await page.getByLabel("Password",{exact:true}).fill("fixture-password-only");
    await page.getByRole("button",{name:"Sign in",exact:true}).click();
    await page.getByRole("status").getByText("Signing in securely",{exact:false}).waitFor();
    finishSignIn();
    await page.getByRole("heading",{level:1,name:"Overview",exact:true}).waitFor();
    if(i===1)await page.getByText("No personal wallet ledger is available",{exact:false}).waitFor();
    await page.getByRole("navigation",{name:"Mobile finance navigation"}).getByRole("button",{name:"Commitments",exact:true}).click();
    await page.getByRole("button",{name:"Debts",exact:true}).click();
    await page.getByText(i===0?"Owner fixture only":"Partner fixture only",{exact:false}).first().waitFor();
    await page.getByText("Shared fixture",{exact:false}).first().waitFor();
    assert.equal(await page.getByText(i===0?"Partner fixture only":"Owner fixture only",{exact:false}).count(),0);
    await page.getByRole("combobox",{name:"Finance profile",exact:true}).selectOption("Everyone");
    await page.getByText("Shared fixture",{exact:false}).first().waitFor();
    assert.equal(await page.getByText(i===0?"Owner fixture only":"Partner fixture only",{exact:false}).count(),0);
    assert.deepEqual(failedPaths,[]);
    assert.deepEqual(uncaught,[]);
    assert.ok(requests.filter(x=>x.includes("/rest/v1/")).every(x=>x.startsWith("GET ")));
    await ctx.close();
   }
   console.log("PASS: actual Supabase SDK with mocked HTTP; two isolated signed-in profiles and Shared; no financial writes");
 } finally { await browser.close(); }
})().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>server.close());
