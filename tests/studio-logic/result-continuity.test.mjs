import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

const require = createRequire(import.meta.url);
const { IntegrationResultHydrator } = require("../../.test-dist/convergence/IntegrationResultHydrator.js");
const { parseSelectedIntegrationResult } = require("../../.test-dist/integrations/result.js");
const fixture = path => readFileSync(new URL("../fixtures/sp3-r1/"+path,import.meta.url),"utf8");
const original = fixture("cosmos/integration_result.json");
const changed = original+"\n";
const sha = text => createHash("sha256").update(text).digest("hex");
const membership = {sessionId:"mission",generation:1};
const ticket = {membership,requestToken:"A"};
const path = "/isolated/integration_result.json";
const bundle = (resultText,resultPath=path) => ({resultText,resultPath,
  artifactChecks:JSON.parse(original).artifacts.map(a=>({artifactId:a.id,contained:true,exists:true,sha256Matches:true}))});

const {freshResult,exactRequest,resultReference} = require("../../.test-dist/convergence/resultReference.js");
const {emptyIntegrationSlot,reduceIntegrationSlot,getIntegrationContext} = require("../../.test-dist/convergence/integrationSlot.js");
const {EvidenceManifestHydrator} = require("../../.test-dist/convergence/EvidenceManifestHydrator.js");
const {ReplayRequestGuard} = require("../../.test-dist/convergence/replayRequestGuard.js");
const origin = {kind:"Accepted managed Run",attempt:"attempt-A",instanceId:"instance-A"};
const ref = resultReference(membership,parseSelectedIntegrationResult(original),path,sha(original),origin);
const request = exactRequest(ticket,ref);
const read = text => new IntegrationResultHydrator({readResultBundle:async locator=>bundle(text,locator)});
test("R04 pre-read substitution and preview mutation cannot reset original SHA",async()=>{
  for (const selected of [ref,await freshResult(membership,path,original)]) {
    await assert.rejects(read(changed).hydrate(exactRequest(ticket,selected)),new RegExp(sha(original)+".*"+sha(changed)));
  }
  const fresh = await freshResult(membership,path,changed);
  const accepted = await read(changed).hydrate(exactRequest(ticket,fresh));
  assert.equal(accepted.resultSha256,sha(changed));
  assert.deepEqual(accepted.origin,{kind:"Retained replay"});
  await assert.rejects(read(original).hydrate({...request,context:{...ref.context,operationId:"other"}}),/expected/);
});
test("R05 pending, missing, malformed, wrong relocation, restored and moved bytes",async()=>{
  const ready = await read(original).hydrate(request);
  let slot = emptyIntegrationSlot();
  function apply(type,extra={}) {
    slot=reduceIntegrationSlot(slot,membership,{type,request,...extra});
    return getIntegrationContext(slot,ref.context);
  }
  apply("requested");
  apply("ready",{observation:ready});
  for (const reader of [new IntegrationResultHydrator({readResultBundle:async()=>{throw Error("unreadable")}}),read("{"),read(changed)]) {
    assert.equal(apply("requested").accepted,ready);
    await assert.rejects(reader.hydrate(request),error=>{
      const failure={class:"transport",message:error.message};
      const state=apply("hydration_failed",{failure});
      return state.accepted===ready && state.hydrationFailure===failure;
    });
  }
  await assert.rejects(freshResult(membership,path,"{"),/Invalid Result/);
  const moved=exactRequest(ticket,ref,"/moved");
  await assert.rejects(read(changed).hydrate(moved),/changed/);
  for (const r of [request,moved]) {
    const observation=await read(original).hydrate(r);
    assert.equal(observation.resultPath,r.resultPath);
    assert.equal(observation.origin,origin);
    assert.equal(observation.resultSha256,ref.expectedResultSha256);
  }
});
test("R06 delayed A cannot replace B or cross generation",async()=>{
  const guard=new ReplayRequestGuard();
  guard.begin(ticket);
  let resume;
  const delayed=new IntegrationResultHydrator({readResultBundle:()=>new Promise(resolve=>{resume=resolve})}).hydrate(request);
  let slot=reduceIntegrationSlot(emptyIntegrationSlot(),membership,{type:"requested",request});
  const b=exactRequest({...ticket,requestToken:"B"},await freshResult(membership,path,changed));
  guard.begin(b);
  slot=reduceIntegrationSlot(slot,membership,{type:"requested",request:b});
  slot=reduceIntegrationSlot(slot,membership,{type:"ready",request:b,observation:await read(changed).hydrate(b)});
  resume(bundle(original));
  const observation=await delayed;
  assert.equal(reduceIntegrationSlot(slot,membership,{type:"ready",request,observation}),slot);
  assert.equal(getIntegrationContext(slot,b.context).accepted.resultSha256,sha(changed));
  assert.ok(!guard.accepts(ticket,membership));
  const next={...membership,generation:2};
  assert.ok(!guard.accepts(b,next));
  assert.equal(reduceIntegrationSlot(slot,next,{type:"requested",request}),slot);
  assert.throws(()=>exactRequest({...ticket,membership:next},ref),/generation/);
});
test("R08 manifest exact refresh rejects substitution before references, restore succeeds",async()=>{
  const manifest=fixture("evidence-set.json");
  const expectedManifestSha256="75d08de8486b715d381f7d8d3a2a74d2a88ef25a0317a42ead4efd1dbd9f3252";
  assert.equal(sha(manifest),expectedManifestSha256);
  let text=manifest+" ", status="missing", reads=0;
  const reader=new EvidenceManifestHydrator({readTextFile:async path=>({path,text}),
    readRetainedReference:async r=>{
      reads++;
      assert.equal(r.parentSha256,sha(text));
      return {status,path:r.relativePath,sha256:status==="verified"?sha(fixture(r.relativePath)):null,text:null,reason:null};
    }});
  const refresh={...ticket,mode:"refresh",targetPath:"manifest",expectedManifestSha256};
  await assert.rejects(reader.hydrate(refresh),new RegExp(sha(text)));
  assert.equal(reads,0);
  assert.equal((await reader.hydrate({...refresh,mode:"replace",expectedManifestSha256:undefined})).manifestSha256,sha(text));
  text=manifest;
  for (status of ["missing","digest_mismatch","verified"]) {
    assert.deepEqual((await reader.hydrate(refresh)).references.map(r=>r.status),[status,status]);
  }
});

test("R07 producer failure, warning and resolutions render independently of Scenario",async()=>{
  const React=require("react");
  const {renderToStaticMarkup}=require("react-dom/server");
  const {EvidenceReplayWorkspace}=require("../../.test-dist/features/evidence/EvidenceReplayWorkspace.js");
  const {buildEvidenceUnderstanding}=require("../../.test-dist/convergence/evidenceUnderstanding.js");
  const raw=JSON.parse(original);
  raw.result="failed";
  const sources=[{domain:"commands",id:"payload.stop_acquisition"}];
  raw.diagnostics=[{id:"d",owner:"test-owner",producer:"adapter",phase:"projection",severity:"WARNING",
    code:"W-01",message:"Fixture warning",sources,targets:[],profile_bindings:[]}];
  raw.resolutions=[{id:"r",property:"mode",origin:"test-origin",sources,mapping:raw.mappings[0].id,binding:null,value:"A"}];
  const text=JSON.stringify(raw);
  const observed=await read(text).hydrate(exactRequest(ticket,await freshResult(membership,path,text)));
  for (const state of ["unavailable","unsupported"]) {
    const accepted={...observed,accountingIssue:{state,reason:"No generic interpretation"}};
    const model=buildEvidenceUnderstanding({},{contexts:new Map([["lane",{accepted}]])},{});
    const html=renderToStaticMarkup(React.createElement(EvidenceReplayWorkspace,{model,selectedSha:sha(text),busy:null}));
    for(const fact of ["Producer failed","WARNING","W-01","Fixture warning","test-owner","test-origin","payload.stop_acquisition","Scenario accounting · "+state]) assert.ok(html.includes(fact),fact);
    assert.ok(!html.includes("Accepted managed Run"));
    assert.deepEqual(model.atoms,[]);
  }
});

const {renderToStaticMarkup} = require("react-dom/server");
const {createElement} = require("react");
const {ResultInspection} = require("../../.test-dist/features/integrations/ResultInspection.js");
function inspectSynthetic(changes) {
  return renderToStaticMarkup(createElement(ResultInspection,{
    result:{...parseSelectedIntegrationResult(original),...changes}, bundle:bundle(original),
    origin:{kind:"Retained replay"}, gateway:{}, sha256:sha(original), freshness:{state:"unknown",reason:"No current inputs"}
  }));
}

test("E04 synthetic empty collections are distinct from invalid and unavailable facts",()=>{
  const html=inspectSynthetic({mappings:[],artifacts:[]});
  assert.match(html,/No explicit mappings/);
  assert.match(html,/No declared artifacts/);
  assert.match(html,/No current inputs/);
  for (const key of ["mappings","artifacts","resolutions","diagnostics"]) {
    const raw=JSON.parse(original);
    delete raw[key];
    assert.throws(()=>parseSelectedIntegrationResult(JSON.stringify(raw)));
  }
});

test("E04 synthetic plural and empty endpoints keep one row per declaration",()=>{
  const m={id:"many",sources:["left","right"].map(id=>({domain:"commands",id})),
    targets:["first","second"].map(id=>({namespace:"some.ns",kind:"kind",id})),profileBindings:["binding.one"]};
  const html=inspectSynthetic({mappings:[m,{...m,id:"none",sources:[],targets:[]}],
    artifacts:[{id:"unrelated",kind:"custom",status:"unknown",derivedFromMappings:[]}]});
  assert.equal(html.match(/eng-choice eng-mapping/g).length,2);
  for(const label of ["left","right","first","second","binding.one","No sources","No targets","no explicit mappings","Integrity unknown"]) assert.ok(html.includes(label),label);
});

test("E04 synthetic nonempty diagnostics and resolutions retain ownership and binding",()=>{
  const html=inspectSynthetic({diagnostics:[{severity:"WARNING",code:"D45",message:"Missing property",
    owner:"package",producer:"adapter",phase:"prepare",sources:[],targets:[],profileBindings:["binding.one"]}],
    resolutions:[{id:"res1",property:"mode",origin:"explicit",sources:[],binding:"binding.two",value:false}]});
  for(const label of ["WARNING","D45","Missing property","package","prepare","res1","mode","explicit","binding.two"]) assert.ok(html.includes(label));
});

test("E07 exact manifest relocation retains only the original observation while pending or failed",()=>{
  const {beginEvidenceRequest,failEvidenceHydration,acceptEvidenceObservation}=require("../../.test-dist/convergence/evidenceSlot.js");
  const manifestSha256=sha(fixture("evidence-set.json"));
  const accepted={targetPath:"first",manifestSha256,records:[],membership,manifest:{records:[]}};
  const move={...ticket,mode:"refresh",expectedManifestSha256:manifestSha256,targetPath:"moved"};
  const pending=beginEvidenceRequest({accepted},move);
  assert.equal(pending.accepted,accepted);
  const next={...accepted,targetPath:"moved"};
  assert.equal(acceptEvidenceObservation(pending,move,{...next,manifestSha256:sha("other")},{},{}),pending);
  assert.equal(failEvidenceHydration(pending,move,{class:"transport",message:"missing"}).accepted,accepted);
  assert.equal(acceptEvidenceObservation(pending,move,next,{},{}).accepted.targetPath,"moved");
  assert.equal(beginEvidenceRequest({accepted},{...move,mode:"replace"}).accepted,null);
  assert.equal(beginEvidenceRequest({accepted},{...move,expectedManifestSha256:sha("other")}).accepted,null);
});

const {groupAssertions} = require("../../.test-dist/features/evidence/EvidenceReplayWorkspace.js");
test("An authored record keeps independent direct, scoped and Scenario subjects",()=>{
  const record={id:"one",sha256:"shared"};
  const match=type=>({...record,matchedSubjects:[{subject:{type},state:"current"}]});
  const direct=match("scenario_atom"), scoped=match("integration_artifact"), scenario=match("scenario_source");
  const groups=groupAssertions([direct],[scoped],[scenario]);
  assert.equal(groups.length,1);
  assert.deepEqual(groups[0],{record:direct,direct:direct.matchedSubjects,scoped:scoped.matchedSubjects,scenario:scenario.matchedSubjects});
});

test("Matching reference bytes never add scoped claims to a different record",()=>{
  const a={id:"a",sha256:"shared",matchedSubjects:[{subject:{type:"scenario_atom"}}]};
  const b={id:"b",sha256:"shared",matchedSubjects:[{subject:{type:"integration_mapping"}}]};
  const groups=groupAssertions([a],[b],[]);
  assert.equal(groups.length,2);
  assert.deepEqual(groups[0].scoped,[]);
  assert.deepEqual(groups[1].direct,[]);
  assert.deepEqual(groupAssertions([],[],[]),[]);
});

test("Only declared derivations are highlighted for a selected mapping",()=>{
  const artifact={id:"A",kind:"custom",status:"generated",derivedFromMappings:["one"]};
  const html=inspectSynthetic({mappings:[{id:"one",sources:[],targets:[],profileBindings:[]}],
    artifacts:[artifact,{...artifact,id:"one",derivedFromMappings:[]}]});
  assert.equal(html.match(/eng-document" data-related="true"/g).length,1);
  assert.equal(html.match(/eng-document" data-related="false"/g).length,1);
  assert.match(html,/no explicit mappings/);
});
