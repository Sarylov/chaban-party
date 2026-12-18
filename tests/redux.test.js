import test from 'node:test';
import assert from 'node:assert/strict';
import { leaders, byNumber, isSpecial } from '../src/game/catalog.js';
import { pool, starter } from '../src/game/roster.js';
import { leaderAvailable, reduceMatch } from '../src/game/match.js';
import { targets, place, resetTable } from '../src/game/effects.js';
import { evaluate, fieldCard } from '../src/game/scoring.js';
import { duel, snapshot, readSnapshot, setup } from '../src/network/duel.js';

function match(host, guest) {
  const players = [host, guest].map((id) => {
    const leader = leaders.findIndex((c) => c.id === id);
    const { faction } = leaders[leader];
    return setup({ leader, faction, cards: starter(faction, leader) });
  });
  const { game } = duel(players, () => 0.5);
  game.chooser = null;
  game.turn = 1;
  const view = (g) =>
    readSnapshot(
      JSON.parse(
        JSON.stringify(
          snapshot({
            game: g,
            phase: 'play',
            ready: [false, false],
          }),
        ),
      ),
      players,
    ).game;
  return { game, view };
}

const command = (g, extra = {}) => reduceMatch(g, { type: 'leader', side: g.turn, ...extra });

test('Индексы старых сохранений и полный набор каждой фракции', () => {
  assert.deepEqual(
    leaders.slice(0, 10).map((c) => c.id),
    [3005, 4005, 1003, 5003, 2004, 1002, 2001, 3001, 4002, 5001],
  );
  for (let faction = 0; faction < 5; faction++) {
    const cards = pool(faction).filter((c) => !isSpecial(c));
    assert.ok(cards.length > 64);
    assert.equal(setup({ faction, cards, leader: 5 + faction }).cards.length, cards.length);
    for (const card of cards)
      for (const id of card.refs ?? []) assert.ok(byNumber.has(id), card.name + ' → ' + id);
  }
});

test('Осадный инженер призывает обе баллисты, мастер раскрывает прочную связь', () => {
  const { game, view } = match(1004, 5002);
  const at = (n) => game.cards.findIndex((c) => c.id === n);
  for (const n of [146, 145]) {
    const i = at(n);
    game.drawPiles[0].splice(game.drawPiles[0].indexOf(i), 1);
    game.hands[0].push(i);
    place(game, 0, { id: i });
  }
  const ballistas = game.field[0].filter((i) => fieldCard(game, i).id === 124);
  assert.equal(ballistas.length, 2);
  assert.equal(view(game).scores[0].totals[2], 24);
  const next = command(game);
  assert.deepEqual(next.grave[0], ballistas);
  assert.equal(view(next).scores[0].totals[2], 4);
});

test('Пассивное умение Эитнэ и блокировка обоих типов лидеров', () => {
  const { game } = match(1001, 3002);
  assert.equal(game.hands[1].length, 12);
  assert.equal(leaderAvailable(game, 1), false);
  for (const leader of [3002, 1002, 5004, 5005]) {
    const { game: blocked } = match(2003, leader);
    assert.equal(blocked.hands[1].length, 10);
    assert.equal(command(blocked), blocked);
  }
});

test('Эмгыр показывает до пяти разных карт только применившему умение', () => {
  const { game, view } = match(2002, 2002);
  const next = command(game);
  const seen = view(next).peek.ids;
  assert.equal(new Set(seen).size, 5);
  assert.ok(seen.every((i) => game.hands[0].includes(i)));
  const reply = command(next);
  assert.equal(reply.peek.side, 0);
  assert.equal(view(reply).peek, null);
});

test('Гюнтер требует две разные карты и не раскрывает порядок колоды', () => {
  const { game, view } = match(1002, 4003);
  game.drawPiles[1].reverse();
  const [a, b] = game.hands[1];
  const target = view(game).availableDeck[0];
  assert.notEqual(target, game.drawPiles[1][0]);
  for (const discard of [[], [a], [a, a], [0, b]])
    assert.equal(command(game, { discard, target }), game);
  const next = command(game, { discard: [a, b], target });
  assert.deepEqual(next.grave[1], [a, b]);
  assert.equal(next.hands[1].length, 9);
  assert.ok(view(next).hands[1].includes(target));
  assert.equal(view(next).availableDeck.length, 0);
});

test('Скрытый и Лже-Цири берут карту из нужного сброса, в том числе по сети', () => {
  for (const [id, from] of [
    [2005, 0],
    [4004, 1],
  ]) {
    const { game, view } = match(1002, id);
    assert.equal(leaderAvailable(game, 1), false);
    const target = game.hands[from].pop();
    game.grave[from].push(target);
    assert.equal(command(game), game);
    const guest = view(command(game, { target }));
    assert.ok(guest.hands[1].includes(target));
    assert.deepEqual(guest.grave[from], []);
  }
});

test('Эредин, Эйст, рог и иммунитет героев влияют на счёт', () => {
  const { game } = match(4001, 5004);
  game.cards = [140, 7, 109, 109, 30, 30];
  game.cards = game.cards.map((id) => byNumber.get(id));
  game.field = [[0, 1, 2], [3]];
  assert.deepEqual(
    evaluate(game).map((x) => x.sum),
    [4, -14],
  );
  assert.equal(evaluate(game, game.field, new Map([[2, 1]]))[0].values[0], 3);
  for (const id of [4, 5]) place(game, 0, { id, row: 2 });
  assert.equal(evaluate(game)[0].values[0], 12);
  assert.equal(evaluate(game)[0].values[1], 12);
  resetTable(game);
  assert.equal(game.horns[0].length, 0);
});

test('Керис запрещает задавать цель медика, Итлина раскрывает дальний ряд', () => {
  const { game } = match(5005, 3003);
  const [id, target] = game.hands[1];
  game.cards[id] = byNumber.get(175);
  game.cards[target] = byNumber.get(355);
  game.grave[1].push(game.hands[1].splice(1, 1)[0]);
  const play = { type: 'play', side: 1, id };
  assert.equal(reduceMatch(game, { ...play, target }), game);
  const next = reduceMatch(game, play);
  assert.ok(next.field[1].includes(target));
  next.turn = 1;
  assert.equal(fieldCard(command(next), target).id, 325);
});

test('Демавенд находит только Густой туман', () => {
  const { game } = match(1001, 1001);
  const fog = game.hands[1].find((i) => game.cards[i].id === 4);
  game.drawPiles[1].push(fog);
  game.hands[1].splice(game.hands[1].indexOf(fog), 1);
  assert.deepEqual(targets(game, 1, game.captains[1].effect), [fog]);
  assert.equal(command(game).climate.get(1), fog);
});
