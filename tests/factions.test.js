import test from 'node:test';
import assert from 'node:assert/strict';
import { originals, leaders } from '../src/game/catalog.js';
import { specials } from '../src/game/factions.js';
import { evaluate } from '../src/game/scoring.js';
import { setup, duel, snapshot, readSnapshot } from '../src/network/duel.js';

function player(faction) {
  return setup({
    cards: [...specials[faction], ...originals.slice(0, 9)],
    faction,
    leader: leaders.findIndex((c) => c.faction === faction),
  });
}

test('Особые карты и лидеры закреплены за фракцией, дубли запрещены', () => {
  const blue = player(0),
    red = player(2);
  assert.throws(() => setup({ ...blue, leader: red.leader }));
  assert.throws(() => setup({ ...red, cards: blue.cards }));
  assert.throws(() => setup({ ...blue, cards: [...blue.cards, blue.cards[1]] }));
  const forged = structuredClone(blue);
  forged.cards[0].n = 99;
  assert.deepEqual(setup(forged), blue);
  assert.ok(blue.cards.every((c) => !c.decks));
});

test('Княгиня и Звездочёт усиливают свои ряды. На обоих экранах совпадают очки', () => {
  const players = [player(0), player(1)];
  const room = duel(players, () => 0.5);
  const g = room.game;
  assert.deepEqual(
    g.hands.map((h) => h.length),
    [10, 10],
  );
  g.field = [
    [0, 1, 2],
    [12, 13],
  ];
  g.hands = g.hands.map((h, s) => h.filter((id) => !g.field[s].includes(id)));
  const scores = evaluate(g);
  assert.deepEqual(
    scores.map((s) => s.bonus),
    [10, 7],
  );
  assert.equal(scores[0].values[2], 9);
  assert.equal(scores[1].values[13], 7);
  assert.deepEqual(readSnapshot(snapshot(room), players).game.scores, scores);
});

test('Хозяйка и Пекарка дают бонус за пару, третья карта отменяет его', () => {
  const g = duel([player(2), player(1)]).game;
  const [two] = evaluate(g, [[0, 1], []]);
  assert.equal(two.values[1], 10);
  assert.equal(two.bonus, 5);
  const [three] = evaluate(g, [[0, 1, 4], []]);
  assert.equal(three.values[1], 5);
  assert.equal(three.bonus, 2);
});
