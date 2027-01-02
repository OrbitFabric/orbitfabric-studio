import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
const require = createRequire(import.meta.url);
const { verifySelected, reconcileReceipt } = require("../../.test-dist/integrations/installed.js");
const { parseInstalledAdapterRecord } = require("../../.test-dist/convergence/adapterLifecycleContracts.js");
const sha = createHash("sha256").update("{}").digest("hex");
const raw = { instance_id:"second", source_coordinate:{authority:"host",publisher:"pub",name:"pkg"},
  release_descriptor_path:"/d", release_descriptor_sha256:sha, artifact_id:"a", artifact_sha256:sha,
  backend_id:"managed", install_root:"/state", manifest_path:"/m", manifest_sha256:sha,
  release_version:"1", execution_argv_prefix:["/state/second/run"], acceptance_policy:"local", acceptance_warnings:[] };
const installed = parseInstalledAdapterRecord(JSON.stringify(raw));
const descriptor = { manifestPath:"/m", adapterVersion:"1" };
const ok = { status:"PASS" };
const report = { instance_id:"second", manifest_integrity:ok, manifest_conformance:ok,
  release_descriptor_integrity:ok, execution_binding:ok, backend_materialization:ok };
function check(list, verification=report, text="{}", core="/session/core") {
  const response = data => ({executable:core,processCompleted:true,exitCode:0,stdout:JSON.stringify(data)});
  return verifySelected({
    listInstalled: async exe => { assert.equal(exe,core); return response(list); },
    verifyInstalled: async (exe,id) => { assert.equal(exe,core); assert.equal(id,"second"); return response(verification); },
    readTextFile: async path => ({path,text})
  },core,installed,descriptor);
}
test("A01 exact instance among identical releases, no adapter PATH resolution", async () => {
  await check([{...raw,instance_id:"first"},raw]);
  for (const list of [[],[raw,raw],[{...raw,execution_argv_prefix:["/other"]}],[{...raw,release_version:"2"}]])
    await assert.rejects(check(list), /instance/);
  await assert.rejects(check([raw],report,"{ }"), /manifest/);
  await assert.rejects(check([raw],{...report,execution_binding:{status:"UNKNOWN"}}), /verification/);
  await assert.rejects(check([raw],report,"{}","orbitfabric"), /Absolute/);
});
test("A01 reject a receipt for a different endpoint", () => {
  assert.throws(()=>reconcileReceipt("/core",installed,descriptor,{operation:"project",outputDir:"/out"},
    {executable:"/core",operation:"adapter-execute",processCompleted:true,stdout:JSON.stringify({
      instance_id:"second",operation:"project",argv:["/wrong"]})},{}), /receipt/);
});

const { scenarioSource, acceptsBindings } = require("../../.test-dist/integrations/operationBinding.js");
test("A03 explicit Scenario declaration, identity and exact role cardinality", () => {
  const declaration = {result:"loaded",mission:{id:"m",modelVersion:"1"},scenario:{id:"s"},source:{scenarioSha256:sha}};
  const mission = {id:"m",model_version:"1"};
  const source = scenarioSource("/s",declaration,mission,sha);
  const op = {inputRequirements:[{role:"scenario"}]};
  const none = {inputRequirements:[]};
  assert(acceptsBindings(op,[source]));
  assert(acceptsBindings(none,[]));
  assert(!acceptsBindings(none,[source]));
  assert(!acceptsBindings(op,[]));
  assert(!acceptsBindings(op,[source,source]));
  assert(!acceptsBindings(op,[{...source,role:"campaign"}]));
  assert(!acceptsBindings({inputRequirements:[{role:"other"}]},[source]));
  assert.throws(()=>scenarioSource("/s",declaration,mission,"stale"));
  assert.throws(()=>scenarioSource("/s",declaration,{...mission,id:"other"},sha));
});

const { consentFor, checkSources, classifyTransport, checkProvenance } = require("../../.test-dist/integrations/prepared.js");
const prep = {
  sessionId:"s", generation:1, core:"/core",context:{coreSha256:sha,stateOverride:"/state",endpointSha256:sha,manifestSha256:sha},
  installed,descriptor:{...descriptor,profileSchemas:[{sha256:sha}]},operation:"project",inputManifest:"/a/input",inputDigest:sha,
  input:{inputSetSha256:sha,mission:{id:"m",modelVersion:"1"},surfaces:[{role:"entities",path:"entities",status:"available",sha256:sha}]},
  profile:{path:"/p",sha256:sha,identity:{id:"p",version:"1"}},sources:[{role:"scenario",id:"s",path:"/s",sha256:sha}],
  outputRoot:"/out",attempt:"projection-1",outputDir:"/out/projection-1",
};
test("A04 consent includes every preparation field, even nested identity, schema, role and destination",()=>{
  const approved=consentFor(prep);
  function visit(value,keys=[]) {
    for(const [key,item] of Object.entries(value)){
      if (item && typeof item==="object") visit(item,[...keys,key]);
      else {
        const changed=structuredClone(prep);
        keys.reduce((v,k)=>v[k],changed)[key]="changed";
        assert.notEqual(consentFor(changed),approved,[...keys,key].join("."));
      }
    }
  }
  visit(prep);
});
test("A04 preflight checks manifest, surfaces, scenario bytes and path",async()=>{
  await checkSources(prep,async path=>({path,text:"{}"}));
  for (const changed of ["/a/input","/a/entities","/s"])
    await assert.rejects(checkSources(prep,async path=>({path,text:path===changed?"{ }":"{}"})),/changed/);
  await assert.rejects(checkSources(prep,async path=>({path:path+"2",text:"{}"})),/changed/);
});
test("A04 timeout, no output, invalid output and producer failure remain distinct",()=>{
  const call={processCompleted:true,exitCode:1,stdout:""};
  assert.equal(classifyTransport(call,true,false),"Process failure");
  assert.equal(classifyTransport({...call,timedOut:true},true,true),"Process failure");
  assert.equal(classifyTransport(call,true,true),"Invalid Result");
  assert.equal(classifyTransport({...call,exitCode:0},true,false),"Invalid Result");
  assert.equal(classifyTransport({...call,stdout:"{}"},true,true),null);
});
test("A04 reject mismatched successful provenance or missing artifact verification",()=>{
  const available={status:"available",sha256:sha};
  const result={result:"succeeded",mission:{id:"m",model_version:"1"},artifacts:[],
    inputs:{coreInputSet:available,profile:{...available,id:"p",version:"1"},operationInputs:[{...available,role:"scenario",id:"s"}]}};
  checkProvenance(prep,result,{artifactChecks:[]});
  for (const path of ["profile","coreInputSet","operationInputs"]){
    const altered=structuredClone(result);
    (path==="operationInputs"?altered.inputs[path][0]:altered.inputs[path]).sha256="stale";
    assert.throws(()=>checkProvenance(prep,altered,{}),/provenance/);
  }
  assert.throws(()=>checkProvenance(prep,{...result,artifacts:[{id:"a",status:"generated"}]},{artifactChecks:[]}),/integrity/);
});
test("A04 obsolete source resolution is rejected across selection and session replacement",async()=>{
  const {selectionLifetime}=require("../../.test-dist/integrations/prepared.js");
  const scope=selectionLifetime();
  scope.mount();
  const ticket=scope.ticket();
  let resolve;
  const pending=new Promise(r=>{resolve=r;}).then(()=>ticket());
  scope.close();
  scope.mount();
  resolve();
  assert.equal(await pending,false);
  assert(scope.ticket()());
  scope.close();
  assert(!scope.ticket()());
});
test("A04 malformed Result, disagreeing envelope or wrong actual argv is never accepted",()=>{
  const request = {operation:"project",inputSetManifestPath:"/i",profilePath:"/p",outputDir:"/out"};
  const resultPath="/out/integration_result.json";
  const args=["--operation","project","--input-set-manifest","/i","--profile","/p","--output-dir","/out"];
  const receipt={instance_id:"second",operation:"project",argv:["/state/second/run","run",...args],
    returncode:0,stdout:"",stderr:"",result_path:resultPath,result:{result:"succeeded"}};
  const call={executable:"/core",operation:"adapter-execute",processCompleted:true,exitCode:0,
    args:["adapter","execute","second",...args,"--json"],stdout:JSON.stringify(receipt)};
  const bundle={resultPath,resultText:JSON.stringify(receipt.result),artifactChecks:[]};
  const run=(c,b=bundle)=>reconcileReceipt("/core",installed,descriptor,request,c,b);
  assert(!run(call).valid);
  assert.throws(()=>run(call,{...bundle,resultText:"{"}));
  assert.throws(()=>run(call,{...bundle,resultText:"{}"}), /receipt/);
  assert.throws(()=>run({...call,args:[]}),/receipt/);
  assert.throws(()=>run({...call,stdout:JSON.stringify({...receipt,argv:["/wrong"]})}),/receipt/);
});

const { bindsLocator } = require("../../.test-dist/integrations/pathIdentity.js");
const { child } = require("../../.test-dist/integrations/installed.js");
test("R2 aliases require an explicit native binding for this exact locator", () => {
  const raw = "C:\\state\\second\\manifest.json";
  const path = "\\\\?\\" + raw;
  assert(bindsLocator(raw, { path, boundPath: raw }));
  assert(!bindsLocator(raw, { path }));
  assert(!bindsLocator(raw, { path: raw, boundPath: null }));
  assert(!bindsLocator(raw, { path, boundPath: raw.toUpperCase() }));
  assert(!bindsLocator(raw, { path: path.replace("second","first"), boundPath: raw }));
  assert(!bindsLocator("/a", { path: "/A", boundPath: "/a" }));
  assert(!bindsLocator(raw, { resultPath: path + ".copy", boundPath: raw }));
});
test("R2 portable children preserve native separators and reject traversal", async () => {
  const root = "C:\\work";
  assert.equal(child("/a\\b","data/f"), "/a\\b/data/f");
  assert.equal(child(root,"data/f"), "C:\\work\\data\\f");
  const p = structuredClone(prep);
  p.inputManifest = child(root, "input");
  p.sources = [];
  p.input.surfaces[0].path = "data/f";
  const read = async path => ({path: "\\\\?\\" + path, boundPath:path, text:"{}"});
  await checkSources(p, read);
  await assert.rejects(checkSources(p, async path => ({...await read(path), boundPath:null})),/changed/);
  for (const path of ["../out", "a/./b", "C:outside", "a\\..\\b", "/a", "a//b"]) {
    p.input.surfaces[0].path = path;
    await assert.rejects(checkSources(p, read),/surface/);
  }
});

test("R2 native locator equivalence never relaxes Core arguments or producer receipts", async () => {
  const {readFileSync} = await import("node:fs");
  const resultText = readFileSync(new URL("../fixtures/sp3-r1/cosmos/integration_result.json",import.meta.url),"utf8");
  const result = JSON.parse(resultText);
  const pkg = {integrationId:result.integration.id,adapterId:result.adapter.id,adapterVersion:result.adapter.version,
    resultCompatibility:{resultVersions:[result.result_version],defaultResultVersion:result.result_version}};
  const core = "C:\\core.exe";
  const record = {...installed,executionArgvPrefix:["C:\\state\\second\\adapter.exe"]};
  const request = {operation:result.operation.id,outputDir:"C:\\new",inputSetManifestPath:"C:\\input",
    profilePath:"C:\\profile",operationInputs:[{role:"scenario",path:"C:\\scenario"}]};
  const common = ["--operation",request.operation,"--input-set-manifest",request.inputSetManifestPath,
    "--profile",request.profilePath,"--operation-input"];
  const output = ["--output-dir",request.outputDir];
  const path = child(request.outputDir,"integration_result.json");
  const receipt = {instance_id:record.instanceId,operation:request.operation,returncode:0,
    stdout:"",stderr:"",result,result_path:path,
    argv:[...record.executionArgvPrefix,"run",...common,"scenario","C:\\scenario",...output]};
  const call = {executable:core,operation:"adapter-execute",processCompleted:true,timedOut:false,exitCode:0,
    args:["adapter","execute",record.instanceId,...common,"scenario=C:\\scenario",...output,"--json"]};
  const disk = {resultText,resultPath:"\\\\?\\"+path,boundPath:path,artifactChecks:result.artifacts.map(a=>({
    artifactId:a.id,path:a.path,exists:true,contained:true,sha256Matches:true}))};
  function reconcile(c={},r={},d={}) {
    return reconcileReceipt(core,record,pkg,request,{...call,...c,stdout:JSON.stringify({...receipt,...r})},{...disk,...d});
  }
  assert(reconcile().valid);
  for(const args of [[{executable:"\\\\?\\"+core}],[{args:call.args.slice(1)}],[{},{instance_id:"first"}],
    [{},{argv:receipt.argv.map(arg=>arg===request.profilePath?"\\\\?\\"+arg:arg)}],
    [{},{result_path:disk.resultPath}],[{},{},{resultPath:path+".copy"}],
    [{},{},{resultText:JSON.stringify({...result,result:"failed"})}]]) {
    assert.throws(()=>reconcile(...args),/receipt/);
  }
});
