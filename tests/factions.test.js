import test from 'node:test';
import assert from 'node:assert/strict';
import { leaders } from '../src/game/catalog.js';
import { starter, specials, pool, forms, collection } from '../src/game/roster.js';
import { setup } from '../src/network/duel.js';

function player(faction) {
  return setup({
    cards: starter(faction),
    faction,
    leader: 5 + faction,
  });
}

test('Особые карты и лидеры закреплены за фракцией, дубли запрещены', () => {
  const blue = player(0),
    red = player(2);
  assert.throws(() => setup({ ...blue, leader: red.leader }));
  assert.throws(() => setup({ ...red, cards: blue.cards }));
  assert.throws(() => setup({ ...blue, cards: [...blue.cards, blue.cards[1]] }));
  const forged = structuredClone(blue);
  forged.cards[8].n = 99;
  assert.deepEqual(setup(forged), blue);
  assert.ok(blue.cards.every((c) => !c.decks));
});

test('Пять фракций, 308 доступных карт и 21 форма с отдельными ключами', () => {
  assert.equal(collection.filter((c) => Number.isInteger(c.r)).length, 267);
  assert.equal(collection.length, 283);
  assert.equal(forms.length, 21);
  assert.equal(new Set([...collection, ...forms].map((c) => c.key)).size, 304);
  assert.equal(leaders.length, 25);
  for (let f = 0; f < 5; f++) {
    assert.equal(leaders.filter((c) => c.faction === f).length, 5);
    for (const c of specials[f]) {
      assert.ok(c.title && c.q && c.i >= 0 && c.i < 36);
      assert.equal(pool(f).filter((x) => x.id === c.id).length, c.copies ?? 1);
    }
  }
  for (const [leader, { faction }] of leaders.entries()) {
    const deck = starter(faction, leader);
    assert.equal(setup({ cards: deck, leader, faction }).cards.length, 26);
    assert.equal(new Set(deck.map((c) => c.key)).size, deck.length);
  }
});

test('У каждого описания и параметров один номер Redux', () => {
  const all = [...collection, ...forms, ...leaders];
  assert.equal(new Set(all.map((c) => c.id)).size, 329);
  for (const c of all) assert.ok(c.name && c.q && (!c.effect || c.description), c.id);
  assert.equal(all.filter((c) => c.hero).length, 22);
  assert.equal(collection.find((c) => c.id === 213).r, 0);
  assert.equal(collection.find((c) => c.id === 201).q, 'Призывает: Бригаду «Наузикаа»');
  assert.deepEqual(collection.find((c) => c.id === 37).refs, [35, 36]);
  assert.equal(collection.find((c) => c.id === 504).name, 'Драйг Бон-Дху');
});
