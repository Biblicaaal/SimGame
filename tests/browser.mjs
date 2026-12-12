// Optional Playwright integration. Uses an isolated browser profile and no external AI.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createServer } from '../preview.mjs';
import { pack, unpack } from '../dist/saves.js';
import { money } from '../dist/engine.js';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
const profile = await mkdtemp(path.join(tmpdir(), 'elsewhere-test-'));
let server,
  ctx,
  page,
  port = 0;
const errors = [];
async function launch() {
  server = createServer({});
  await new Promise((done) => server.listen(port, '127.0.0.1', done));
  port = server.address().port;
  ctx = await chromium.launchPersistentContext(profile, {
    channel: process.env.CHROME_CHANNEL,
    headless: true,
    viewport: { width: 1440, height: 920 },
  });
  page = ctx.pages()[0];
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.setDefaultTimeout(5000);
  await page.goto('http://127.0.0.1:' + port);
  await page.locator('#heading h1').waitFor();
}
const close = async () => {
  await ctx?.close();
  if (server?.listening) await new Promise((done) => server.close(done));
};
const view = (x) => page.locator('#navigation').getByRole('button', { name: x, exact: true }).click();
const click = (x) => page.getByRole('button', { name: x, exact: true }).first().click();
const field = (label, value) => page.getByLabel(label, { exact: true }).first().fill(String(value));
const text = (selector) => page.locator(selector).innerText();
async function exportGame() {
  await view('Settings');
  const file = page.waitForEvent('download');
  await click('Export save');
  return unpack(await readFile(await (await file).path(), 'utf8'));
}
try {
  await launch();
  await click('Choose offline');
  await click('New life');
  await page.locator('#scenario').selectOption('custom');
  await field('Starting place', 'Valparaíso, Chile');
  await page.locator('#biome').selectOption('city');
  await field('Your name', 'Ada Rivera');
  await field('Starting cash · USD', 1000);
  await click('Begin this life');
  await page.locator('#newLife').waitFor({ state: 'hidden' });
  await page.locator('#actionInput').fill('I look for paid work');
  await page.locator('#actionInput').press('Enter');
  await page.getByText('Find casual work', { exact: true }).waitFor();
  assert.ok((await page.locator('header').boundingBox()).y >= 0, 'Header must remain visible');
  assert.match(await text('#status'), /1,019.50/);
  if (process.env.QA_DIR) await page.screenshot({ path: path.join(process.env.QA_DIR, 'overview.png') });
  await view('Career');
  await click('Apply');
  await click('Interview');
  await click('Negotiate');
  await click('Accept');
  await click('Work 6 hours');
  await view('Inventory');
  await click('Drink');
  await view('Inventory');
  await click('Eat');
  await view('Overview');
  await click('Rest');
  await view('Businesses');
  await field('Company name', 'Bright Harbor');
  await click('Register company');
  await click('Fund business');
  await click('Buy supplies');
  await click('Hire');
  await click('Open for 3 hours');
  await click('Delegate daily');
  await click('Enable weekly draws');
  await view('Calendar');
  await page.locator('[data-op*=work]').first().click();
  await click('30 days');
  await view('Finances');
  await click('Transfer');
  const game = await exportGame();
  assert.equal(game.accounts.savings, 100);
  assert.ok(game.jobs[0].shifts > 0);
  assert.equal(game.businesses[0].employees[0].paid, 30 * game.businesses[0].employees[0].salary);
  assert.equal(game.dayCount, 30);
  assert.ok((await text('#status')).includes(money(game.cash)));
  await page.locator('[data-save="slot 1"]').click();
  await page.locator('[data-load="slot 1"]').waitFor();
  console.log('UI and export agree at turn', game.turn, 'cash', game.cash);
  await close();
  await launch();
  assert.deepEqual(await exportGame(), game);
  console.log('Browser and server restart restored the full world');
  await view('Character');
  await click('Wash');
  await view('Settings');
  await page.locator('[data-load="slot 1"]').click();
  assert.deepEqual(await exportGame(), game);
  await page.locator('[name=provider]').selectOption('mock');
  await click('Save narrator');
  await page.locator('#actionInput').fill('I speak to a guide.');
  await click('Make your move ↵');
  await page.getByText('Jo', { exact: true }).first().waitFor();
  const after = await exportGame();
  assert.equal(after.usage.requests, 1);
  assert.ok(after.people.some((x) => x.name === 'Jo'));
  for (const width of [1366, 390]) {
    await page.setViewportSize({ width, height: 820 });
    for (const label of await page.locator('#navigation button').allInnerTexts()) {
      await view(label);
      assert.equal(await text('#heading h1'), label);
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
        'Overflow at ' + width + ' in ' + label,
      );
    }
    if (process.env.QA_DIR) {
      await view('Businesses');
      await page.screenshot({ path: path.join(process.env.QA_DIR, 'business-' + width + '.png') });
    }
  }
  await view('Settings');
  await page.locator('#importFile').setInputFiles({
    name: 'broken.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"version":77}'),
  });
  await page.locator('#notice').filter({ hasText: 'Invalid save' }).waitFor();
  assert.deepEqual(await exportGame(), after);
  await page.locator('#importFile').setInputFiles({
    name: 'valid.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(pack(game))),
  });
  await page.locator('#heading h1').filter({ hasText: 'Overview' }).waitFor();
  assert.deepEqual(await exportGame(), game);
  const other = await ctx.newPage();
  await other.goto('http://127.0.0.1:' + port);
  await other.locator('#heading h1').waitFor();
  await view('Character');
  await click('Wash');
  await other.locator('#navigation [data-view=Character]').click();
  await other.getByRole('button', { name: 'Exercise' }).click();
  await other.locator('#notice').filter({ hasText: 'different tab' }).waitFor({ timeout: 5000 });
  await other.close();
  const updated = await exportGame();
  assert.equal(updated.turn, game.turn + 1);
  assert.equal(updated.journal.at(-1).type, 'wash');
  await page.route('**/api/status', (route) => route.fulfill({ json: { openrouter: true } }));
  await page.route('**/api/narrate', async (route) => {
    await new Promise((done) => setTimeout(done, 800));
    await route
      .fulfill({
        json: { outcome: { title: 'Too late', narrative: 'This response arrived too late.', minutes: 10 } },
      })
      .catch(() => {});
  });
  await page.reload();
  await view('Settings');
  await page.locator('[name=provider]').selectOption('openrouter');
  await click('Save narrator');
  await page.locator('#actionInput').fill('Try a request.');
  await click('Make your move ↵');
  await click('Cancel request');
  await page.locator('#notice').filter({ hasText: 'Cancelled' }).waitFor();
  assert.deepEqual(await exportGame(), updated);
  console.log('JSON import, corrupt import, stale tab and cancelled narrator verified.');
  await page.unroute('**/api/narrate');
  const received = [];
  const intro = {
    title: 'The latch',
    minutes: 1,
    narrative: 'Jo points to the porch gate.',
    dialogue: [
      { speaker: 'Jo', text: 'The latch is coming loose.' },
      { speaker: 'Ada Rivera', text: 'I promise to repair that.' },
    ],
  };
  const answer = {
    title: 'The toolbox',
    minutes: 1,
    narrative: 'Jo taps the lid of the toolbox.',
    dialogue: [{ speaker: 'Jo', text: 'Yes, the hammer is inside.' }],
  };
  const drafts = [intro, { ...intro, title: 'The loose latch' }, answer, answer, answer];
  await page.route('**/api/narrate', (route) => {
    received.push(route.request().postDataJSON().messages.at(-1).content);
    return route.fulfill({ json: { outcome: drafts.shift() } });
  });
  const ask = async (input) => {
    await page.locator('#actionInput').fill(input);
    await page.locator('#actionInput').press('Enter');
  };
  const question = "*I look at Jo* ''What do you need?''",
    follow = "''Do you have a hammer?''",
    last = 'Inspect the fence.';
  await view('Overview');
  await ask(question);
  await page.getByText('The latch', { exact: true }).first().waitFor();
  assert.equal(await page.locator('.scene .intention').first().textContent(), question);
  assert.equal(await page.getByText('I promise to repair that.', { exact: false }).count(), 0);
  await ask(follow);
  await page.getByText('The toolbox', { exact: true }).first().waitFor();
  assert.equal(await page.locator('.scene .intention').first().textContent(), follow);
  assert.match(await page.locator('.scene .speech').first().textContent(), /Jo.*hammer/);
  await ask(last);
  await page.locator('#notice').filter({ hasText: 'repeated a recent scene' }).waitFor();
  assert.equal(await page.locator('#actionInput').inputValue(), last);
  assert.deepEqual(received, [question, follow, follow, last, last]);
  const saved = await exportGame();
  assert.equal(saved.turn, updated.turn + 2);
  assert.equal(saved.cash, updated.cash);
  assert.deepEqual(saved.journal.at(-2).dialogue, [intro.dialogue[0]]);
  assert.equal(saved.journal.at(-1).action, follow);
  console.log('Verified exact input, NPC-only replies, correction, preserved draft and single commits.');
  assert.deepEqual(errors, []);
  console.log('All sections, manual restore, mock turn and responsive width checks passed');
} catch (e) {
  console.error((await text('body').catch(() => '')).slice(0, 1600));
  if (process.env.QA_DIR) await page.screenshot({ path: path.join(process.env.QA_DIR, 'failure.png') });
  throw e;
} finally {
  await close();
}
