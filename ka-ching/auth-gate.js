/* Authenticated Ka-Ching. This candidate only reads existing finance records. */
(function() {
  "use strict";
  const h = React.createElement;
  const {useState,useEffect,useRef}=React;
  const root=ReactDOM.createRoot(document.getElementById("root"));
  function Gate({children}) {
    const cfg=KaChingWorkspace.config(window.KA_CHING_CONFIG);
    const [client]=useState(()=>cfg && window.supabase?.createClient(cfg.url,cfg.key,{
      auth:{storageKey:"ka-ching-auth-v2",flowType:"pkce",detectSessionInUrl:false},
      global:{fetch:(input,init)=>{
        const target=new URL(typeof input==="string"?input:input.url);
        const method=(init?.method||input?.method||"GET").toUpperCase();
        if(target.origin!==cfg.url || (!target.pathname.startsWith("/auth/v1/") && method!=="GET" && method!=="HEAD"))
          return Promise.reject(Error("Write unavailable in this candidate"));
        return fetch(input,{...init,cache:"no-store"});
      }}
    }));
    const [state,setState]=useState({status:client?"checking":"unconfigured"});
    const seq=useRef(0);
    const expires=useRef(0);
    async function reload({clear=true}={}) {
      const version=++seq.current;
      if(clear) setState({status:"checking"});
      try {
        const {data,error}=await client.auth.getSession();
        if(version!==seq.current) return;
        if(error||!data?.session) {setState({status:"signed-out"});return;}
        const dataSet=await KaChingWorkspace.load(client,MembershipCore,KaChingData);
        if(version===seq.current) {expires.current=Date.now()+60_000;setState({status:"ready",data:dataSet});}
      } catch {
        if(version===seq.current) setState({status:"error"});
      }
    }
    useEffect(()=>{
      if(!client)return;
      let timer,active=true;
      const {data:{subscription}}=client.auth.onAuthStateChange((event)=>{
        if(!active || event==="TOKEN_REFRESHED")return;
        clearTimeout(timer);
        if(event==="SIGNED_OUT") {++seq.current;setState({status:"signed-out"});return;}
        timer=setTimeout(()=>{if(active)void reload();},0);
      });
      function revalidate(){ if(active && document.visibilityState==="visible" && expires.current && Date.now()>=expires.current){expires.current=0;void reload();} }
      document.addEventListener("visibilitychange", revalidate);
      window.addEventListener("focus",revalidate);
      return ()=>{active=false;++seq.current;clearTimeout(timer);subscription.unsubscribe();document.removeEventListener("visibilitychange",revalidate);window.removeEventListener("focus",revalidate);};
    },[client]);
    async function login(event) {
      event.preventDefault();
      const form=event.currentTarget, values=new FormData(form);
      const email=String(values.get("email")||"").trim(), password=String(values.get("password")||"");
      form.reset();
      setState({status:"signing-in"});
      try {
        const {error}=await client.auth.signInWithPassword({email,password});
        if(error) setState({status:"signed-out",failed:true});
      } catch {setState({status:"signed-out",failed:true});}
    }
    async function signOut() {
      ++seq.current;
      setState({status:"checking"});
      try {
        const {error}=await client.auth.signOut({scope:"local"});
        setState({status:error?"error":"signed-out"});
      } catch {setState({status:"error"});}
    }
    if(state.status==="ready")return children({bundle:state.data,refresh:reload,signOut});
    const loginState=state.status==="signed-out"||state.status==="signing-in";
    return h("main",{className:"kc-auth panel"},
      h("h1",null,"Ka-Ching"), h("p",null,"Private finance workspace"),
      state.status==="unconfigured"&&h("p",{role:"status"},"This build has no verified Supabase configuration. No records were fetched."),
      state.status==="checking"&&h("p",{role:"status"},"Checking your session and finance access…"),
      state.status==="error"&&h(React.Fragment,null,h("p",{role:"alert"},"Could not verify finance access. No records are shown."),
        h("button",{type:"button",className:"control-button",onClick:()=>reload()},"Retry"),
        h("button",{type:"button",className:"control-button",onClick:signOut},"Sign out")),
      loginState&&h("form",{className:"kach-inline",onSubmit:login},
        state.failed&&h("p",{role:"alert"},"Sign-in unsuccessful. Check your account details and try again."),
        h("label",null,"Email",h("input",{name:"email",type:"email",autoComplete:"username",required:true})),
        h("label",null,"Password",h("input",{name:"password",type:"password",autoComplete:"current-password",required:true})),
        h("button",{className:"control-button primary",disabled:state.status==="signing-in",type:"submit"},state.status==="signing-in"?"Signing in…":"Sign in")));
  }
  window.mountKaChing=function(App) {
    root.render(h(Gate,null,props=>h(App,{...props,key:props.bundle.identity})));
  };
})();
