import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { AttentionGate } = require("../../.test-dist/features/attention/attention.js");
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
