// Run against the full Studio shell with the pinned producer replay transport.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFile } = require("node:child_process");
const { performance } = require("node:perf_hooks");
const { observeWorker, measureWorker } = require("./worker-measurements.cjs");
const vocabulary = require("../../../src/features/intelligence/vocabulary.json");

async function main() {
  const [base, identity, directory] = process.argv.slice(2);
  assert.ok(base && ["golden","default"].includes(identity) && directory);
  fs.mkdirSync(directory,{recursive:true});
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,
    args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
  const page = await browser.newPage({viewport:{width:1440,height:940}});
  page.setDefaultTimeout(10000);
  const errors = [], neural = [];
  page.on("pageerror", e => errors.push(e.message));
  const btn = name => page.getByRole("button",{name,exact:true});
  const nav = name => page.locator(".workspace-nav").getByRole("button",{name,exact:true}).click();
  const question = page.getByLabel("Question",{exact:true});
  const review = page.getByLabel("Review Scope proposal");
  const assistance = page.getByRole("checkbox",{name:"Investigation assistance",exact:true});
  const capture = async name => page.screenshot({path:path.join(directory,identity+"-"+name+".jpg"),quality:75,animations:"disabled"});
  const open = async () => { if (!await question.isVisible()) await btn("Engineering questions").click(); };
  const close = async () => { if (await question.isVisible()) await btn("Close investigation").click(); };
  const waitText = (selector, fragment) => page.waitForFunction(([s,t])=>document.querySelector(s)?.textContent.includes(t),[selector,fragment]);
  try {
    await observeWorker(page);
    await page.goto(base+"/tools/test/scenario-browser/index.html?evidence=r1");
    await btn("Open Mission").click();
    await page.locator(".participant-card").first().waitFor();
    assert.equal(await page.locator("html").getAttribute("data-studio-visual-identity")==="dark-dimmed",identity==="golden");
    await open();
    assert.equal(await assistance.isChecked(),false);
    assert.equal(await page.locator(".question-advice").count(),0);
    await capture("disabled");
    await assistance.check();
    await waitText(".question-advice","No distinct suggestion");
    assert.equal(await question.inputValue(),"participation");
    assert.equal(await review.count(),0);
    await page.getByText("Intelligence Monitor",{exact:true}).focus();
    await page.keyboard.press("Enter");
    await waitText(".intelligence-monitor","0 of 64 signals");
    await close();
    await nav("Operations");
    const autonomy = await page.locator(".autonomy-focus").innerText();
    for(const id of ["auto_stop_payload_on_low_power","eps.low_battery_warning","payload.stop_acquisition"])
      assert.ok(autonomy.includes(id));
    await nav("Explore");
    await page.getByPlaceholder("ID or display name").fill("payload.stop_acquisition");
    await page.locator(".entity-row").first().click();
    await btn("Investigate inspected subject").click();
    assert.equal(await question.inputValue(),"participation");
    await waitText(".intelligence-monitor","operation");
    await page.locator(".advice-questions button").filter({hasText:"Where does this subject participate?"}).click();
    await btn("Open native Scenarios").click();
    await close();
    await btn("Choose Scenario").click();
    await page.locator(".scenario-hero").waitFor();
    await page.getByLabel("Inspect atom",{exact:true}).selectOption("atom-0004");
    await page.locator('.engineering-node.is-selected').waitFor();
    const nodes = await page.locator(".scenario-engineering-canvas").first().locator(".react-flow__nodes > .react-flow__node").count();
    assert.equal(nodes,8);
    await btn("Capture full current Studio surface as PNG").click();
    await page.waitForFunction(()=>!!window.__convergenceCapture,{},{timeout:45000});
    assert.equal(await page.locator(".scenario-engineering-canvas").first().locator(".react-flow__nodes > .react-flow__node").count(),nodes);
    await btn("Return to previous subject").click();
    await waitText(".experience-inspector","payload.stop_acquisition");
    await open();
    await btn("Include loaded declaration").click();
    await page.locator(".scope-recommendation").first().click();
    await waitText(".scope-preview","b19ff6e1");
    await btn("Apply reviewed Scope").click();
    console.log("PASS subject, fault/autonomy, exact Scenario, eight graph atoms, Capture and participation review");
    await close();
    await nav("Evidence");
    await btn("Load Integration Result").click();
    await page.locator(".replay-lane").first().waitFor();
    await btn("Load Evidence Set").click();
    await page.locator(".evidence-record").first().waitFor();
    await open();
    await question.selectOption("projection");
    await review.selectOption({index:1});
    await waitText(".scope-preview","21eafa806e75");
    assert.equal(await page.getByLabel("Exact Result",{exact:true}).inputValue(),"");
    await btn("Apply reviewed Scope").click();
    assert.equal(await page.getByLabel("Exact Result",{exact:true}).inputValue(),"21eafa806e7553eb9dccac89f9443c17079222731a2f36bc035aa1fc3db033ba");
    await question.selectOption("association");
    await review.selectOption({index:1});
    await waitText(".scope-preview","75d08de8486b");
    await page.locator(".scope-preview").scrollIntoViewIfNeeded();
    await capture("review");
    await btn("Apply reviewed Scope").click();
    await waitText(".answer-boundary","coverage UNKNOWN");
    await waitText(".answer-boundary","UNAVAILABLE");
    console.log("PASS Result accounting, associated Evidence Set, explicit review and native answer");
    await page.getByLabel("Try configured local MiniLM").check();
    await waitText(".intelligence-monitor","Local model unavailable");
    console.log("PASS optional backend unavailable, deterministic fallback visible");
    if (process.env.ORBITFABRIC_MINILM_PYTHON && process.env.ORBITFABRIC_MINILM_DIR) {
      // Only the test transport is replaced. Run the exact production Python runner.
      await page.exposeFunction("localRankReplay", async ({signal,intent,questions}) => {
        assert.ok(Object.hasOwn(vocabulary.signals,signal));
        assert.deepEqual([...questions].sort(),Object.keys(vocabulary.questions).sort());
        assert.ok(Object.hasOwn(vocabulary.intents,intent));
        const input={query:vocabulary.signals[signal]+" "+vocabulary.intents[intent],questions:questions.map(id=>({id,text:vocabulary.questions[id]}))};
        const start=performance.now();
        const rows=await new Promise((resolve,reject)=>{
          const child=execFile(process.env.ORBITFABRIC_MINILM_PYTHON,["-I","-c",fs.readFileSync("src-tauri/src/question_rank.py","utf8"),process.env.ORBITFABRIC_MINILM_DIR],
            {env:{},timeout:5000,maxBuffer:8192},(err,stdout)=>{if(err)reject(err);else resolve(JSON.parse(stdout));});
          child.stdin.end(JSON.stringify(input));
        });
        neural.push({signal,ms:performance.now()-start,rows});
        return rows;
      });
      await page.evaluate(()=>{
        const ipc=window.__TAURI_INTERNALS__, prior=ipc.invoke;
        ipc.invoke=(cmd,args)=>cmd==="rank_local_questions"?window.localRankReplay(args):prior(cmd,args);
      });
      await question.selectOption("projection");
      await waitText(".intelligence-monitor","Backend · Local MiniLM ONNX");
      await page.locator(".intelligence-monitor").scrollIntoViewIfNeeded();
      await capture("monitor");
      await page.getByLabel("Try configured local MiniLM").uncheck();
      console.log("PASS real local ONNX on admitted questions through browser test transport",JSON.stringify(neural));
    }
    const timing=await measureWorker(page);
    fs.writeFileSync(path.join(directory,identity+"-worker.json"),JSON.stringify(timing,null,2)+"\n");
    console.log("Worker round trip on admitted context", JSON.stringify(timing));
    await question.selectOption("execution");
    await waitText(".answer-boundary","UNSUPPORTED");
    assert.equal(await review.count(),0);
    await btn("Return to previous investigation").click();
    assert.notEqual(await question.inputValue(),"execution");
    await waitText(".intelligence-monitor","0 of 64 signals");
    await btn("Return to investigation context").click();
    assert.equal(await page.getByLabel("Anchor",{exact:true}).locator("option:checked").innerText(),"commands:payload.stop_acquisition");
    await close();
    await nav("Scenarios");
    await page.locator(".scenario-sources > summary").click();
    await page.locator(".source-candidate").filter({hasText:"delayed_sband_downlink_backlog_pending.yaml"}).click();
    await waitText(".scenario-hero","Delayed S-band downlink backlog pending");
    await open();
    await btn("Include loaded declaration").click();
    await page.getByLabel("Anchor",{exact:true}).selectOption({label:"data_products:radiation_histogram"});
    await page.locator(".advice-questions button").filter({hasText:"Where does this subject participate?"}).click();
    await page.locator(".scope-recommendation").first().click();
    await waitText(".scope-preview","delayed_sband_downlink_backlog_pending");
    await btn("Apply reviewed Scope").click();
    await waitText(".investigation-result-dock","atom-0030");
    await page.setViewportSize({width:640,height:800});
    await page.getByText("Intelligence Monitor",{exact:true}).focus();
    await page.keyboard.press("Enter");
    await page.locator(".advice-questions").scrollIntoViewIfNeeded();
    await capture("compact");
    await assistance.uncheck();
    assert.equal(await page.locator(".question-advice").count(),0);
    assert.equal(await page.getByLabel("Anchor",{exact:true}).locator("option:checked").innerText(),"data_products:radiation_histogram");
    console.log("PASS unsupported query, Return, backlog exact data-product participation, compact keyboard and disable");
    await page.context().setOffline(true);
    await question.selectOption("execution");
    await waitText(".answer-boundary","UNSUPPORTED");
    // Worker construction failure must leave the native answer reachable.
    await page.evaluate(() => {window.Worker=class {constructor(){throw Error("Worker disabled by host");}};});
    await assistance.check();
    await waitText(".question-advice","Local worker unavailable");
    await question.selectOption("participation");
    await waitText(".investigation-result-dock","atom-0030");
    console.log("PASS offline native controls, absent worker and independent Inspector/investigation Return");
    assert.deepEqual(errors,[]);
  } catch(e) { await capture("failure"); throw e; }
  finally {await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
