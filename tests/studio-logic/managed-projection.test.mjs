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
