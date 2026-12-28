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
  await expect(b.locator('.mine.fighter')).toHaveCSS('left', '1024px');
  await b.mouse.move(1024, 468);
  await b.mouse.down();
  await b.mouse.move(640, 360, { steps: 8 });
  await b.mouse.up();
  await expect(page.locator('.visitor')).toHaveCSS('left', '640px');
  await expect(page.locator('.visitor')).toHaveCSS('top', '360px');
  await page.mouse.click(640, 360);
  await expect(page.locator('.roomtag')).toContainText('1 hit');
  await expect(page.locator('.splat')).toBeVisible();
  await page.screenshot({ path: 'test-results/fight.png' });
  await expect(b.locator('.mine .hp')).toHaveAttribute('aria-valuenow', '2');
  for (const hits of [2, 3]) {
    await page.waitForTimeout(600);
    await page.mouse.click(640, 360);
    await expect(b.locator('.rank').first().locator('b')).toHaveText(
      String(hits),
    );
  }
  await expect(page.locator('.visitor.frozen')).toBeVisible();
  await expect(b.locator('.mine .hp')).toHaveAttribute('aria-valuenow', '3', {
    timeout: 5000,
  });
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
  await click(page, 'Build');
  const y = await page.evaluate(() => SnowGameEngine.view().top);
  await page.mouse.move(b.x, b.y - 12);
  await page.mouse.down();
  await page.mouse.move(555, y - 30, { steps: 8 });
  await page.mouse.up();
  expect(
    await page.evaluate(() => SnowGameEngine.snapshot().snowmen[0].surface),
  ).toBe('ledge');
  await click(page, 'Throw');
  const top = await page.evaluate(() => SnowGameEngine.view().top);
  await page.mouse.click(555, top - 20);
  await expect(page.locator('#snowman-counter strong')).toHaveText('0');
  await expect(page.locator('.score')).toContainText('Snowman smashed');
  expect(errors).toEqual([]);
});

test('collect only real snow, never air or a dry bank', async ({ page }) => {
  const errors = [];
  await visit(page, errors);
  const y = await page.evaluate(
    () => SnowGameEngine.getState().ledgeBounds.topY,
  );
  const radius = () =>
    page.evaluate(() => SnowGameEngine.getState().carryingRadius);
  await page.mouse.move(340, y - 30);
  await page.mouse.move(800, y - 30, { steps: 14 });
  expect(await radius()).toBe(0);
  await page.mouse.move(800, y - 4);
  await page.mouse.move(680, y - 4, { steps: 14 });
  const size = await radius();
  expect(size).toBeGreaterThan(8);
  await page.mouse.move(140, 270, { steps: 10 });
  expect(await radius()).toBe(size);
  await page.evaluate(() => {
    SnowGameEngine.reset();
    for (let x = 400; x < 800; x += 15)
      while (SnowGameEngine.scoop(x, 3, true)) {}
  });
  await page.mouse.move(490, 713);
  await page.mouse.move(700, 713, { steps: 12 });
  expect(await radius()).toBe(0);
  expect(errors).toEqual([]);
});
test('five throws with aim, hit, miss and replay', async ({ page }) => {
  const errors = [];
  await visit(page, errors);
  await click(page, 'Throw');
  await page.mouse.move(790, 420);
  await expect(page.locator('.guide path')).toBeVisible();
  await page.screenshot({ path: 'test-results/throw.png' });
  await page.mouse.click(510, 320);
  await expect(page.locator('.score')).toContainText('Miss');
  for (let i = 2; i <= 5; i++) {
    await expect(page.locator('.score')).toContainText('Shot ' + i);
    const rect = await page.locator('.bullseye').boundingBox();
    await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await expect(page.locator('.score')).toContainText('Hit!');
  }
  await expect(page.locator('.score')).toContainText('4 of 5');
  await click(page, 'Play again');
  await expect(page.locator('.score')).toContainText('Shot 1');
  expect(errors).toEqual([]);
});
test('touch can finish the range using fresh snow nearby', async ({
  browser,
}) => {
  const phone = await browser.newPage({
    hasTouch: true,
    viewport: { width: 375, height: 812 },
  });
  const errors = [];
  await visit(phone, errors);
  await phone.getByRole('button', { name: 'Throw' }).tap();
  for (let i = 1; i <= 5; i++) {
    await expect(phone.locator('.score')).toContainText('Shot ' + i);
    const box = await phone.locator('.bullseye').boundingBox();
    await phone.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(phone.locator('.score')).toContainText('Hit!');
  }
  await expect(phone.locator('.score')).toContainText('5 of 5');
  expect(errors).toEqual([]);
  await phone.close();
});
test('four animals and a working battle toolbar on a phone', async ({
  browser,
}) => {
  const phone = await browser.newPage({
    hasTouch: true,
    viewport: { width: 375, height: 812 },
  });
  const errors = [];
  await visit(phone, errors);
  await click(phone, 'Friends');
  await phone.getByLabel('Room server').fill('ws://127.0.0.1:18787');
  await click(phone, 'Create room');
  const code = (await phone.locator('.roomtag').innerText()).slice(0, 6);
  const friends = [];
  try {
    for (let i = 0; i < 3; i++) {
      const ws = new (require('ws'))('ws://127.0.0.1:18787');
      friends.push(ws);
      await require('node:events').once(ws, 'open');
      ws.send(JSON.stringify({ type: 'join', code }));
      ws.send(JSON.stringify({ type: 'battle', active: true }));
    }
    await click(phone, 'Friends');
    await click(phone, 'Join battle');
    await expect(phone.locator('.fighter')).toHaveCount(4);
    await expect(phone.locator('.rank')).toHaveCount(4);
    await phone.waitForTimeout(450);
    await phone.screenshot({ path: 'test-results/team.png' });
    await phone.touchscreen.tap(300, 528);
    await expect(phone.locator('.rank').first().locator('b')).toHaveText('1');
    await click(phone, 'Friends');
    await click(phone, 'Stop battle');
    await expect(phone.locator('.duel')).toHaveCount(0);
    expect(errors).toEqual([]);
  } finally {
    friends.forEach((ws) => ws.close());
    await phone.close();
  }
});
