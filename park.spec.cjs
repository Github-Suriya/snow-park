const { test, expect } = require('@playwright/test');
const { spawn } = require('node:child_process');
const path = require('node:path');
test.use({ launchOptions: { channel: 'chrome' } });
const http = require('node:http').createServer((req, res) => {
  const file = path.resolve('out', req.url.slice(11) || 'index.html');
  if (!file.startsWith(path.resolve('out') + path.sep)) return res.end();
  res.setHeader(
    'Content-Type',
    { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' }[
      path.extname(file)
    ] || 'text/plain',
  );
  require('node:fs')
    .createReadStream(file)
    .on('error', () => res.end())
    .pipe(res);
});
let server;
test.beforeAll(() => {
  http.listen(3100, '127.0.0.1');
  server = spawn(process.execPath, ['rooms.cjs'], {
    env: { ...process.env, PORT: '18787' },
    windowsHide: true,
    stdio: 'inherit',
  });
});
test.afterAll(() => {
  http.close();
  server.kill();
});
async function visit(page, errors) {
  page.on('pageerror', (e) => {
    console.error(e);
    errors.push(e);
  });
  await page.goto('http://127.0.0.1:3100/snow-park/');
  await page.waitForFunction(() => window.SnowGameEngine);
}
const click = (p, name) =>
  p.getByRole('button', { name, exact: true }).first().click({ timeout: 2500 });
test('tools and two player room', async ({ page, context }) => {
  const errors = [];
  const b = await context.newPage();
  await visit(page, errors);
  await visit(b, errors);
  await click(page, 'Play');
  for (const id of ['trees-left', 'swings', 'slide']) {
    const r = await page.locator('#pg-' + id).boundingBox();
    await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
  }
  await expect
    .poll(() => page.evaluate(() => SnowGameEngine.snapshot().balls.length))
    .toBe(2);
  await click(page, 'Paint');
  await page.mouse.move(110, 320);
  await page.mouse.down();
  await page.mouse.move(420, 450, { steps: 12 });
  await page.mouse.up();
  await click(page, 'Park');
  await click(page, 'Lake');
  await click(page, 'Night');
  await click(page, 'Save park');
  await page.evaluate(() => SnowGameEngine.reset());
  page.on('dialog', (dialog) => dialog.accept());
  await click(page, 'Park');
  await click(page, 'Load park');
  expect(
    await page.evaluate(() => SnowGameEngine.snapshot().strokes.length),
  ).toBe(1);
  for (const p of [page, b]) {
    await click(p, 'Friends');
    await p.getByLabel('Room server').fill('ws://127.0.0.1:18787');
  }
  await click(page, 'Create room');
  await expect(page.locator('.roomtag')).toBeVisible();
  await b
    .getByLabel('Room code')
    .fill((await page.locator('.roomtag').innerText()).slice(0, 6));
  await click(b, 'Join room');
  await expect(page.locator('.visitor')).toBeVisible();
  await expect
    .poll(() => b.evaluate(() => SnowGameEngine.getState().visitors))
    .toBe(1);
  for (const p of [page, b]) {
    await click(p, 'Friends');
    await expect(p.locator('.sheet h2')).toHaveText('Friends');
    await click(p, 'Join battle');
  }
  await expect(b.locator('.roomtag')).toContainText('0 hits');
  await b.mouse.move(640, 360);
  await expect(page.locator('.visitor')).toHaveCSS('left','640px');
  await expect(page.locator('.visitor')).toHaveCSS('top','360px');
  await page.mouse.move(400, 360);
  await page.mouse.down();
  await page.mouse.move(200, 420);
  await page.mouse.up();
  await expect(page.locator('.roomtag')).toContainText('1 hit');
  await b.close();
  await expect(page.locator('.roomtag')).toContainText('1/4');
  expect(errors).toEqual([]);
});
test('phone tools', async ({ page }) => {
  const errors = [];
  await page.setViewportSize({ width: 375, height: 812 });
  await visit(page, errors);
  await click(page, 'Style');
  await page.screenshot({ path: 'test-results/phone.png' });
  await click(page, 'Play');
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.screenshot({ path: 'test-results/desktop.png' });
  expect(errors).toEqual([]);
});

test('stack balls and customize a finished snowman', async ({ page }) => {
  const errors = [];
  await visit(page, errors);
  await page.evaluate(() => {
    SnowGameEngine.drop(420, 680);
    SnowGameEngine.drop(810, 680);
    SnowGameEngine.fastForward(2);
  });
  const [a, b] = await page.evaluate(
    () => SnowGameEngine.getState().ballPositions,
  );
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y - 24, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator('#snowman-counter strong')).toHaveText('1');
  await click(page, 'Style');
  await click(page, 'Top hat');
  await page.mouse.click(b.x, b.y - 12);
  expect(
    await page.evaluate(() => SnowGameEngine.snapshot().snowmen[0].hat),
  ).toBe(1);
  expect(errors).toEqual([]);
});


