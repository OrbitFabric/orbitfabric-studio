const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const output=process.env.IRG_OUTPUT||'.irg-review'; fs.mkdirSync(output,{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:1440,height:940}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const btn=name=>page.getByRole('button',{name,exact:true});
 try {
 await page.goto('http://127.0.0.1:1430/tools/test/scenario-browser/index.html?evidence=r1');
 await btn('Open Mission').click();await page.locator('.participant-card').first().waitFor();
 await page.locator('.workspace-nav').getByRole('button',{name:'Scenarios',exact:true}).click();
 await btn('Choose Scenario').click();await page.locator('.scenario-hero').waitFor();
 await page.getByLabel('Inspect atom',{exact:true}).selectOption('atom-0004');
 assert.equal(await page.locator('.engineering-node').count(),8);
 assert.equal(await page.locator('[data-attention]').count(),0);
 await page.screenshot({path:output+'/v1-g01-native-selection.png'});
 await page.getByRole('checkbox',{name:'Investigation assistance',exact:true}).check();
 assert.equal(await page.locator('.intelligent-context').count(),0);
 const ref=page.locator('.experience-inspector').getByRole('button').filter({hasText:'commands:payload.stop_acquisition'});
 console.log('REFERENCE BUTTONS',await ref.allTextContents());
 await ref.first().click();
 await page.locator('.intelligent-context').waitFor();
 await page.screenshot({path:output+'/v1-g02-contextual.png'});
 assert.equal(await page.locator('.investigation-content').isVisible(),false);
 assert.ok((await page.locator('.investigation-bar').innerText()).includes('0 selected declarations'));
 await page.locator('.intelligent-context button').first().click();
 assert.equal(await page.getByLabel('Anchor',{exact:true}).inputValue(),'');
 console.log('PASS contextual question explicit; Anchor empty; Scope empty; eight atoms; no pulse on native selection or neutral enable');
 await btn('Investigate inspected subject').click();
 await page.getByLabel('Question',{exact:true}).selectOption('participation');
 await btn('Include loaded declaration').click();
 await page.locator('.investigation-result-dock').waitFor();
 await btn('Close investigation').click();
 const before = await page.locator('.react-flow__viewport').first().getAttribute('style');
 await page.screenshot({path:output+'/v2-g03-before.png'});
 await page.locator('.participation-result').getByRole('button',{name:'Inspect atom',exact:true}).click();
 await page.locator('.engineering-node[data-attention="inspection"]').waitFor();
 assert.ok((await page.locator('.experience-inspector').innerText()).includes('atom-0004'));
 assert.equal(await page.locator('.engineering-node').count(),8);
 assert.equal(await page.locator('.investigation-content').isVisible(),false);
 assert.equal(await page.locator('.react-flow__viewport').first().getAttribute('style'),before);
 const animation=[];
 for (const delay of [0,200,300,500,1300]) {
   if(delay) await page.waitForTimeout(delay);
   animation.push(await page.evaluate(()=>[...document.querySelectorAll('[data-attention]')].map(e=>({surface:e.getAttribute('data-attention-surface'),moving:e.getAttribute('data-attention-moving'),animation:getComputedStyle(e).animationName,delay:getComputedStyle(e).animationDelay}))));
   await page.screenshot({path:output+'/v2-frame-'+animation.length+'.png'});
 }
 fs.writeFileSync(output+'/v2-animation.json',JSON.stringify(animation,null,2));
 assert.equal(await page.locator('[data-attention-moving="true"]').count(),0);
 assert.equal(await page.locator('[data-attention="inspection"]').count(),3);
 await btn('Return to previous subject').click();
 assert.ok((await page.locator('.experience-inspector').innerText()).includes('payload.stop_acquisition'));
 assert.equal(await page.locator('[data-attention="inspection"]').count(),0);
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.locator('.participation-result').getByRole('button',{name:'Inspect atom',exact:true}).click();
 assert.equal(await page.locator('.engineering-node[data-attention]').evaluate(e=>getComputedStyle(e).animationName),'none');
 await btn('Engineering questions').click();
 assert.equal(await page.getByLabel('Anchor',{exact:true}).locator('option:checked').innerText(),'commands:payload.stop_acquisition');
 assert.ok((await page.locator('.investigation-bar').innerText()).includes('1 selected declarations'));
 console.log('PASS coordinated native result / atom-0004 / Inspector, bounded stagger, preserved camera, Scope and Anchor, exact Return and reduced motion');
 await page.getByRole('checkbox',{name:'Investigation assistance',exact:true}).uncheck();
 assert.equal(await page.locator('.intelligent-context').count(),0);
 assert.equal(await page.getByLabel('Question',{exact:true}).locator('option').count(),5);
 assert.deepEqual(errors,[]);
 } catch(e) {await page.screenshot({path:output+'/v1-failure.png'});console.log((await page.locator('body').innerText()).slice(-9000));throw e;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
