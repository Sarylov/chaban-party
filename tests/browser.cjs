const { chromium } = require('playwright-core');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
async function editions(p) {
  const assert = require('node:assert/strict');
  const ids = () =>
    p.locator('#activeDeck .fullcard').evaluateAll((cards) => cards.map((c) => c.dataset.redux));
  assert.equal(await p.title(), 'Гвинт');
  await p
    .locator('#activeDeck img')
    .first()
    .evaluate((img) => img.decode());
  const original = await ids();
  await p.click('#bank [data-toggle]');
  const updated = await ids();
  assert.equal(updated.length, original.length + 1);
  await p.reload();
  assert.deepEqual(await ids(), updated);
  await p.click('.editionLink');
  await p.waitForSelector('#boss .leaderArt');
  assert.equal(await p.title(), 'Чабан Пати');
  assert.equal(await p.locator('.musicButton').count(), 0);
  const art = await p
    .locator('#boss .leaderArt')
    .evaluate((el) => getComputedStyle(el).backgroundImage);
  assert.match(art, /data:image\/webp/);
  await p.click('.editionLink');
  await p.waitForSelector('#activeDeck img');
  assert.deepEqual(await ids(), updated);
  console.log('edition links, artwork and saved deck OK');
}
async function soundtrack(p) {
  const assert = require('node:assert/strict');
  const button = p.getByRole('button', { name: 'Музыка', exact: true });
  // Observe real media events without playing through the computer's speakers.
  await p.addInitScript(() => {
    const AudioElement = window.Audio;
    window.Audio = class extends AudioElement {
      constructor() {
        super();
        this.muted = true;
        window.track = this;
      }
    };
  });
  await p.reload();
  await p.waitForFunction(() => window.track);
  assert.equal(await p.evaluate(() => window.track.src), '');
  await button.click();
  await p.waitForFunction(() => window.track.currentTime > 0 && window.track.loop);
  assert.match(await p.evaluate(() => window.track.currentSrc), /\/music\/the-nightingale\.mp3$/);
  await p.evaluate(() => {
    window.track.currentTime = window.track.duration - 0.25;
  });
  await p.waitForFunction(() => !window.track.paused && window.track.currentTime < 1);
  await p.evaluate(() => (window.startTrack = window.track));
  await p.click('#go');
  await p.waitForSelector('.carrow.ready');
  await p.keyboard.press('Escape');
  await p.waitForSelector('#pass');
  assert(await p.evaluate(() => window.startTrack === window.track && !window.track.paused));
  assert.equal(await button.count(), 0);
  await p.click('#settingsBtn');
  assert.equal(await button.getAttribute('aria-pressed'), 'true');
  await button.click();
  await p.waitForFunction(() => window.track.paused);
  await p.waitForSelector('#settingsMenu .musicSetting[aria-pressed="false"]');
  await button.click();
  await p.waitForFunction(() => !window.track.paused);
  await p.keyboard.press('Escape');
  await p.click('#settingsBtn');
  assert.equal(await button.getAttribute('aria-pressed'), 'true');
  console.log('background music lazy load, loop, continuity, pause and resume OK');
}
async function decoy(p) {
  const assert = require('node:assert/strict');
  await p.addInitScript(() => {
    Math.random = () => 0.5;
  });
  await p.reload();
  await p.click('#go');
  await p.waitForSelector('.carrow.ready');
  await p.click('#done');
  await p.click('.handcard[data-redux="12"]');
  await p.click('.team0 .lane.target', { position: { x: 12, y: 12 } });
  assert.equal(await p.innerText('.turnBanner[data-turn="opponent"]'), 'Ход трактирщика');
  assert.equal(await p.locator('.handcard.chosen').count(), 0);
  await p.waitForSelector('#pass:enabled');
  assert.equal(await p.innerText('.turnBanner[data-turn="player"]'), 'Ваш ход');
  await p.waitForSelector('.handcard.chosen[data-redux="0"]');
  await p.click('.team0 .unit[data-redux="12"]');
  await p.waitForSelector('.galleryCard[aria-label^="Лютик"]');
  await p.click('#close');
  assert.equal(await p.locator('.handcard[data-redux="0"]').count(), 1);
  await p.click('.handcard[data-redux="0"]');
  await p.click('#playCard');
  await p.click('.galleryCard[aria-label^="Аваллак"]');
  await p.waitForSelector('.handcard:first-child[aria-label^="Аваллак"]');
  await p.waitForSelector('.handcard:nth-child(2)[data-redux="3"]');
  await p.waitForSelector('.handcard:last-child[data-redux="25"]');
  assert.equal(await p.locator('.team0 .r0 .unit[data-redux="0"]').count(), 1);
  assert.equal(await p.locator('.team0 .unit[data-redux="12"]').count(), 1);
  assert.equal(await p.locator('.handcard[data-redux="0"]').count(), 0);
  console.log('decoy target selection, cancellation and spy return OK');
}
async function lobbyLayout(p) {
  await p.waitForSelector('#lobby .forecast .seal i');
  if (await p.locator('#lobby .forecast .seal b').count())
    throw Error('Special cards should have no power badge');
  if (!(await p.locator('#lobby .fullcard:not(.forecast) .seal b').count()))
    throw Error('Missing unit power badges');
  for (const [width, height] of [
    [1399, 901],
    [901, 690],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => document.fonts.ready);
    await p.hover('#go');
    const [bot, friend, stats] = await p.evaluate(() =>
      ['#go', '#online', '.statbox'].map((selector) =>
        document.querySelector(selector).getBoundingClientRect().toJSON(),
      ),
    );
    if (Math.abs(bot.width - friend.width) > 0.5 || Math.abs(bot.height - friend.height) > 0.5)
      throw Error(`Game mode buttons differ in size at ${width}px`);
    if (
      width > 900 &&
      [bot, friend].some(
        (el) => Math.abs(el.x - stats.x) > 0.5 || Math.abs(el.right - stats.right) > 0.5,
      )
    )
      throw Error(`Game mode buttons misaligned at ${width}px`);
  }
  if (await p.locator('use[href="#cup"]').count()) throw Error('Obsolete ability icon');
  for (const [id, icon] of [
    [12, 'horn'],
    [145, 'growth'],
    [105, 'spy'],
    [13, 'bond'],
  ]) {
    await p
      .locator('[data-redux="' + id + '"] .seal use[href="#' + icon + '"]')
      .first()
      .waitFor({ state: 'attached' });
  }
  console.log('lobby buttons and skill icons OK');
}
async function heroes(p) {
  const assert = require('node:assert/strict');
  await p.click('#clan');
  await p.click('[data-faction="1"]');
  await p.waitForSelector('#lobby[data-f="1"]');
  const sun = p.locator('#activeDeck [aria-label^="Геральт"] .hero .seal b');
  assert.equal(await sun.innerText(), '12');
  assert.match(await sun.evaluate((el) => getComputedStyle(el).backgroundImage), /image\/svg/);
  await p.click('#activeDeck [data-weather="0"]');
  await p.evaluate(() => (Math.random = () => 0.99999));
  await p.click('#go');
  await p.waitForSelector('.carrow.ready');
  await p.keyboard.press('Escape');
  await p.waitForSelector('.handcard.hero');
  for (const width of [390, 1399]) {
    await p.setViewportSize({ width, height: 844 });
    const dimensions = await p.evaluate(() =>
      ['.handcard.hero', '.handcard:not(.hero):not(.weatherCard)'].map((selector) => {
        const card = document.querySelector(selector);
        const b = card.querySelector('.power');
        return [b.offsetLeft, b.offsetTop, b.offsetWidth, b.offsetHeight];
      }),
    );
    assert.deepEqual(dimensions[0], dimensions[1]);
  }
  console.log('hero layout OK');
}
async function factions(p) {
  const assert = require('node:assert/strict');
  const choose = async (id) => {
    await p.click('#clan');
    await p.waitForSelector('#factions button');
    const art = await p.locator('.clanPortrait').first().boundingBox();
    assert.ok(art.height >= 100);
    await p.click('[data-faction="' + id + '"]');
    await p.waitForSelector('#lobby[data-f="' + id + '"]');
  };
  await p.setViewportSize({ width: 390, height: 844 });
  await p.click('#bank .exclusive');
  await p.waitForSelector('.single .portrait');
  await p.click('#close');
  await p.click('#activeDeck [data-weather="0"]');
  await choose(1);
  assert.equal(await p.locator('#activeDeck .exclusive').count(), 19);
  assert.match(await p.innerText('#boss'), /Морвран Воорхис/);
  await p.click('#activeDeck .tile [data-toggle]');
  await p.click('#boss');
  assert.equal(await p.locator('[data-captain]').count(), 5);
  await p.click('[data-captain="4"]');
  await p.click('#activeDeck .tile [data-toggle]');
  await choose(3);
  assert.match(await p.innerText('#boss'), /Шепчущий холм/);
  await choose(4);
  assert.match(await p.innerText('#boss'), /Бран Тиршах/);
  await choose(2);
  assert.match(await p.innerText('#boss'), /Брувер Гоог/);
  await p.reload();
  assert.equal(await p.locator('#activeDeck .exclusive').count(), 17);
  await choose(1);
  assert.match(await p.innerText('#boss'), /Ян Кальвейт/);
  assert.equal(await p.locator('#activeDeck .exclusive').count(), 18);
  assert.equal(await p.locator('#activeDeck [data-weather="0"]').count(), 1);
  await choose(0);
  assert.equal(await p.locator('#activeDeck [data-weather="0"]').count(), 0);
  console.log('independent decks and leaders OK');
}
async function sharedDeck(p) {
  const assert = require('node:assert/strict');
  const other = await p.context().newPage();
  await other.goto(p.url());
  const cards = (tab) =>
    tab.locator('#activeDeck .fullcard').evaluateAll((list) => list.map((c) => c.dataset.redux));
  await p.click('#bank [data-toggle]');
  const custom = await cards(p);
  await other.waitForFunction(() => document.querySelectorAll('#activeDeck .tile').length === 27);
  assert.deepEqual(await cards(other), custom);
  await other.click('#boss');
  await other.click('[data-captain="11"]');
  assert.deepEqual(await cards(other), custom);
  await other.click('#bank [data-toggle]');
  const copy = await cards(other);
  assert.equal(copy.length, 28);
  assert.deepEqual(await cards(p), custom);
  await p.click('#clan');
  await p.click('[data-faction="4"]');
  await p.click('#clan');
  await p.click('[data-faction="0"]');
  assert.deepEqual(await cards(p), copy);
  await p.click('#boss');
  await p.click('[data-captain="5"]');
  assert.deepEqual(await cards(p), custom);
  await other.close();
  console.log('Deck sync across tabs and independent copies for new leaders OK');
}
async function touchDeck(p) {
  const assert = require('node:assert/strict');
  await p.setViewportSize({ width: 390, height: 844 });
  const touch = await p.context().newCDPSession(p);
  const event = (type, point) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [point] : [] });
  const list = p.locator('#bank');
  const deck = p.locator('#activeDeck [data-toggle]');
  await p.waitForSelector('#bank [data-toggle]');
  const before = await deck.count();
  const tile = await list.locator('[data-toggle]').first().boundingBox();
  const start = { x: tile.x + tile.width / 2, y: tile.y + tile.height / 2 };
  await event('touchStart', start);
  for (let i = 1; i <= 10; i++) {
    await event('touchMove', { x: start.x + i * 20, y: start.y - i * 7 });
    assert.equal(await p.locator('.floating-card,.drag-origin').count(), 0);
  }
  await event('touchEnd');
  assert.equal(await deck.count(), before);
  await list.evaluate((el) => (el.scrollTop = 0));
  await event('touchStart', start);
  for (let i = 1; i <= 10; i++) await event('touchMove', { x: start.x + i, y: start.y - i * 15 });
  await event('touchEnd');
  await p.waitForFunction(() => document.querySelector('#bank').scrollTop > 10);
  assert.equal(await deck.count(), before);
  // Прокрутка не должна изменить ни текущую, ни сохранённую колоду.
  await p.reload();
  assert.equal(await deck.count(), before);
  const unit = p.locator('#activeDeck [data-toggle]:has(.seal b)').first();
  const pos = await unit.boundingBox();
  await event('touchStart', { x: pos.x + pos.width / 2, y: pos.y + pos.height / 2 });
  await event('touchEnd');
  await p.waitForSelector('#deckIssue');
  assert.equal(await deck.count(), before - 1);
  assert.equal(await p.isDisabled('#online'), true);
  await list.locator('[data-toggle]:has(.seal b)').first().click();
  assert.equal(await p.isEnabled('#online'), true);
  assert.equal(await p.locator('#deckIssue').count(), 0);
  console.log('Touch scroll, tap and deck validation OK');
}

async function gestures(p) {
  const assert = (ok, t) => {
    if (!ok) throw Error(t);
  };
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  const touch = await p.context().newCDPSession(p);
  const point = (type, pt) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints: pt ? [pt] : [] });
  const pos = () =>
    p.evaluate(() =>
      [...document.querySelectorAll('.spot')].findIndex((x) => x.classList.contains('s0')),
    );
  const swipe = async (dx, mouse = false, delay = 0) => {
    const x = await p.evaluate(() => innerWidth / 2),
      r = await p.locator('.carrow').boundingBox(),
      y = r.y + r.height * 0.5;
    if (mouse) {
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(x + dx, y, { steps: 10 });
      await p.mouse.up();
    } else {
      await point('touchStart', { x, y });
      for (let i = 1; i <= 9; i++) {
        await point('touchMove', { x: x + (dx * i) / 9, y });
        if (delay) await p.waitForTimeout(delay);
      }
      await point('touchEnd');
    }
  };

  await p.click('#go');
  await p.waitForSelector('.carrow.ready');
  await p.waitForTimeout(300);
  const original = await p.locator('.spot.s0').elementHandle();
  for (const [dx, mouse, expected] of [
    [-180, false, 1],
    [-170, true, 2],
    [180, false, 1],
    [-15, false, 1],
  ]) {
    await swipe(dx, mouse);
    await p.waitForTimeout(550);
    assert((await pos()) === expected, 'wrong slide after ' + dx);
    const rect = await p.locator('.s0').boundingBox();
    assert(Math.abs(rect.x + rect.width / 2 - 307.5) < 1, 'off centre');
  }
  assert(await original.evaluate((el) => el.isConnected), 'card was remounted');
  await p.keyboard.press('Escape');
  await p.click('.handcard.chosen');
  await p.waitForTimeout(300);
  await swipe(-135);
  await p.waitForTimeout(80);
  await swipe(-146);
  await p.waitForTimeout(550);
  assert((await pos()) === 3 && !errors.length, 'rapid swipes');
  console.log('swipes OK');
}
async function checkRowAlignment(p) {
  const initialSize = p.viewportSize();
  for (const [width, height] of [
    [390, 844],
    [615, 1261],
    [1366, 768],
    [2560, 1330],
  ]) {
    await p.setViewportSize({ width, height });
    const offsets = await p.locator('.team0 .lane:has(.unit)').evaluateAll((lanes) =>
      lanes.map((lane) => {
        const cards = lane.querySelectorAll('.unit');
        const first = cards[0].getBoundingClientRect();
        const last = cards[cards.length - 1].getBoundingClientRect();
        const row = lane.getBoundingClientRect();
        return (first.left + last.right - row.left - row.right) / 2;
      }),
    );
    if (offsets.length < 2 || offsets.some((x) => Math.abs(x) > 0.5)) {
      throw Error(`Card centres at ${width}px are off by ${offsets.join(', ')}px`);
    }
  }
  await p.setViewportSize(initialSize);
  console.log('row alignment with and without weather OK');
}
async function game(p) {
  const assert = (ok, t) => {
    if (!ok) throw Error(t);
  };
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  const click = (q) => p.locator(q).first().click(),
    key = (k) => p.keyboard.press(k),
    count = (q) => p.locator(q).count();
  const wait = (q) => p.waitForSelector(q, { timeout: 5500 });
  const pause = (ms) => p.waitForTimeout(ms);
  async function exit() {
    await click('#settingsBtn');
    await wait('#exitMatch');
    p.once('dialog', (d) => d.accept());
    await click('#exitMatch');
    await wait('#go');
    assert(!(await count('.handcard')), 'unmount');
  }
  await p.setViewportSize({ width: 615, height: 1261 });
  assert(!(await count('[data-edit], input[type=file]')), 'catalog is read-only');
  await p.evaluate(() => {
    const looks = [{ key: 'friend-0', name: 'Подмена', q: 'Текст', i: 1, photo: '' }];
    localStorage.setItem('party-looks-v3', JSON.stringify(looks));
  });
  await click('#activeDeck [data-weather="0"]');
  await pause(320);
  await p.reload();
  assert((await count('#bank [data-weather="0"]')) === 3, 'deck persisted');
  assert(await count('#activeDeck [aria-label^="Геральт "]'), 'legacy edits ignored');
  assert(!(await count('[data-edit], input[type=file]')), 'editor absent after reload');
  await click('#bank [data-weather="0"]');
  await click('#clan');
  await click('[data-faction="1"]');
  await click('#boss');
  await click('[data-captain="4"]');
  await pause(200);
  await p.reload();
  assert((await p.innerText('#boss')).includes('Ян Кальвейт'), 'leader persisted');
  await click('#go');
  await wait('.carrow.ready');
  await pause(290);
  await p.mouse.move(260, 450);
  await p.mouse.wheel(0, 120);
  await pause(440);
  assert((await count('.cardSlot:nth-child(2) .s0')) === 1, 'wheel');
  await key('ArrowRight');
  await pause(350);
  assert((await count('.cardSlot:nth-child(3) .s0')) === 1, 'arrow');
  const before = await p.getAttribute('.s0', 'data-card');
  await key('Space');
  await pause(260);
  assert(before !== (await p.getAttribute('.s0', 'data-card')), 'swap');
  await key('Enter');
  await wait('#pass');
  assert((await count('.handcard')) === 10, '10 cards');
  await click('#settingsBtn');

  assert((await count('#settingsMenu button')) === 4, 'menu');
  assert((await p.getAttribute('#sound', 'aria-pressed')) === 'false', 'silent');
  await click('#sound');
  assert((await p.getAttribute('#sound', 'aria-pressed')) === 'true', 'toggle');
  await click('#sound');
  await click('#rules');
  await click('#close');
  await exit();
  console.log('deck/catalog/leader/swap/settings OK');
  await click('#clan');
  await click('[data-faction="0"]');
  await click('#boss');
  await click('[data-captain="2"]');
  await pause(250);
  await p.evaluate(() => (Math.random = () => 0.5));
  await click('#go');
  await key('Escape');
  await pause(250);
  await click('.handcard.chosen');
  await click('#closeViewer');
  await pause(300);
  await key('ArrowRight');
  await wait('.handcard.chosen[data-redux="3"]');
  await click('.handcard.chosen');
  await click('#playCard');
  await pause(150);
  assert((await count('.lane.frost')) === 2, 'weather');
  await wait('#pass:enabled');
  async function drag(q, dest) {
    const a = await p.locator(q).first().boundingBox(),
      b = await p.locator(dest).first().boundingBox();
    await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await p.mouse.down();
    await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 10 });
    await p.mouse.up();
  }
  await drag('.handcard[aria-label^="Трисс"]', '.team0 .lane.r1');
  await pause(280);
  assert((await count('.team0 .lane.r1 .unit')) >= 1, 'drag to field');
  await wait('#pass:enabled');
  await drag('.handcard[aria-label^="Геральт"]', '.team0 .lane.r0');
  await wait('.team0 .lane.frost .unit');
  await p.mouse.move(0, 0);
  await wait('#pass:enabled');
  await checkRowAlignment(p);
  await click('.station.bottom .leader');
  await click('#activateLeader');
  await wait('.team0 .leader.spent, .station.bottom .leader.spent');
  await wait('#pass:enabled');
  await click('#historyBtn');
  await click('#close');
  await click('.station.bottom .handCount');
  await click('#close');
  await p.mouse.move(1, 1);
  console.log('weather,drag,active leader OK');
  await click('#pass');
  await wait('#next');
  await click('#next');
  await wait('#pass:enabled');
  assert((await p.innerText('#round')).includes('II'), 'round II');
  await exit();
  console.log('round and exit OK', errors);
  assert(!errors.length, 'errors');
}
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    for (const scenario of [
      editions,
      soundtrack,
      decoy,
      lobbyLayout,
      heroes,
      factions,
      sharedDeck,
      touchDeck,
      gestures,
      game,
    ]) {
      const context = await browser.newContext({ viewport: { width: 615, height: 1261 } });
      const p = await context.newPage();
      p.setDefaultTimeout(5000);
      const errors = [];
      p.on('pageerror', (err) => errors.push(err));
      await p.goto(pathToFileURL(resolve('docs/index.html')).href);
      await scenario(p);
      if (errors.length) throw errors[0];
      await context.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
