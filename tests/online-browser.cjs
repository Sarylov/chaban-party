// Проверка через настоящие сетевые каналы. Запускается отдельно от локального npm test.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');

async function run(browser, url) {
  const host = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const guest = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  for (const page of [host, guest]) {
    page.setDefaultTimeout(25000);
    page.on('pageerror', (err) => errors.push(err.message));
    // Одинаковый порядок раздачи при каждой проверке, ключи по-прежнему случайные.
    await page.addInitScript(() => {
      Math.random = () => 0.5;
    });
    if (process.argv.includes('--relay'))
      await page.routeWebSocket(/peerjs\.com/, (ws) => ws.close());
    if (process.argv.includes('--direct'))
      await page.routeWebSocket(/broker\.|public\.cloud\.shiftr\.io/, (ws) => ws.close());
    if (process.argv.includes('--vpn')) {
      // Оставляем только настоящий WSS на 443, без PeerJS и нестандартных портов.
      await page.routeWebSocket(/peerjs\.com|:8084|:8884/, (ws) => ws.close());
      await page.addInitScript(() => {
        window.WebSocket = class extends WebSocket {
          constructor(...args) {
            super(...args);
            if (this.url.startsWith('wss://public.cloud.shiftr.io/')) window.backup = this;
          }
        };
      });
    }
  }
  await host.goto(url);
  await host.click('#online');
  const link = await host.inputValue('#roomLink');
  assert.match(new URL(link).hash, /^#room=[A-Za-z0-9_-]{87}$/);
  await host.click('#editRoomDeck');
  await host.click('#bank [data-toggle]');
  await host.click('#roomDetails');
  assert.equal(await host.inputValue('#roomLink'), link);
  await host.keyboard.press('Escape');
  await guest.goto(url);
  await guest.click('#clan');
  await guest.click('[data-faction="1"]');
  await guest.waitForSelector('#activeDeck .exclusive');
  await guest.click('#boss');
  await guest.click('[data-captain="4"]');
  await guest.click('#bank [data-toggle]');
  const deck = () =>
    guest
      .locator('#activeDeck .fullcard')
      .evaluateAll((list) => list.map((card) => card.dataset.redux));
  const previous = await deck();
  await guest.goto(link);
  await guest.waitForSelector('#cancelInvite');
  assert.deepEqual(await deck(), previous);
  assert.match(await guest.innerText('#boss'), /Ян Кальвейт/);
  assert.equal(await guest.locator('[data-edit]').count(), 0);
  await guest.click('#go');
  await guest.click('#joinRoom');
  await host.waitForSelector('#go:enabled');
  assert.equal(await host.innerText('#go'), 'Начать партию');
  await host.click('#roomDetails');
  await host.waitForSelector('#startRoom');
  assert.match(await host.innerText('.roomSeats'), /Фольтест.*27/);
  assert.match(await host.innerText('.roomSeats'), /Нильфгаард.*Ян Кальвейт.*27/);
  await host.click('#editRoomDeck');
  await host.click('#activeDeck [data-toggle]:has(.seal b)');
  await host.click('#activeDeck [data-toggle]:has(.seal b)');
  assert.equal(await host.isDisabled('#go'), true);
  await host.click('#bank [data-toggle]:has(.seal b)');
  await host.click('#bank [data-toggle]:has(.seal b)');
  await host.click('#roomDetails');
  await host.click('#startRoom');
  for (const page of [host, guest]) await page.waitForSelector('.carrow.ready');
  assert.equal(await host.locator('.handcard').count(), 10);
  assert.equal(await guest.locator('.handcard').count(), 10);
  await guest.waitForSelector('.spot.s0 [data-redux="0"]');
  await guest.keyboard.press('ArrowRight');
  await guest.waitForSelector('.spot.s0 [data-redux="3"]');
  await guest.click('#choose');
  await guest.waitForFunction(() => document.querySelector('.titlebar')?.innerText.includes('1'));
  await guest.waitForSelector('.spot.s0 [data-redux="208"]');
  await guest.click('#done');
  await host.click('#done');
  await host.waitForSelector('#pass:enabled');
  await guest.waitForSelector('#modal:not([open])', { state: 'attached' });
  assert.equal(await host.innerText('.turnBanner[data-turn="player"]'), 'Ваш ход');
  assert.equal(await guest.innerText('.turnBanner[data-turn="opponent"]'), 'Ход соперника');
  await guest.click('[data-pile="0"]');
  assert.match(await guest.innerText('#modal'), /из 27/);
  await guest.click('#close');
  await host.click('.handcard[data-redux="3"]');
  await host.click('.team0 .lane.target', { position: { x: 12, y: 12 } });
  await guest.waitForSelector('#pass:enabled');
  assert.equal(await guest.innerText('.turnBanner[data-turn="player"]'), 'Ваш ход');
  assert.equal(await host.innerText('.turnBanner[data-turn="opponent"]'), 'Ход соперника');
  assert.equal(await guest.locator('.lane.frost').count(), 2);
  if (process.argv.includes('--vpn')) {
    // Разрываем единственный канал перед ходом. Комната должна сохраниться.
    await guest.evaluate(() => {
      window.dropped = window.backup;
      window.dropped.close();
    });
  }
  await guest.click('.handcard[aria-label^="Геральт"]');
  await guest.click('.team1 .lane.target', { position: { x: 12, y: 12 } });
  await host.waitForSelector('.team1 .unit[aria-label^="Геральт"]');
  if (process.argv.includes('--vpn')) {
    const restored = await guest.evaluate(
      () => window.backup !== window.dropped && window.backup.readyState === WebSocket.OPEN,
    );
    assert(restored, 'Guest did not recover the WSS connection on port 443');
  }
  await guest.waitForSelector('.team1 .unit');
  assert.equal(
    await guest.innerText('.station.bottom .total'),
    await host.innerText('.station.topside .total'),
  );
  await host.click('#pass');
  // Гость возвращает Фрингилью в руку. Ведущий видит на её месте чучело.
  await guest.waitForSelector('#pass:enabled');
  await guest.click('.handcard[data-redux="208"]');
  await guest.click('.team1 .lane.r1.target', { position: { x: 12, y: 12 } });
  await guest.waitForSelector('.team1 .unit[data-redux="208"]');
  await guest.waitForSelector('#pass:enabled');
  await guest.click('.handcard.chosen[data-redux="0"]');
  await guest.click('#playCard');
  assert.equal(await guest.locator('.galleryCard[aria-label^="Геральт"]').count(), 0);
  await guest.click('.galleryCard[aria-label^="Фрингилья"]');
  await guest.waitForSelector('.handcard[data-redux="208"]');
  for (const p of [host, guest]) {
    await p.waitForSelector('.team1 .r1 .unit[data-redux="0"]');
    assert.equal(await p.locator('.team1 .unit[data-redux="208"]').count(), 0);
  }
  await guest.click('#pass:enabled');
  await host.waitForSelector('#next');
  await guest.waitForSelector('#next');
  assert.match(await guest.innerText('.summary h2'), /Вы победили/);
  await guest.click('#next');
  await host.click('#next');
  await guest.waitForFunction(() => document.querySelector('#round')?.innerText === 'Раунд II');
  // Ничья во втором раунде даёт гостю вторую победу. Проверяем реванш.
  await guest.click('#pass:enabled');
  await host.click('#pass:enabled');
  for (const p of [host, guest]) {
    await p.waitForSelector('#next');
    assert.equal(await p.innerText('#next'), 'Сыграть ещё');
    await p.click('#next');
  }
  for (const p of [host, guest]) await p.waitForSelector('.carrow.ready');
  await guest.click('#done');
  await host.click('#done');
  await host.waitForSelector('#pass:enabled');
  await host.click('#settingsBtn');
  host.once('dialog', (d) => d.accept());
  await host.click('#exitMatch');
  await guest.waitForSelector('#roomError');
  await guest.click('#backDeck');
  assert.equal(await guest.locator('#activeDeck [data-toggle]').count(), 27);
  assert.equal(await host.locator('#activeDeck [data-toggle]').count(), 27);
  assert.deepEqual(errors, []);
  console.log(
    'Online OK: individual decks, leaders, swaps, weather, turns, results, rematch, exit',
  );
}

async function main() {
  const url = process.argv.find((arg) => arg.startsWith('https://'));
  const server = http.createServer((req, res) => {
    if (/^\/(?:cards\/\d+\.png|thumbs\/\d+\.webp)$/.test(req.url)) {
      res.setHeader('content-type', req.url.endsWith('.png') ? 'image/png' : 'image/webp');
      res.end(fs.readFileSync('docs' + req.url));
      return;
    }
    res.setHeader('content-type', 'text/html;charset=utf-8');
    res.end(fs.readFileSync('docs/index.html'));
  });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    if (!url) await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    await run(browser, url || 'http://127.0.0.1:' + server.address().port + '/');
  } finally {
    await browser.close();
    if (server.listening) server.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
