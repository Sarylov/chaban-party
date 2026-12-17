import test from 'node:test';
import assert from 'node:assert/strict';
import { forms, pool, starter } from '../src/game/roster.js';
import { leaders } from '../src/game/catalog.js';
import { acceptsCard, createMatch, reduceMatch, matchOver } from '../src/game/match.js';
import { setup, duel, snapshot, readSnapshot } from '../src/network/duel.js';
import { chooseMove } from '../src/game/bot.js';

function table(f = 0) {
  const decks = [pool(f), pool(1)];
  const g = createMatch(
    { decks, captains: [leaders[5 + f], leaders[6]], faction: [f, 1] },
    () => 0.5,
  );
  return g;
}
function play(game, side, key) {
  const id = game.cards.findIndex(
    (c, i) => c.key === key && Number(i >= game.deckSizes[0]) === side,
  );
  assert.notEqual(id, -1, key);
  const hands = game.hands.map((h) => h.filter((i) => i !== id));
  hands[side].push(id);
  const drawPiles = game.drawPiles.map((p) => p.filter((i) => i !== id));
  return reduceMatch({ ...game, hands, drawPiles, turn: side }, { side, type: 'play', id });
}
test('Разведчик переходит к противнику, затем возвращается в родной отбой', () => {
  let g = table();
  const id = g.cards.findIndex((c) => c.a === 11);
  assert.ok(acceptsCard(g.cards[id], 1, g.cards[id].r, 0));
  assert.ok(!acceptsCard(g.cards[id], 0, g.cards[id].r, 0));
  g = play(g, 0, g.cards[id].key);
  assert.equal(g.hands[0].length, 12);
  assert.deepEqual(g.field, [[], [id]]);
  g = reduceMatch(g, { type: 'pass', side: 1 });
  g = reduceMatch(g, { type: 'pass', side: 0 });
  g = reduceMatch(g, { type: 'next' });
  assert.deepEqual(g.grave, [[id], []]);
});
test('Призыв забирает напарника из колоды. Связка работает в обе стороны', () => {
  const g = play(table(), 0, 'unit-0-3');
  assert.deepEqual(
    g.field[0].map((i) => g.cards[i].slot),
    [3, 4],
  );
  assert.ok(!g.drawPiles[0].includes(g.field[0][1]));
  const pair = play(play(table(), 0, 'unit-0-7'), 0, 'unit-0-8');
  assert.deepEqual(Object.values(pair.scores[0].values), [9, 9]);
});
test('Все 12 форм появляются при поддержке или под эликсиром', () => {
  for (const form of forms) {
    const game = play(table(form.faction), 0, 'unit-' + form.faction + '-' + form.slot);
    const id = game.field[0][0];
    assert.equal(game.scores[0].forms[id], undefined);
    const next = play(game, 0, 'tactic-elixir');
    assert.equal(next.scores[0].forms[id].key, form.key);
    assert.equal(next.scores[0].values[id], 10);
    const helper = game.cards.find((c) => c.r === form.r && c.key.startsWith('friend'));
    assert.equal(play(game, 0, helper.key).scores[0].forms[id].key, form.key);
    assert.equal(game.effects[0].elixir, undefined);
  }
});
test('Герой переживает костёр, а медик возвращает сгоревший отряд', () => {
  let g = play(play(table(), 0, 'unit-0-2'), 0, 'unit-0-28');
  const [hero, unit] = g.field[0];
  g = play(g, 1, 'tactic-burn');
  assert.deepEqual(g.field[0], [hero]);
  assert.deepEqual(g.grave[0], [unit]);
  g = play(g, 0, 'unit-0-1');
  assert.equal(g.field[0].at(-1), unit);
  assert.equal(g.grave[0].length, 0);
});
test('Двойная непогода влияет на два ряда и уходит в отбой один раз', () => {
  let g = play(table(4), 0, 'front-2');
  assert.deepEqual([...g.climate.keys()], [1, 2]);
  g = play(g, 1, 'sky-3');
  assert.equal(g.climate.size, 0);
  assert.deepEqual(
    g.grave.map((h) => h.length),
    [1, 1],
  );
});
test('После каждого хода снимок гостя совпадает с игрой ведущего', () => {
  let seed = 3412;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let n = 0; n < 100; n++) {
    const players = [n % 10, (n + 3) % 10].map((leader) => {
      const faction = leaders[leader].faction;
      return setup({ leader, faction, cards: starter(faction, leader) });
    });
    let { game } = duel(players, rand);
    for (let i = 0; !matchOver(game); i++) {
      assert.ok(i < 70);
      game = reduceMatch(game, game.ended ? { type: 'next' } : chooseMove(game, rand));
      const data = snapshot({ game, phase: game.ended ? 'round' : 'play', ready: [false, false] });
      const guest = readSnapshot(JSON.parse(JSON.stringify(data)), players).game;
      assert.deepEqual(guest.scores, game.scores);
      const all = [
        ...game.field.flat(),
        ...game.hands.flat(),
        ...game.grave.flat(),
        ...game.drawPiles.flat(),
        ...[...new Set(game.climate.values())].map((c) => c.id),
      ];
      assert.equal(all.length, game.cards.length);
      assert.equal(new Set(all).size, all.length);
    }
  }
});
