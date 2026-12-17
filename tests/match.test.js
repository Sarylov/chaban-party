import test from 'node:test';
import assert from 'node:assert/strict';
import { leaders, byNumber, isSpecial } from '../src/game/catalog.js';
import { starter, forms } from '../src/game/roster.js';
import {
  createMatch,
  reduceMatch,
  remainingSwaps,
  acceptsCard,
  leaderAvailable,
  matchOver,
} from '../src/game/match.js';
import { evaluate, fieldCard } from '../src/game/scoring.js';
import { chooseMove } from '../src/game/bot.js';
import { place, resetTable } from '../src/game/effects.js';

function table(left = [], right = [], faction = [0, 0]) {
  const game = createMatch(
    {
      decks: faction.map((f) => starter(f)),
      captains: faction.map((f) => leaders[f + 5]),
      faction,
      online: false,
    },
    () => 0.5,
  );
  for (const [side, list] of [left, right].entries())
    list.forEach((number, index) => (game.cards[side * 26 + index] = byNumber.get(number)));
  game.chooser = null;
  game.turn = 0;
  return game;
}
const play = (g, id, extra = {}) => reduceMatch(g, { type: 'play', side: g.turn, id, ...extra });
const pass = (g) => reduceMatch(g, { type: 'pass', side: g.turn });
const next = (g) => reduceMatch(g, { type: 'next' });

test('Раздача, две замены, проверка хода и неизменность исходного состояния', () => {
  let g = table([7], [7]);
  const before = structuredClone(g);
  assert.equal(play(g, 26), g);
  assert.equal(reduceMatch(g, { type: 'play', side: 1, id: 26 }), g);
  assert.equal(play(g, 0).scores[0].sum, 12);
  const move = chooseMove(g, () => 0.5);
  assert.notEqual(reduceMatch(g, move), g);
  assert.deepEqual(g, before);
  for (let id = 0; id < 2; id++) g = reduceMatch(g, { type: 'swap', side: 0, id });
  assert.equal(remainingSwaps(g), 0);
  assert.equal(g.hands[0].length, 10);
  assert.equal(reduceMatch(g, { type: 'swap', side: 0, id: 3 }), g);
});
test('Шпион даёт одну карту и отрицательную силу сопернику', () => {
  const g = table([213]);
  assert.ok(acceptsCard(g.cards[0], 1, 0, 0));
  assert.ok(!acceptsCard(g.cards[0], 0, 0, 0));
  const h = play(g, 0);
  assert.equal(h.hands[0].length, 10);
  assert.equal(h.scores[1].sum, -3);
  assert.deepEqual(h.field[1], [0]);
});
test('Медик выбирает цель, чучело возвращает шпиона, герой защищён', () => {
  const g = table([107, 0], [213]);
  g.cards[10] = byNumber.get(7);
  g.cards[11] = byNumber.get(108);
  g.grave[0] = g.drawPiles[0].splice(0, 2);
  assert.equal(play(g, 0, { target: 10 }), g);
  const h = play(play(g, 0, { target: 11 }), 26);
  assert.deepEqual(h.field[0], [0, 11, 26]);
  const decoy = play(h, 1, { target: 26 });
  assert.ok(decoy.hands[0].includes(26));
  assert.ok(isSpecial(fieldCard(decoy, 1)));
  assert.equal(fieldCard(decoy, 1).art, 1);
  assert.equal(decoy.scores[0].sum, 6);
  assert.equal(play(h, 1, { target: 10 }), h);
});
test('Сбор вызывает карты из руки и колоды, прочная связь учитывает копии', () => {
  const g = table([8, 135, 140, 140, 140, 140, 140, 140, 140, 140, 136]);
  const h = play(g, 0);
  assert.deepEqual(h.field[0], [0, 1, 10]);
  assert.equal(h.scores[0].sum, 24);
  const b = table([305, 340, 340, 340]);
  assert.deepEqual(evaluate(b, [[0, 1, 2, 3], []])[0].values, { 0: 16, 1: 8, 2: 8, 3: 8 });
});
test('Командирские рога не складываются, поддержка не усиливает себя и героев', () => {
  const g = table([12, 12, 135, 136, 7, 422]);
  assert.equal(evaluate(g, [[0, 1, 2], []])[0].values[2], 14);
  assert.equal(evaluate(g, [[0, 1, 4], []])[0].values[4], 12);
  const b = table([170, 140]);
  assert.deepEqual(evaluate(b, [[0, 1], []])[0].values, { 0: 10, 1: 7 });
});
test('Казнь уничтожает всех равных, у Трисс цель — вражеская осада с силой от 10', () => {
  const g = table([25, 7, 135], [136]);
  g.field = [[1, 2], [26]];
  const h = play(g, 0);
  assert.deepEqual(h.field, [[1], []]);
  const b = table([11], [140, 140]);
  b.field[1] = [26];
  assert.equal(play(b, 0).field[1].length, 1);
  b.field[1].push(27);
  assert.equal(play(b, 0).field[1].length, 0);
});
test('Превращения и перерождение открывают все 12 дополнительных форм', () => {
  const turned = new Set();
  for (const c of byNumber.values()) {
    if (!['MORPH', 'REBIRTH'].includes(c.effect)) continue;
    const g = table([c.id, 1, 7]);
    place(g, 0, { id: 0 });
    place(g, 0, { id: 2 });
    assert.equal(fieldCard(g, 0).id, c.id);
    if (c.effect === 'MORPH') place(g, 0, { id: 1, row: c.r });
    else resetTable(g);
    assert.equal(fieldCard(g, 0).id, c.refs[0]);
    if (fieldCard(g, 0).formOnly) turned.add(c.refs[0]);
  }
  assert.deepEqual(turned, new Set(forms.map((c) => c.id)));
});
test('Погода, отмена двойного фронта, выбор ряда и очищение лидером', () => {
  let g = table([10, 2], [23, 7]);
  g = play(g, 0, { row: 1 });
  assert.deepEqual(g.field[0], [0]);
  assert.deepEqual(g.scores[0].groups[1], [0]);
  g = play(g, 26);
  assert.equal(g.scores[0].sum, 1);
  g = play(g, 1);
  assert.deepEqual([...g.climate.keys()], [0, 2]);
  assert.deepEqual(g.grave[1], [26]);
  g = play(g, 27);
  assert.equal(g.scores[1].sum, 12);
  g = reduceMatch(g, { type: 'leader', side: 0 });
  assert.equal(g.climate.size, 0);
  assert.equal(leaderAvailable(g, 0), false);
  assert.equal(g.scores[0].sum, 15);
});
test('Первый ход Скоя’таэлей, ничья Нильфгаарда, добор Севера и окончание матча', () => {
  const e = createMatch(
    { decks: [starter(2), starter(0)], captains: [leaders[7], leaders[5]], faction: [2, 0] },
    () => 0.5,
  );
  assert.equal(reduceMatch(e, { type: 'first', side: 0, first: 1 }).turn, 1);
  const tie = pass(pass(table([], [], [0, 1])));
  assert.deepEqual(tie.wins, [0, 1]);
  assert.ok(matchOver(pass(pass(next(tie)))));
  const north = pass(pass(play(table([7]), 0)));
  assert.equal(north.hands[0].length, 10);
  assert.ok(matchOver(pass(pass(next(pass(pass(table())))))));
});

test('У Скеллиге два разных отряда возвращаются даже при наличии медика', () => {
  const g = table([529, 513, 501, 515], [], [4, 0]);
  g.hands[0].splice(0, 4);
  g.grave[0] = [0, 1, 2, 3];
  g.round = 3;
  resetTable(g);
  assert.equal(g.field[0].length, 2);
  assert.ok(g.grave[0].includes(2));
  assert.equal(new Set([...g.grave[0], ...g.field[0]]).size, 4);
});
test('Чудовища сохраняют отряд, а Бран выбирает погоду только из своей колоды', () => {
  const g = table([455, 456, 457], [], [3, 4]);
  place(g, 0, { id: 0 });
  assert.equal(g.field[0].length, 3);
  g.round = 2;
  resetTable(g);
  assert.equal(g.field[0].length, 1);
  g.cards[36] = byNumber.get(5);
  g.turn = 1;
  assert.equal(reduceMatch(g, { type: 'leader', side: 1, target: 0 }), g);
  const h = reduceMatch(g, { type: 'leader', side: 1, target: 36 });
  assert.equal(h.climate.get(2), 36);
  assert.ok(!h.drawPiles[1].includes(36));
});
