/* Authenticated Ka-Ching. This candidate only reads existing finance records. */
(function() {
 "use strict";
 const h=React.createElement, {useState,useEffect,useRef}=React;
 const root=ReactDOM.createRoot(document.getElementById("root"));
 const waitingMs=15000, requestMs=10000;
 const isTimeout=e=>e?.name==="TimeoutError" || e?.name==="AbortError";
 async function bounded(work) {
   let timer;
   try {return await Promise.race([Promise.resolve().then(work),new Promise((_,reject)=>{
     timer=setTimeout(()=>reject(new DOMException("Request timed out","TimeoutError")),waitingMs);
   })]);} finally {clearTimeout(timer);}
 }
 function Gate({children}) {
  const cfg=KaChingWorkspace.config(window.KA_CHING_CONFIG);
  const [client]=useState(()=>cfg&&window.supabase?.createClient(cfg.url,cfg.key,{
   auth:{storageKey:"ka-ching-auth-v2",flowType:"pkce",detectSessionInUrl:false},
   global:{fetch:(input,init)=>{
      const target=new URL(typeof input==="string"?input:input.url);
      const method=(init?.method||input?.method||"GET").toUpperCase();
      if(target.origin!==cfg.url||(!target.pathname.startsWith("/auth/v1/")&&method!=="GET"&&method!=="HEAD"))
       return Promise.reject(Error("Write unavailable in this candidate"));
      const deadline=AbortSignal.timeout(requestMs), original=init?.signal||input?.signal;
      return fetch(input,{...init,signal:original?AbortSignal.any([original,deadline]):deadline,cache:"no-store"});
   }}
  }));
  const [state,setState]=useState({status:client?"checking":"unconfigured"});
  const seq=useRef(0), expires=useRef(0);
  function failure(version,error) {
   if(version===seq.current)setState({status:"error",slow:isTimeout(error)});
  }
  async function reload() {
   const version=++seq.current;
   expires.current=0;
   setState({status:"checking"});
   try {
    const dataSet=await bounded(async()=>{
     const {data,error}=await client.auth.getSession();
     if(error)throw error;
     if(!data?.session||version!==seq.current)return null;
     return KaChingWorkspace.load(client,MembershipCore,KaChingData);
    });
    if(version!==seq.current)return;
    if(dataSet){expires.current=Date.now()+60000;setState({status:"ready",data:dataSet});}
    else setState({status:"signed-out"});
   } catch(error){failure(version,error);}
  }
  useEffect(()=>{
   if(!client)return;
   let timer,active=true;
   const {data:{subscription}}=client.auth.onAuthStateChange(event=>{
    if(!active||event==="TOKEN_REFRESHED")return;
    clearTimeout(timer);
    if(event==="SIGNED_OUT"){++seq.current;expires.current=0;setState({status:"signed-out"});return;}
    timer=setTimeout(()=>{if(active)void reload();},0);
   });
   function revalidate(){if(active&&document.visibilityState==="visible"&&expires.current&&Date.now()>=expires.current)void reload();}
   document.addEventListener("visibilitychange",revalidate);
   window.addEventListener("focus",revalidate);
   return ()=>{active=false;++seq.current;clearTimeout(timer);subscription.unsubscribe();document.removeEventListener("visibilitychange",revalidate);window.removeEventListener("focus",revalidate);};
  },[client]);
  async function login(event){
   event.preventDefault();
   const form=event.currentTarget, values=new FormData(form);
   const email=String(values.get("email")||"").trim(),password=String(values.get("password")||"");
   form.reset();
   const version=++seq.current;
   setState({status:"signing-in"});
   try{
    const {error}=await bounded(()=>client.auth.signInWithPassword({email,password}));
    if(error&&version===seq.current){
     if(error.status===400||error.status===401)setState({status:"signed-out",failed:true});
     else failure(version,error);
    }
   }catch(error){failure(version,error);}
  }
  async function signOut(){
   const version=++seq.current;
   expires.current=0;
   setState({status:"signing-out"});
   try{
    const {error}=await bounded(()=>client.auth.signOut({scope:"local"}));
    if(version===seq.current)setState({status:error?"error":"signed-out"});
   }catch(error){failure(version,error);}
  }
  if(state.status==="ready")return children({bundle:state.data,refresh:reload,signOut});
  const messages={"checking":"Checking your session and finance access…","signing-in":"Signing in securely…","signing-out":"Signing out…"};
  const waiting=messages[state.status];
  return h("main",{className:"kc-auth panel"+(waiting?" kc-auth--loading":""),"aria-busy":!!waiting},
    h("h1",null,"Ka-Ching"),h("p",null,"Private finance workspace"),
    waiting&&h("div",{role:"status",className:"kc-auth-status"},h("span",{className:"kc-auth-spinner","aria-hidden":"true"}),waiting),
    state.status==="unconfigured"&&h("p",{role:"status"},"This build has no verified Supabase configuration. No records were fetched."),
    state.status==="error"&&h(React.Fragment,null,
     h("p",{role:"alert"},state.slow?"This took longer than expected. No records are shown.":"Could not verify finance access. No records are shown."),
     h("div",{className:"kach-inline"},h("button",{type:"button",className:"control-button primary",onClick:reload},"Retry"),
      h("button",{type:"button",className:"control-button",onClick:signOut},"Sign out"))),
    state.status==="signed-out"&&h("form",{className:"kach-inline",onSubmit:login},
     state.failed&&h("p",{role:"alert"},"Sign-in unsuccessful. Check your account details and try again."),
     h("label",null,"Email",h("input",{name:"email",type:"email",autoComplete:"username",required:true})),
     h("label",null,"Password",h("input",{name:"password",type:"password",autoComplete:"current-password",required:true})),
     h("button",{className:"control-button primary",type:"submit"},"Sign in")));
 }
 window.mountKaChing=function(App){root.render(h(Gate,null,props=>h(App,{...props,key:props.bundle.identity})));};
})();
