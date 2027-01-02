// Compare the frozen and candidate production consumers using the same actual
// Windows command responses. No synthesized successful verification or Result.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import ts from "typescript";

const require = createRequire(import.meta.url);
const frozen = "db34f211aceeb397af1920a647962417cfd1c7a3";
const evidence = JSON.parse(readFileSync(join(process.env.R2_BENCH, "ev/native.json")));
const git = (...args) => execFileSync("git", args, {encoding:"utf8"}).trimEnd();
console.log(git("log","-1","--format=%H %T",frozen), git("log","-1","--format=%H %T"));
assert.equal(git("rev-parse", frozen+"^{tree}"), "71ec0f423565c00980cda293a7bd6eac53bd4233");
const dist = join(process.cwd(), ".test-dist");
function baseline(name) {
  const source = git("show",frozen+":src/"+name+".ts");
  const file = join(dist, name+"R1.cjs");
  writeFileSync(file,ts.transpileModule(source,{compilerOptions:{
    module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText);
  return require(file);
}
const old = baseline("convergence/AdapterLifecycleHydrator");
const previous = baseline("integrations/installed");
const {AdapterLifecycleHydrator} = require(join(dist,"convergence/AdapterLifecycleHydrator.js"));
const {verifySelected} = require(join(dist,"integrations/installed.js"));
const core = evidence.list.executable;
const gateway = {
  listInstalled: async () => evidence.list,
  readTextFile: async path => evidence.reads.find(x=>x.manifest.boundPath===path).manifest,
  verifyInstalled: async (_,id) => evidence.reads.find(x=>JSON.parse(x.verify.stdout).instance_id===id).verify
};
const current = new AdapterLifecycleHydrator(gateway);
const records = await current.hydrateInstalled(core,{});
assert.equal(records.length,3);
for (const record of records) {
  const request = {...record,expectedManifestSha256:record.manifestSha256};
  const before = await new old.AdapterLifecycleHydrator(gateway).hydratePackageBinding(request);
  assert.notEqual(before.manifestPath,record.manifestPath);
  await assert.rejects(previous.verifySelected(gateway,core,record,before.descriptor),/manifest identity mismatch/);
  const after = await current.hydratePackageBinding(request);
  assert.equal(after.manifestPath,record.manifestPath);
  await verifySelected(gateway,core,record,after.descriptor);
  const other = records.find(r=>r.instanceId!==record.instanceId && r.manifestSha256===record.manifestSha256);
  if (other) {
    const wrong = await gateway.readTextFile(other.manifestPath);
    await assert.rejects(verifySelected({...gateway,readTextFile:async()=>wrong},core,record,after.descriptor),/manifest/);
  }
  console.log("R1 mismatch reproduced, R2 exact installed binding PASS",record.instanceId);
}

const {IntegrationResultHydrator} = require(join(dist,"convergence/IntegrationResultHydrator.js"));
const {exactRequest,freshResult} = require(join(dist,"convergence/resultReference.js"));
const ticket = {membership:{sessionId:"retained",generation:1},requestToken:"read"};
const original = evidence.historical.bundle;
const ref = await freshResult(ticket.membership,original.boundPath,original.resultText);
assert.equal(ref.expectedResultSha256,"21eafa806e7553eb9dccac89f9443c17079222731a2f36bc035aa1fc3db033ba");
assert.notEqual(original.boundPath,evidence.moved.bundle.boundPath);
for(const {bundle,reference} of [evidence.historical,evidence.moved]) {
  const reader = new IntegrationResultHydrator({
    readResultBundle: async()=>bundle, readRetainedReference: async request=>{
      assert.equal(request.parentPath,bundle.resultPath);
      assert.equal(request.parentSha256,ref.expectedResultSha256);
      return reference;
    }
  });
  const result = await reader.hydrate(exactRequest(ticket,ref,bundle.boundPath));
  assert.equal(result.accountingReference.status,"verified");
  assert(result.scenarioAccounting);
  if (bundle !== original) await assert.rejects(reader.hydrate(exactRequest(ticket,ref)),/location changed/);
  console.log("Verified retained Result and accounting",result.resultPath,result.resultSha256);
}
