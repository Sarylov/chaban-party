import test from 'node:test';
import assert from 'node:assert/strict';
import { originals, forecasts, leaders } from '../src/game/catalog.js';
import { validate, completeCollection } from '../src/game/collection.js';
import {
  createMatch,
  reduceMatch,
  remainingSwaps,
  leaderAvailable,
  matchOver,
  acceptsCard,
} from '../src/game/match.js';
import { chooseMove } from '../src/game/bot.js';
import { evaluate } from '../src/game/scoring.js';

const cards = [...forecasts, ...originals.slice(0, 12)];
function deal(leader = 0, deck = cards) {
  return createMatch({ cards: deck, captains: [leaders[leader], leaders[3]] }, () => 0.5);
}
const play = (game, id) => reduceMatch(game, { type: 'play', side: game.turn, id });
const pass = (game) => reduceMatch(game, { type: 'pass', side: game.turn });

test('У каждого игрока своя рука. Неверный ход не меняет партию', () => {
  const game = deal();
  assert.notEqual(game.hands[0], game.hands[1]);
  assert.equal(reduceMatch(game, { type: 'play', side: 1, id: 5 }), game);
  assert.equal(play(game, 20), game);
  const copy = structuredClone(game);
  const next = play(game, 5);
  assert.deepEqual(game, copy);
  assert.equal(next.turn, 1);
  assert.equal(next.hands[0].length, 9);
  assert.equal(next.hands[1].length, 10);
  assert.equal(next.scores[0].sum, 4);
});
test('Сказитель даёт 11 карт, остаток колоды ограничивает замены', () => {
  const game = deal(4, cards.slice(0, 12));
  assert.equal(game.hands[0].length, 11);
  assert.equal(remainingSwaps(game), 1);
  const next = reduceMatch(game, { type: 'swap', side: 0, id: 3 });
  assert.equal(next.hands[0][3], 11);
  assert.equal(remainingSwaps(next), 0);
  assert.equal(reduceMatch(next, { type: 'swap', side: 0, id: 4 }), next);
  assert.equal(remainingSwaps(deal()), 2);
});
test('Мороз действует на обе стороны, ясное небо очищает ряды и отправляет карты в отбой', () => {
  const game = play(play(play(deal(), 5), 5), 0);
  assert.deepEqual(
    game.scores.map((s) => s.sum),
    [1, 1],
  );
  const clear = play(game, 3);
  assert.deepEqual(
    clear.scores.map((s) => s.sum),
    [4, 4],
  );
  assert.deepEqual(clear.grave, [[0], [3]]);
  assert.equal(game.climate.size, 1);
  assert.equal(clear.climate.size, 0);
});
test('Усиление лидера работает один раунд, повторная активация невозможна', () => {
  let game = reduceMatch(deal(), { type: 'leader', side: 0 });
  game = play(pass(game), 5);
  assert.equal(game.scores[0].sum, 8);
  assert.equal(reduceMatch(game, { type: 'leader', side: 0 }), game);
  game = reduceMatch(pass(game), { type: 'next' });
  assert.equal(game.round, 2);
  assert.deepEqual(game.grave[0], [5]);
  assert.equal(leaderAvailable(game, 0), false);
  assert.deepEqual(game.boost, [-1, -1]);
  assert.equal(game.scores[0].sum, 0);
});
test('Провидица может снимать только активную погоду', () => {
  const game = deal(1);
  assert.equal(leaderAvailable(game, 0), false);
  const wet = play(play(game, 1), 2);
  const clear = reduceMatch(wet, { side: 0, type: 'leader' });
  assert.equal(clear.climate.size, 0);
  assert.deepEqual(clear.grave, [[1], [2]]);
});
test('Погода, поддержка, иммунитет и усиление применяются по порядку', () => {
  const game = deal();
  // Саня усиливает Дядю Льва. Голосовое Бори действует только на Саню.
  const field = [[9, 14], [6]];
  assert.deepEqual(evaluate(game, field)[0].values, { 9: 3, 14: 10 });
  assert.deepEqual(evaluate({ ...game, boost: [1, -1] }, field, new Set([1]))[0].values, {
    9: 0,
    14: 6,
  });
  assert.equal(evaluate(game, [[4, 5, 6], []])[0].bonus, 4);
  assert.equal(evaluate({ ...game, round: 2 }, [[8], []])[0].sum, 8);
});
test('Две ничьи завершают партию, дополнительный раунд недоступен', () => {
  const first = pass(pass(deal()));
  const second = pass(pass(reduceMatch(first, { type: 'next' })));
  assert.deepEqual(second.wins, [2, 2]);
  assert.equal(matchOver(second), true);
  assert.equal(reduceMatch(second, { type: 'next' }), second);
});
test('Бот выбирает легальный ход без изменения исходной партии', () => {
  const game = play(deal(), 4);
  const before = structuredClone(game);
  const action = chooseMove(game, () => 0.5);
  assert.deepEqual(before, game);
  assert.notEqual(reduceMatch(game, action), game);
});
test('Правила размещения одинаковы для мыши и сенсорного ввода', () => {
  assert.ok(acceptsCard(cards[5], 0, 0, 0));
  assert.ok(!acceptsCard(cards[5], 1, 0, 0));
  assert.ok(acceptsCard(cards[0], 1, 0, 0));
  assert.ok(!acceptsCard(cards[0], 1, 2, 0));
});
test('Старый формат колоды поддерживается, дубли погоды отклоняются', () => {
  const restored = completeCollection(validate(originals), true);
  assert.equal(restored.length, originals.length + 4);
  assert.equal(restored[0].reserve, false);
  assert.throws(() => validate([...cards, cards[0]]));
});
