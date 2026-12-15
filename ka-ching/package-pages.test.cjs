const fs=require("node:fs"),os=require("node:os"),path=require("node:path"),test=require("node:test"),assert=require("node:assert/strict");
const {build}=require("./package-pages.cjs");
const {config,PROJECT_ORIGIN}=require("./workspace.js");
test("separate Pages bundle contains only approved backend config and runtime files",t=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"kc-test-"));
  // Test runner temp only, leave a receipt-free synthetic build if cleanup is not authorized.
  const dest=path.join(tmp,"package");
  build(dest);
  assert.deepEqual(fs.readdirSync(dest).sort(),["ka-ching","ka-ching-data.js","membership-core.js"]);
  const source=fs.readFileSync(path.join(dest,"ka-ching","config.preview.js"),"utf8");
  const values=JSON.parse(source.split(" = ")[1].trim().replace(/;$/,""));
  assert.ok(config(values));
  assert.equal(values.url,PROJECT_ORIGIN);
  assert.equal(fs.existsSync(path.join(dest,"ka-ching","storage.js")),false);
  assert.throws(()=>build(dest),/new empty/);
});
