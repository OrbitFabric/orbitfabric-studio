import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { AttentionGate } = require("../../.test-dist/features/attention/attentionGate.js");
const event = {kind:"suggestion",identity:'["entity","commands","payload.stop_acquisition"]',meaning:"participation",origin:"user",trigger:"1"};
test("presentation suppresses hydration, render, disabled and unchanged score-only recomputation", () => {
  const gate=new AttentionGate(), context={};
  let ticket=gate.enter(context,false);
  assert.equal(gate.present(ticket,event),null);
  ticket=gate.enter(context,true);
  for(const origin of ["hydrate","render"]) assert.equal(gate.present(ticket,{...event,origin}),null);
  assert.equal(gate.present(ticket,{...event,trigger:""}),null);
  assert.equal(gate.present(ticket,event).serial,1);
  assert.equal(gate.present(ticket,{...event,trigger:"2"}),null);
});
test("presentation rejects stale context, cancellation and ABA even with the same identity", () => {
  const gate=new AttentionGate(), a={}, b={};
  const old=gate.enter(a,true);
  gate.enter(b,true); const now=gate.enter(a,true);
  assert.equal(gate.present(old,event),null);
  assert.equal(gate.present(now,event).serial,1);
  const outcome = {...event, kind:"inspection"};
  assert.ok(gate.present(now,outcome));
  gate.enter(b,true);
  assert.ok(gate.present(gate.enter(a,true),outcome));
  gate.enter(a,false);
  assert.equal(gate.present(now,{...event,meaning:"projection"}),null);
});
test("explicit changed outcomes supersede presentation without altering the input or intent history", () => {
  const gate=new AttentionGate(), ticket=gate.enter({},true);
  const original=structuredClone(event);
  const first=gate.present(ticket,event);
  const next=gate.present(ticket,{...event,kind:"inspection",identity:"exact atom-0004"});
  assert.equal(next.serial,first.serial+1);
  assert.deepEqual(event,original);
  assert.equal(gate.present(ticket,{...event,kind:"inspection",identity:"exact atom-0004"}),null);
});

test("camera clipping uses graph bounds independently of reader scroll", () => {
  const {cameraVisibility} = require("../../.test-dist/features/attention/attentionGate.js");
  const camera = {left:20, right:420, top:900, bottom:1150};
  assert.equal(cameraVisibility(undefined,camera),"absent");
  assert.equal(cameraVisibility({...camera,left:400,right:460},camera),"partial");
  assert.equal(cameraVisibility({...camera,left:420,right:460},camera),"outside");
  assert.equal(cameraVisibility(camera,camera),"visible");
});
test("explicit reveal can replay only the current inspection once", () => {
  const gate = new AttentionGate();
  const ticket = gate.enter({},true);
  const inspection = gate.present(ticket,{...event,kind:"inspection"});
  const replay = gate.replayReveal(ticket,inspection);
  assert.ok(replay);
  assert.equal(gate.replayReveal(ticket,inspection),null);
  assert.equal(gate.replayReveal(ticket,replay),null);
  gate.enter({},true);
  assert.equal(gate.replayReveal(ticket,inspection),null);
});
