// Optional browser regression test. Requires Playwright with Chrome installed.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { chromium } = require('playwright');

const url = process.argv[2] || 'http://127.0.0.1:8000/';

async function checkRenderer(page) {
  // Check pixels, not just switch states. Keep the set of alerts small so
  // an unrelated card can't end up in a shortcut's sampling rectangle.
  const results = await page.evaluate(() => {
    const st = { ...LM.app.state, rows: LM.app.state.rows.slice(0, 2), screen: { ...LM.app.state.screen } };
    const sc = st.screen;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const results = [];
    for (const [device, dev] of Object.entries(LM.DEVICES)) {
      const { w, h, ctrlX, ctrlY, statusCy, statusRight } = dev;
      const regions = {
        battery: [w - statusRight - 30, statusCy - 8, 30, 16],
        flashlight: [ctrlX - 20, h - ctrlY - 20, 40, 40],
        camera: [w - ctrlX - 20, h - ctrlY - 20, 40, 40],
        homeBar: [w / 2 - 70, h - 14, 140, 7],
        focus: [w / 2 - 50, h - ctrlY - 12, 100, 24],
      };
      const sample = (rect) => ctx.getImageData(...rect).data;
      for (const layout of ['expanded', 'stack', 'lock']) {
        Object.assign(sc, { device, layout, statusBar: true, battery: 54, flashlight: true, camera: true, homeBar: true, focus: true });
        sc.carrier = '';
        LM.render(st, canvas, 1);
        const empty = sample([0, 0, w, dev.safeTop]);
        sc.carrier = 'A very long network name that must fit';
        LM.render(st, canvas, 1);
        const labelled = sample([0, 0, w, dev.safeTop]);
        const left = (i) => Math.floor(i / 4) % w < w / 2 - 32;
        if (labelled.some((v, i) => v !== empty[i] && left(i)) !== (layout === 'lock') ||
            labelled.some((v, i) => v !== empty[i] && !left(i))) results.push([device, layout, 'carrier']);
        const before = Object.values(regions).map(sample);
        for (const key of Object.keys(regions)) {
          const previous = sc[key];
          sc[key] = key === 'battery' ? 7 : false;
          LM.render(st, canvas, 1);
          Object.entries(regions).forEach(([name, rect], i) => {
            const changed = sample(rect).some((v, j) => v !== before[i][j]);
            if (changed !== (name === key)) results.push([device, layout, key, name]);
          });
          sc[key] = previous;
        }
      }
    }
    return results;
  });
  assert.deepEqual(results, [], 'Expected each phone detail to affect its own region');
}

async function checkExport(page) {
  const downloaded = page.waitForEvent('download');
  await page.click('#download');
  const png = readFileSync(await (await downloaded).path());
  const preview = await page.locator('#preview').evaluate((canvas) => canvas.toDataURL().split(',')[1]);
  assert.ok(png.equals(Buffer.from(preview, 'base64')), 'Downloaded PNG differs from preview');
}

async function checkEditor(page) {
  const click = (key) => page.click('[data-bind="screen.' + key + '"]');
  const crop = () => page.click('.details [data-value="auto"]');
  const isFull = async () => {
    await page.waitForFunction(() => document.querySelector('#preview').height === 2622 && LM.app.sharp);
    assert.equal(await page.locator('[data-bind="crop"] [data-value="full"][aria-pressed="true"]').count(), 2);
  };
  await page.click('#tab-design');
  const carrier = page.getByLabel('Carrier name');
  assert.equal(await carrier.isVisible(), false);
  await isFull();
  for (const key of ['flashlight', 'camera', 'homeBar', 'statusBar', 'focus']) {
    await crop();
    await page.waitForFunction(() => document.querySelector('#preview').height < 2622);
    await click(key);
    await isFull();
  }
  assert.equal(await page.isChecked('[data-bind="screen.statusBar"]'), false);
  assert.equal(await page.isChecked('[data-bind="screen.focus"]'), true);
  await crop();
  await page.locator('[data-bind="screen.battery"]').press('Home');
  await isFull();
  assert.equal(await page.isChecked('[data-bind="screen.statusBar"]'), true);
  assert.equal(await page.textContent('[data-for="screen.battery"]'), '1%');
  await page.click('#phonePreview');
  assert.equal(await page.locator('#peek canvas').evaluate((el) => el.height), 2622);
  await page.keyboard.press('Escape');
  await checkExport(page);
  await crop();
  await checkExport(page);
  await page.click('[data-value="lock"]');
  await isFull();
  await click('statusBar');
  await crop();
  await carrier.fill('BH Telecom');
  await isFull();
  assert.equal(await page.isChecked('[data-bind="screen.statusBar"]'), true);
  await checkExport(page);
  await page.reload({ waitUntil: 'networkidle' });
  await isFull();
  const screen = await page.evaluate(() => LM.app.state.screen);
  assert.equal(screen.layout, 'lock');
  assert.equal(screen.carrier, 'BH Telecom');
  assert.equal(screen.focus, true);
  assert.equal(screen.battery, 1);
  assert.equal(screen.flashlight || screen.camera || screen.homeBar, false);
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto(url, { waitUntil: 'networkidle' });
    await checkRenderer(page);
    await checkEditor(page);
    assert.deepEqual(errors, []);
    console.log('Passed phone details, cropping, export and reload checks for', url);
  } finally {
    await browser.close();
  }
})();
