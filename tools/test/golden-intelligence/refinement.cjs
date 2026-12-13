const assert = require('node:assert/strict');
const fs = require('node:fs');

async function inspectOutsideCamera(page, output) {
  const button = name => page.getByRole('button', {name, exact:true});
  await button('Return to previous subject').click();
  const canvas = page.locator('.scenario-engineering-canvas .react-flow');
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  const x = box.x + 8, y = box.y + 35;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + box.width - 30, y, {steps:12});
  await page.mouse.up();
  const camera = page.locator('.scenario-engineering-canvas .react-flow__viewport');
  const panned = await camera.getAttribute('style');
  await page.locator('.participation-result').getByRole('button', {name:'Inspect atom',exact:true}).click();
  const cue = page.locator('.viewport-cue');
  await cue.waitFor();
  assert.ok((await cue.innerText()).includes('outside the graph camera'));
  assert.equal(await camera.getAttribute('style'), panned);
  await page.screenshot({path:output+'/r1-outside-camera.png'});
  await button('Show atom-0004 in graph').focus();
  await page.keyboard.press('Enter');
  await page.locator('.engineering-node[data-reveal-wave="true"]').waitFor();
  assert.notEqual(await camera.getAttribute('style'), panned);
  assert.equal(await cue.count(), 0);
  await page.screenshot({path:output+'/r1-explicit-reveal.png'});
  await button('Declared context').click();
  await cue.waitFor();
  assert.ok((await cue.innerText()).includes('outside this representation'));
  assert.equal(await cue.getByRole('button').count(),0);
  await button('Declaration').click();
  console.log('PASS actual camera pan, off-camera cue, unchanged camera on Inspect, keyboard reveal and bounded replay, absent representation');
}

async function scopeConfirmation(page, output) {
  const marks = page.locator('[data-attention="confirmation"]');
  assert.equal(await marks.count(),3);
  const frames = [];
  const start = Date.now();
  for (const ms of [0,500,950,2300,3000,5100]) {
    const delay = start + ms - Date.now();
    if (delay > 0) await page.waitForTimeout(delay);
    frames.push({elapsedMs:Date.now()-start, surfaces:await marks.evaluateAll(elements =>
      elements.map(el => ({surface:el.dataset.attentionSurface, delay:getComputedStyle(el).animationDelay,
        name:getComputedStyle(el).animationName, shadow:getComputedStyle(el).boxShadow})))});
    await page.screenshot({path:output+'/r1-apply-frame-'+frames.length+'.png'});
  }
  fs.writeFileSync(output+'/r1-apply-motion.json',JSON.stringify(frames,null,2));
  assert.equal(await page.locator('[data-attention-moving]').count(),0);
  const card = page.locator('.scope-recommendation').filter({hasText:'0 added · 0 removed'}).first();
  await card.click();
  await page.getByRole('button',{name:'Apply reviewed Scope',exact:true}).click();
  assert.equal(await page.locator('[data-attention-moving]').count(),0);
}

async function denseSelection(page, output) {
  const canvas = page.locator('.scenario-engineering-canvas');
  assert.equal(await canvas.locator('.engineering-node').count(),34);
  await page.locator('.participation-result').getByRole('button',{name:'Inspect atom',exact:true}).click();
  await canvas.scrollIntoViewIfNeeded();
  const selected = canvas.locator('.engineering-node.is-selected');
  assert.equal(JSON.parse(await selected.getAttribute('data-inspection-identity')).at(-1),'atom-0030');
  assert.equal(await selected.locator('.native-selection-marker').count(),1);
  assert.equal(await page.locator('[data-attention]').count(),0);
  await page.screenshot({path:output+'/r1-backlog-overview.png'});
  await page.getByRole('button',{name:'Show inspected atom',exact:true}).click();
  await page.screenshot({path:output+'/r1-backlog-detail.png'});
  await page.getByRole('button',{name:'Return to previous subject',exact:true}).click();
  console.log('PASS static selected backlog atom-0030 at overview and detail zoom; 34 native nodes and assistance off');
}
module.exports = {inspectOutsideCamera, scopeConfirmation, denseSelection};
