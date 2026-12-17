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
      await page.routeWebSocket(/broker\./, (ws) => ws.close());
  }
  await host.goto(url);
  await host.click('#online');
  const link = await host.inputValue('#roomLink');
  assert.match(new URL(link).hash, /^#room=[A-Za-z0-9_-]{87}$/);
  await guest.goto(link);
  await guest.click('#clan');
  await guest.click('[data-faction="1"]');
  await guest.waitForSelector('#activeDeck .exclusive');
  await guest.click('#boss');
  await guest.click('[data-captain="4"]');
  await guest.click('#bank [data-toggle]');
  await guest.click('#activeDeck [data-edit="4"]');
  await guest.fill('#nickname', 'Гость турнира');
  await guest.click('#save');
  await guest.click('#go');
  await guest.click('#joinRoom');
  await host.waitForSelector('#startRoom');
  assert.match(await host.innerText('.roomSeats'), /Ночной дозор.*Сказитель.*27/);
  await host.click('#startRoom');
  for (const page of [host, guest]) await page.waitForSelector('.carrow.ready');
  assert.equal(await host.locator('.handcard').count(), 10);
  assert.equal(await guest.locator('.handcard').count(), 11);
  assert.equal(await host.locator('.handcard[aria-label^="Гость турнира"]').count(), 0);
  await guest.click('#choose');
  await guest.waitForFunction(() => document.querySelector('.titlebar')?.innerText.includes('1'));
  await guest.click('#done');
  await host.click('#done');
  await host.waitForSelector('#pass:enabled');
  await guest.waitForSelector('#modal:not([open])', { state: 'attached' });
  await host.click('.team0 .lane.target', { position: { x: 12, y: 12 } });
  await guest.waitForSelector('#pass:enabled');
  assert.equal(await guest.locator('.lane.frost').count(), 2);
  await guest.click('.handcard[aria-label^="Гость турнира"]');
  await guest.click('.team1 .lane.target', { position: { x: 12, y: 12 } });
  await host.waitForSelector('.team1 .unit[aria-label^="Гость турнира"]');
  await guest.waitForSelector('.team1 .unit');
  assert.equal(
    await guest.innerText('.station.bottom .total'),
    await host.innerText('.station.topside .total'),
  );
  await host.click('#pass');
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
  assert.equal(await host.locator('#activeDeck [data-toggle]').count(), 26);
  assert.deepEqual(errors, []);
  console.log(
    'Online OK: individual decks, names, leaders, swaps, weather, turns, results, rematch, exit',
  );
}

async function main() {
  const url = process.argv.find((arg) => arg.startsWith('https://'));
  const server = http.createServer((req, res) => {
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
