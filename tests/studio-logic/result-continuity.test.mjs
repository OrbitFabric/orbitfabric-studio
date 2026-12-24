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

test("R04 baseline path-only preview admits substituted valid same-context bytes", async()=>{
  const app = readFileSync("src/App.tsx","utf8");
  assert.ok(app.includes("void chooseReplayResult(path)") && app.includes("expectedResultSha256 = await sha256Utf8(previewBytes)"));
  const gateway = {readResultBundle:async()=>bundle(changed)};
  const previewBytes = (await gateway.readResultBundle(path)).resultText;
  const preview = parseSelectedIntegrationResult(previewBytes);
  const context = {integrationId:preview.integration.id,adapterId:preview.adapter.id,adapterVersion:preview.adapter.version,operationId:preview.operation.id};
  const request = {...ticket,context,resultPath:path,expectedResultSha256:sha(previewBytes)};
  const hydrate = new IntegrationResultHydrator(gateway);
  assert.notEqual((await hydrate.hydrate(request)).resultSha256,sha(original));
  await assert.rejects(hydrate.hydrate({...request,expectedResultSha256:sha(original)}),/changed/);
});
