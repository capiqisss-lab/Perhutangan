/* Assemble a dedicated Ka-Ching folder for an authorized Pages release.
 * No connection, publication, database migration, or credentials discovery. */
const fs=require("node:fs"), path=require("node:path");
const {config,PROJECT_ORIGIN}=require("./workspace.js");
const root=path.resolve(__dirname,"..");
function build(destination) {
  const tracked=fs.readFileSync(path.join(root,"config.production.js"),"utf8");
  const fields=Object.fromEntries([...tracked.matchAll(/^window\.NEXUS_SUPABASE_(URL|KEY)\s*=\s*["']([^"'\r\n]+)["'];\s*$/gm)].map(m=>[m[1],m[2]]));
  const cfg=config({url:fields.URL,key:fields.KEY});
  if(!cfg || cfg.url!==PROJECT_ORIGIN)throw Error("Tracked public backend configuration is not the approved Capiq Development target");
  const out=path.resolve(destination), app=path.join(out,"ka-ching");
  if(fs.existsSync(out))throw Error("Choose a new empty output destination");
  fs.mkdirSync(app,{recursive:true});
  for(const file of ["index.html","react.js","react-dom.js","supabase.js","SUPABASE-LICENSE","style.css","app.js","workspace.js","auth-gate.js"])
    fs.copyFileSync(path.join(__dirname,file),path.join(app,file));
  for(const file of ["membership-core.js","ka-ching-data.js"])
    fs.copyFileSync(path.join(root,file),path.join(out,file));
  // Supabase anon/publishable browser configuration only, never service keys.
  fs.writeFileSync(path.join(app,"config.preview.js"),"window.KA_CHING_CONFIG = "+JSON.stringify(cfg)+";\n");
}
if(require.main===module){ if(process.argv.length!==3)throw Error("Pass a new output directory"); build(process.argv[2]); }
module.exports={build};
