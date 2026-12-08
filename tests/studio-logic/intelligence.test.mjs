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
test("BM25 matches LAB-04 dev-stop-reference raw vector on admitted passages", () => {
  const { passages } = require("../../.test-dist/features/intelligence/ranking.js");
  const rows = bm25("I selected payload.stop_acquisition and want to locate its appearances among authored scenario steps.",
    candidates.map(id=>({id,text:passages[id]})));
  const oracle = [2.3284283837004693,.8314232806420156,.5900068417996274,.4560176316133909];
  assert.deepEqual(rows.map(r=>r.id),["compare","participation","association","projection"]);
  rows.forEach((r,i)=>assert.ok(Math.abs(r.score-oracle[i])<1e-10, JSON.stringify(rows)));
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
