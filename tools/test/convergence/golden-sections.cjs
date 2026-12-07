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
    await page.getByText('Core reports no installed adapter instances.', {exact: true}).waitFor();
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
    await page.locator('.replay-lane').first().evaluate(element => element.scrollIntoView({block: 'center'}));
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
    // Compare the two real layouts at the supplied target sizes. Use an ordinary
    // Scenario session for the portrait, without the separate replay test banner.
    await page.setViewportSize({width: 848, height: 1855});
    await page.goto('http://127.0.0.1:1420/tools/test/scenario-browser/index.html');
    await page.getByRole('button', {name: 'Open Mission', exact: true}).click();
    await page.locator('.participant-card').first().waitFor();
    await nav('Scenarios');
    await page.getByText('Choose a Scenario to understand its intent', {exact: true}).waitFor();
    const choose = page.getByRole('button', {name: 'Choose Scenario', exact: true});
    await choose.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    assert.equal(await choose.evaluate(e => e.matches(':focus-visible') && parseFloat(getComputedStyle(e).outlineWidth) >= 2), true);
    // Pause only the browser transport. The product renders its real pending state.
    await page.evaluate(() => {
      const ipc = window.__TAURI_INTERNALS__;
      const invoke = ipc.invoke;
      ipc.invoke = async (...args) => {
        if (args[0] === 'run_core_export_scenario_declaration') {
          ipc.invoke = invoke;
          await new Promise(resolve => { window.resumeGoldenRead = resolve; });
        }
        return invoke(...args);
      };
    });
    await choose.click();
    await page.getByText('Reading Scenario through Core...', {exact: true}).waitFor();
    assert.equal(await page.getByRole('button', {name: 'Refresh Scenario', exact: true}).isDisabled(), true);
    await page.evaluate(() => window.resumeGoldenRead());
    await page.locator('.scenario-hero').waitFor();
    await page.locator('.scenario-sources > summary').click();
    const groupTitles = await page.locator('.scenario-group-heading').allTextContents();
    assert.deepEqual(groupTitles, ['Declaration setup', 'Authored actions', 'Declared expectations']);
    await page.locator('.scenario-atom[data-atom-role="action"] > details > summary').first().click();
    await page.locator('.workspace-primary').evaluate(el => el.scrollTo(0,0));
    await capture('scenario-portrait');
    // Both unavailable inputs and displayed authority labels must stay legible.
    const contrast = await page.locator('.scenario-accounting dt').first().evaluate(el => {
      const luminance = css => css.match(/[0-9.]+/g).slice(0,3).map(Number)
        .map(n => n / 255).map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4)
        .reduce((sum,n,i) => sum + n * [.2126,.7152,.0722][i], 0);
      const ink = luminance(getComputedStyle(el).color);
      const sample = document.createElement('span');
      sample.style.color = 'var(--dd-raised)';
      el.appendChild(sample);
      const bg = luminance(getComputedStyle(sample).color);
      sample.remove();
      return (ink + .05) / (bg + .05);
    });
    assert.ok(contrast >= 4.5, 'metric label contrast');
    console.log('PASS empty and pending Scenario, keyboard focus, authored sections, 848×1855 portrait, metric label contrast', contrast.toFixed(2));
    assert.deepEqual(errors, []);
    console.log('PASS Atlas, questions, Operations 7/8 and independent fault action, Explore filter, Relations, Inspector, Integrations, Lifecycle, five Scenario files, retained Result/Evidence, 960/640 header bounds.');
  } finally { await browser.close(); }
}
review().catch(error => { console.error(error); process.exitCode = 1; });
