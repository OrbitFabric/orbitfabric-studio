import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { appendEvent, bm25, candidates, weightedHistory } = require("../../.test-dist/features/intelligence/ranking.js");
const { RevisionGuard, score, validReply } = require("../../.test-dist/features/intelligence/protocol.js");

test("Weighted History ignores hydration, render and duplicate observations", () => {
  let events = appendEvent([], "hydrate", "entity", "x");
  assert.deepEqual(appendEvent(events, "render", "result", "x"), []);
  assert.equal(weightedHistory(events).intent, null);
  events = appendEvent(events, "user", "operation", "x");
  assert.equal(appendEvent(events, "user", "operation", "x"), events);
  assert.deepEqual(weightedHistory(events).weights, [.05,.8,.05,.05,.05]);
  for (let i=0; i<70; i++) events = appendEvent(events,"user","evidence",String(i));
  assert.equal(events.length,64);
  assert.equal(events[63].sequence,71);
});
test("BM25 uses corpus document frequency, length normalization and stable tie order", () => {
  const corpus = [{id:"b",text:"source source"}, {id:"a",text:"source source"}, {id:"c",text:"other"}];
  const rows = bm25("source",corpus);
  assert.deepEqual(rows.map(r=>r.id),["a","b","c"]);
  const expected = Math.log(1.6) * 4.4 / (2 + 1.2*(.25 + .75 * 2/(5/3)));
  assert.ok(Math.abs(rows[0].score - expected) < 1e-12);
  assert.equal(rows[2].score,0);
});
if (process.env.IRS_LAB04_CORPUS && process.env.IRS_LAB04_REPORT) test("all frozen LAB-04 BM25 case rankings and raw scores", () => {
  const corpus=JSON.parse(readFileSync(process.env.IRS_LAB04_CORPUS,"utf8"));
  const report=JSON.parse(readFileSync(process.env.IRS_LAB04_REPORT,"utf8"));
  for (const c of corpus.cases) {
    const oracle=report.bm25.cases.find(row=>row.id===c.id).ranking;
    const ids=c.candidates.filter(x=>x.state!=="unsupported" && x.id!=="execution").map(x=>x.id);
    const rows=bm25(c.context,corpus.questions.filter(d=>ids.includes(d.id)));
    assert.deepEqual(rows.map(x=>x.id),oracle.map(x=>x.id),c.id);
    rows.forEach((r,i)=>assert.ok(Math.abs(r.score-oracle[i].score)<1e-10,c.id+" "+r.id));
  }
});
test("only complete finite current worker replies survive revision, ABA and disable", () => {
  const guard = new RevisionGuard();
  const request = {ticket:guard.begin("a",1), events:[], explicit:null, questions:candidates, scopes:[]};
  const reply=score(request);
  assert.equal(reply.diagnostic,"no distinct signal");
  assert.ok(validReply(guard,request,reply));
  for (const invalid of [null,{},{...reply,weights:[NaN]}, {...reply,questions:[]},
    {...reply,questions:reply.questions.map(r=>({...r,score:Infinity}))},
    {...reply,questions:reply.questions.map(r=>({...r,id:"projection"}))}]) assert.equal(validReply(guard,request,invalid),false);
  guard.begin("a",1); assert.equal(validReply(guard,request,reply),false);
  guard.begin("b",2); guard.begin("a",1); assert.equal(validReply(guard,request,reply),false);
  guard.reset(); assert.equal(validReply(guard,request,reply),false);
});
const { propose } = require("../../.test-dist/features/intelligence/planner.js");
const { readAuthority, reviewedTransition } = require("../../.test-dist/features/intelligence/authority.js");
const { consumeScenarioReport } = require("../../.test-dist/convergence/scenarioProtocol.js");
const { admitObservation, observationKey, initialInvestigation } = require("../../.test-dist/features/investigation/investigationModel.js");
const { entityKey } = require("../../.test-dist/mission/entityRef.js");
import { readFileSync } from "node:fs";
function realDeclaration() {
  const declaration = consumeScenarioReport(readFileSync("tests/fixtures/sp3-r1/scenario-declaration.json","utf8"));
  const anchor = {domain:"commands",id:"payload.stop_acquisition"};
  const session = {sessionId:"mission",generation:4,snapshot:{mission:{id:declaration.mission.id,model_version:declaration.mission.modelVersion}},
    readModel:{entityRecordsByKey:new Map([[entityKey(anchor),anchor]])}};
  const observation = {membership:session,targetPath:"payload_stop_acquisition_verification.yaml",declaration};
  const population = admitObservation(new Map(),observation,session);
  const evidence = {pending:{},failures:[],results:[],records:[],atoms:[],scenario:null,evidenceSet:null};
  return {session, population, evidence, observation, q:{...initialInvestigation,anchor}};
}
test("R1 declaration proposes exact command participation only after review", () => {
  const {session,population,evidence,q,observation}=realDeclaration();
  const authority=readAuthority(session,population,q,evidence);
  assert.equal(authority.declarations[0].matches,1);
  const [proposal]=propose(authority,q);
  assert.deepEqual(q.scope,[]);
  assert.deepEqual(reviewedTransition(session,population,q,evidence,proposal.id).scope,[observationKey(observation)]);
  assert.equal(reviewedTransition({...session,generation:5},population,q,evidence,proposal.id),null);
  for(const stale of [{pending:{scenario:true}},{failures:["retained refresh"]},{records:Array(49)}])
    assert.equal(reviewedTransition(session,population,q,{...evidence,...stale},proposal.id),null);
  assert.deepEqual(propose({...authority,anchorKnown:false},q),[]);
  assert.deepEqual(propose(authority,{...q,question:"execution"}),[]);
  assert.deepEqual(propose(authority,{...q,question:"association"}),[]);
});
test("selected scope and ordered qualifiers constrain candidates, aliases and dangling keys fail closed", () => {
  const decl = key=>({key, source:key, matches:0, results:[]});
  const authority={reason:null,anchorKnown:true,declarations:[decl("a"),decl("b"),{...decl("x"),source:"a"}]};
  const q={...initialInvestigation,question:"compare",left:"b"};
  assert.deepEqual(propose(authority,{...q,scope:["a","b"]}).map(x=>x.scope),[["b","a"]]);
  assert.deepEqual(propose(authority,{...q,left:"a",right:"x"}),[]);
  assert.deepEqual(propose(authority,{...q,scope:["missing"]}),[]);
  assert.deepEqual(propose(authority,{...q,left:"a",right:"a"}),[]);
});
test("same display name and Evidence Set presence cannot repair wrong accounting or unrelated associations", () => {
  const {session,population,evidence,q,observation}=realDeclaration();
  const d=observation.declaration;
  const e={...evidence,scenario:{id:d.scenario.id,sha256:d.source.scenarioSha256},evidenceSet:{id:"set"},
    atoms:[{projections:[{resultSha256:"r",availability:"stale"}]}],results:[{sha256:"r",evidence:[]}]};
  const projection={...q,question:"projection"};
  const scopes=(model,question)=>propose(readAuthority(session,population,question,model),question);
  assert.deepEqual(scopes(e,projection),[]);
  e.atoms[0].projections[0].availability="current";
  assert.equal(scopes(e,projection).length,1);
  assert.deepEqual(scopes({...e,scenario:{...e.scenario,sha256:"wrong"}},projection),[]);
  assert.deepEqual(scopes(e,{...q,question:"association"}),[]);
  assert.deepEqual(scopes(e,{...projection,resultSha256:"foreign"}),[]);
});
const {rankLocal}=require("../../.test-dist/features/intelligence/neuralGateway.js");
test("optional scoring failures retain BM25 and only send finite vocabulary", async () => {
  for (const response of [[],null,[{id:"projection",score:NaN}]]) {
    const result=await rankLocal("local-id","operation","operations",new AbortController().signal,async (cmd,args)=>{
      assert.equal(cmd,"rank_local_questions");
      assert.deepEqual(Object.keys(args).sort(),["id","intent","questions","signal"]);
      return response;
    });
    assert.equal(result.status,"Malformed local model reply");
    assert.equal(result.rows,undefined);
  }
  assert.equal((await rankLocal("id","result","integration",new AbortController().signal,async()=>{throw Error("init failed");})).rows,undefined);
});
test("local neural request cancels during scoring and ignores a late reply",async()=>{
  const abort=new AbortController(),calls=[];
  let finish;
  const pending=rankLocal("id","evidence","verification",abort.signal,(cmd)=>{
    calls.push(cmd);
    return cmd==="cancel_question_rank"?Promise.resolve():new Promise(resolve=>{finish=resolve;});
  });
  abort.abort();
  assert.equal((await pending).status,"Cancelled");
  finish([]);
  assert.deepEqual(calls,["rank_local_questions","cancel_question_rank"]);
});
test("local neural request uses a five second end-to-end hard deadline",async()=>{
  const calls=[];
  const result=await rankLocal("timeout","data","data_product",new AbortController().signal,async(cmd)=>{
    calls.push(cmd); if(cmd==="rank_local_questions") return new Promise(()=>{});
  });
  assert.equal(result.status,"Local model deadline exceeded");
  assert.deepEqual(calls,["rank_local_questions","cancel_question_rank"]);
});
test("an unresolved Evidence read suppresses association while keeping exact declaration participation", () => {
  const {session,population,evidence,q}=realDeclaration();
  const authority=readAuthority(session,population,q,{...evidence,failedReads:{evidence:true},failures:["retained"]});
  assert.equal(propose(authority,q).length,1);
  assert.deepEqual(propose(authority,{...q,question:"association"}),[]);
  assert.match(authority.evidenceIssue,/failed/);
});
