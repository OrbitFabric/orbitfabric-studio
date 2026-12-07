// Run beside the Vite scenario-browser preview using freshly exported pinned reports.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

async function review() {
  const output = process.argv[2];
  if (!output) throw new Error('Supply a screenshot output directory');
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
    args: JSON.parse(process.env.CHROMIUM_ARGS_JSON || '[]'),
  });
  const page = await browser.newPage({ viewport: { width: 1672, height: 941 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const capture = async name => {
    await page.evaluate(() => document.fonts.ready);
    await page.mouse.move(0, 0);
    await page.screenshot({path: path.join(output, name + '.png'), animations: 'disabled'});
  };
  const nav = name => page.locator('.workspace-nav').getByRole('button', {name, exact: true}).click();
  try {
    await page.goto('http://127.0.0.1:1420/tools/test/scenario-browser/index.html?evidence=r1');
    await page.getByRole('button', {name: 'Open Mission', exact: true}).click();
    await page.locator('.participant-card').first().waitFor();
    assert.equal(await page.locator('html').getAttribute('data-studio-visual-identity'), 'dark-dimmed');
    await capture('atlas');
    await page.getByRole('button', {name: 'Engineering questions', exact: true}).click();
    await page.getByLabel('Question', {exact: true}).waitFor();
    await capture('questions');
    await page.getByRole('button', {name: 'Close investigation'}).click();

    await nav('Operations');
    await page.locator('.operational-state-flow .react-flow__edge').first().waitFor();
    assert.equal(await page.locator('#operations-mode-select option').count(), 7);
    assert.equal(await page.locator('.operational-state-flow .react-flow__edge').count(), 8);
    await capture('operations');
    const autonomy = page.locator('.autonomy-focus');
    for (const id of ['auto_stop_payload_on_low_power','eps.low_battery_warning','payload.stop_acquisition','onboard_autonomy'])
      assert.ok((await autonomy.innerText()).includes(id), id);
    await autonomy.scrollIntoViewIfNeeded();
    await capture('operations-autonomy');

    await nav('Explore');
    const search = page.getByPlaceholder('ID or display name');
    await search.fill('payload.stop_acquisition');
    await page.locator('.entity-row').first().click();
    await capture('explore-inspector');
    await nav('Relations');
    await page.locator('.context-node').first().waitFor();
    await capture('relations');
    await nav('Explore');
    assert.equal(await search.inputValue(), 'payload.stop_acquisition');
    await page.getByRole('button', {name: 'Clear inspection', exact: true}).click();

    await nav('Integrations');
    await page.locator('.adapter-lifecycle').waitFor();
    await capture('integrations');
    await page.locator('.lifecycle-lane').first().scrollIntoViewIfNeeded();
    await capture('adapter-lifecycle');

    await nav('Scenarios');
    await page.getByRole('button', {name: 'Choose Scenario', exact: true}).click();
    await page.locator('.scenario-hero').waitFor();
    await page.locator('.scenario-sources > summary').click();
    assert.equal(await page.locator('.source-candidate').count(), 5);
    await capture('scenario-sources');
    await page.locator('.scenario-sources > summary').click();
    await page.getByLabel('Inspect atom', {exact: true}).selectOption('atom-0004');
    await page.locator('.experience-inspector').waitFor();
    await capture('declaration-inspector');
    await page.getByRole('button', {name: 'Clear inspection', exact: true}).click();

    await nav('Evidence');
    await page.getByRole('button', {name: 'Load Integration Result', exact: true}).click();
    await page.locator('.replay-lane').first().waitFor();
    await page.getByRole('button', {name: 'Load Evidence Set', exact: true}).click();
    await page.locator('.evidence-record').first().waitFor();
    await page.locator('.replay-heading').scrollIntoViewIfNeeded();
    await capture('evidence-replay');
    for (const width of [960, 640]) {
      await page.setViewportSize({width, height: 800});
      await nav('Overview');
      await page.locator('.participant-card').first().waitFor();
      await capture('atlas-' + width);
      const positions = await page.locator('.workspace-nav button, .topbar-actions > button').evaluateAll(elements =>
        elements.map(e => { const r = e.getBoundingClientRect(); return [r.left,r.right,r.top,r.bottom]; }));
      for (const [i,a] of positions.entries()) for (const b of positions.slice(i+1))
        assert.ok(a[1] <= b[0]+1 || b[1] <= a[0]+1 || a[3] <= b[2]+1 || b[3] <= a[2]+1, 'overlapping header controls');
    }
    assert.deepEqual(errors, []);
    console.log('PASS Atlas, questions, Operations 7/8 and independent fault action, Explore filter, Relations, Inspector, Integrations, Lifecycle, five Scenario files, retained Result/Evidence, 960/640 header bounds.');
  } finally { await browser.close(); }
}
review().catch(error => { console.error(error); process.exitCode = 1; });
