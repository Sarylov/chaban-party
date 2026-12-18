import test from 'node:test';
import assert from 'node:assert/strict';
import { leaders } from '../src/game/catalog.js';
import { starter } from '../src/game/roster.js';
import { chooseMove } from '../src/game/bot.js';
import { matchOver, reduceMatch } from '../src/game/match.js';
import { setup, duel, snapshot, readSnapshot } from '../src/network/duel.js';

test('После каждого хода снимок гостя совпадает с игрой ведущего', () => {
  let seed = 3412;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let n = 0; n < 100; n++) {
    const players = [
      n % leaders.length,
      (n + 3 + Math.floor(n / leaders.length)) % leaders.length,
    ].map((leader) => {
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
        ...game.fronts.map((c) => c.id),
      ];
      assert.equal(all.length, game.cards.length);
      assert.equal(new Set(all).size, all.length);
    }
  }
});
