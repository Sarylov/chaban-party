import test from 'node:test';
import assert from 'node:assert/strict';
import { leaders } from '../src/game/catalog.js';
import { starter, specials, pool, forms, collection } from '../src/game/roster.js';
import { evaluate } from '../src/game/scoring.js';
import { setup, duel, snapshot, readSnapshot } from '../src/network/duel.js';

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

test('Пять фракций, 174 доступные карты и 12 форм с отдельными ключами', () => {
  assert.equal(collection.filter((c) => Number.isInteger(c.r)).length, 153);
  assert.equal(collection.length, 164);
  assert.equal(forms.length, 12);
  assert.equal(new Set([...collection, ...forms].map((c) => c.key)).size, 176);
  assert.equal(leaders.length, 10);
  for (let f = 0; f < 5; f++) {
    assert.equal(leaders.filter((c) => c.faction === f).length, 2);
    for (const c of specials[f]) {
      assert.ok(c.title && c.description && c.i >= 0 && c.i < 36);
      if (c.partner) assert.ok(pool(f).some((x) => x.key === c.partner));
    }
  }
  for (const [leader, { faction }] of leaders.entries()) {
    const deck = starter(faction, leader);
    assert.equal(setup({ cards: deck, leader, faction }).cards.length, 26);
    assert.equal(
      new Set(deck.filter((c) => c.a !== undefined).map((c) => c.i)).size,
      deck.filter((c) => c.a !== undefined).length,
    );
  }
});

test('Княгиня и Звездочёт усиливают свои ряды. На обоих экранах совпадают очки', () => {
  const players = [player(0), player(1)],
    room = duel(players, () => 0.5),
    g = room.game;
  g.field = [
    [3, 4, 5],
    [31, 32],
  ];
  g.hands = g.hands.map((h, s) => h.filter((id) => !g.field[s].includes(id)));
  const scores = evaluate(g);
  assert.deepEqual(
    scores.map((s) => s.bonus),
    [12, 7],
  );
  assert.deepEqual(readSnapshot(snapshot(room), players).game.scores, scores);
});
test('Хозяйка поощряет пары, третий отряд отменяет её бонус', () => {
  const g = duel([player(2), player(1)]).game;
  assert.equal(evaluate(g, [[4, 7], []])[0].leaderBonus, 5);
  assert.equal(evaluate(g, [[4, 7, 10], []])[0].leaderBonus, 0);
});
