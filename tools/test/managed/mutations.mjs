// Feed the production contract the actual desktop receipts and independent
// filesystem reads. Mutate copies only. Never invoke a generated artifact.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, relative, sep } from "node:path";
const require = createRequire(import.meta.url);
const { verifySelected, reconcileReceipt } = require("../../../.test-dist/integrations/installed.js");
const { checkProvenance } = require("../../../.test-dist/integrations/prepared.js");
const root = process.argv[2];
const read = file => readFileSync(file, "utf8");
const sha = file => createHash("sha256").update(readFileSync(file)).digest("hex");
const inventory = JSON.parse(read(join(root, "..", "inventory.json")));
const summary = {};
for (const lane of ["cosmos","fprime"]) {
  const { preparation:p, invocation:c, resultSha256 } = JSON.parse(read(join(root,lane+".json")));
  const record = p.installed;
  const row = inventory.find(r=>r.instance_id===record.instanceId);
  const proof = summary[lane] = { instance:row.instance_id, resultSha256, refused:[] };
  assert.equal(sha(p.core),p.context.coreSha256);
  assert.equal(sha(row.manifest_path),p.context.manifestSha256);
  assert.equal(sha(row.execution_argv_prefix[0]),p.context.endpointSha256);
  const verify = read(join(root,"..",row.instance_id+"-verify.json"));
  const response = stdout=>({stdout,executable:p.core,processCompleted:true,exitCode:0,timedOut:false});
  const validate = (rows, extra="") => verifySelected({
    listInstalled:async()=>response(JSON.stringify(rows)),verifyInstalled:async()=>response(verify),
    readTextFile:async path=>({boundPath:path,path:p.descriptor.manifestPath,text:read(path)+extra})
  },p.core,record,p.descriptor);
  await validate(inventory);
  for(const [name,rows,extra] of [
    ["absent",[]],["ambiguous",[row,row]],["manifest bytes",[row]," "],
    ["endpoint",[{...row,execution_argv_prefix:[p.core]}]],
    ["source",[{...row,source_coordinate:{...row.source_coordinate,name:"other"}}]],
    ["manifest locator",[{...row,manifest_path:row.manifest_path+".copy"}]]
  ]) {
    await assert.rejects(validate(rows,extra),/instance|manifest/);
    proof.refused.push(name);
  }
  const receipt=JSON.parse(c.stdout);
  const request={operation:p.operation,inputSetManifestPath:p.inputManifest,profilePath:p.profile.path,
    operationInputs:p.sources,outputDir:p.outputDir};
  const resultPath=join(p.outputDir,"integration_result.json");
  assert.equal(sha(resultPath),resultSha256);
  const resultText=read(resultPath);
  const artifactChecks=JSON.parse(resultText).artifacts.map(a=>{
    const file=realpathSync.native(join(p.outputDir,a.path));
    assert(!relative(realpathSync.native(p.outputDir),file).split(sep).includes(".."));
    assert.equal(sha(file),a.sha256);
    return {artifactId:a.id,path:a.path,exists:true,contained:true,sha256Matches:true};
  });
  const bundle={resultPath,resultText,artifactChecks};
  const assess=(call={},r={},disk={})=>reconcileReceipt(p.core,record,p.descriptor,request,
    {...c,...call,stdout:JSON.stringify({...receipt,...r})},{...bundle,...disk});
  const accepted=assess();
  assert(accepted.valid);
  checkProvenance(p,accepted.result,bundle);
  for (const [name,...args] of [
    ["Core",{executable:p.core+".copy"}],["Core argv",{args:c.args.slice(1)}],
    ["status",{exitCode:1}],["instance",{},{instance_id:"other"}],
    ["operation",{},{operation:"other"}],["adapter argv",{},{argv:receipt.argv.slice(1)}],
    ["reported location",{},{result_path:resultPath+".copy"}],
    ["disk location",{},{},{resultPath:resultPath+".copy"}],
    ["disk JSON",{},{},{resultText:"{}"}]
  ]) {
    assert.throws(()=>assess(...args),/receipt/);
    proof.refused.push(name);
  }
  const stale=structuredClone(accepted.result);
  stale.inputs.profile.sha256="0".repeat(64);
  assert.throws(()=>checkProvenance(p,stale,bundle),/provenance/);
  proof.refused.push("profile provenance");
  assert(assess().valid && sha(resultPath)===resultSha256);
  console.log("Desktop receipt controls PASS",lane,proof);
}
writeFileSync(join(root,"mutations.json"),JSON.stringify(summary,null,2));
