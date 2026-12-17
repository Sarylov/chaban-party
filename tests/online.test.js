import test from 'node:test';
import assert from 'node:assert/strict';
import { starter } from '../src/game/roster.js';
import { advance, duel, readSnapshot, setup, snapshot } from '../src/network/duel.js';
import { startSession } from '../src/network/session.js';
import { identity } from '../src/network/transport.js';
import { setTimeout as sleep } from 'node:timers/promises';

const first = setup({ cards: starter(1, 4), leader: 4, faction: 1 });
const second = setup({ cards: starter(0, 2), leader: 2, faction: 0 });
const players = [first, second];
function create() {
  let room = duel(players, () => 0.5);
  return {
    get current() {
      return room;
    },
    move(side, type, id) {
      room = advance(room, players, side, { type, id });
      return room;
    },
  };
}
test('Две колоды с разными лидерами, независимыми заменами и ограничением на ход', () => {
  const d = create();
  const { game } = d.current;
  assert.deepEqual(game.deckSizes, [26, 26]);
  assert.deepEqual(
    game.hands.map((h) => h.length),
    [10, 10],
  );
  assert.equal(game.cards[0].name, game.cards[26].name);
  assert.equal(d.move(1, 'play', 26).game, game);
  assert.equal(d.move(1, 'swap', 0).game, game);
  d.move(1, 'swap', 26);
  assert.equal(d.current.game.hands[1][0], 36);
  d.move(0, 'swap', 1);
  assert.deepEqual(d.current.ready, [false, false]);
  d.move(0, 'done');
  assert.deepEqual(d.current.ready, [true, false]);
  assert.equal(d.current.game.hands[0][1], 10);
  d.move(1, 'done');
  assert.equal(d.current.phase, 'play');
  const before = d.current;
  assert.equal(d.move(1, 'pass'), before);
  assert.equal(d.move(0, 'play', 28), before);
  assert.equal(d.move(0, 'swap', 2), before);
  d.move(0, 'play', 4);
  d.move(1, 'play', 30);
  assert.deepEqual(d.current.game.field, [[4], [30]]);
  assert.equal(d.move(0, 'leader').game.turn, 1);
  d.move(1, 'leader');
  d.move(0, 'pass');
  d.move(1, 'pass');
  assert.equal(d.current.phase, 'round');
  d.move(1, 'next');
  assert.equal(d.current.game.round, 1);
  d.move(0, 'next');
  assert.equal(d.current.game.round, 2);
  assert.deepEqual(d.current.game.grave, [[4], [30]]);
});
test('Снимок скрывает руку ведущего и порядок колод. У гостя совпадают погода и очки', () => {
  const d = create();
  d.move(0, 'done');
  d.move(1, 'done');
  d.move(0, 'play', 1);
  d.move(1, 'play', 26);
  const state = JSON.parse(JSON.stringify(snapshot(d.current)));
  for (const key of ['hands', 'drawPiles', 'cards', 'scores']) assert.ok(!(key in state));
  const { game } = readSnapshot(state, players);
  assert.equal(game.actor, 1);
  assert.deepEqual(game.hands[1], d.current.game.hands[1]);
  assert.ok(game.hands[0].every((id) => id === null));
  assert.equal(game.climate.has(0), true);
  assert.deepEqual(game.scores, d.current.game.scores);
  assert.equal(game.log[0][1], 'Вы');
  assert.throws(() => readSnapshot({ ...state, hand: [0] }, players));
  assert.throws(() => readSnapshot({ ...state, log: [[1, 0, 'ок', '<img>']] }, players));
  assert.throws(() => setup({ ...first, leader: 100 }));
  assert.throws(() => setup({ ...first, cards: first.cards.slice(0, 10) }));
});
test('Реванш начинается после двух подтверждений и сохраняет составы обеих колод', () => {
  const d = create();
  d.move(0, 'done');
  d.move(1, 'done');
  for (let i = 1; i <= 2; i++) {
    const side = d.current.game.turn;
    d.move(side, 'pass');
    d.move(1 - side, 'pass');
    d.move(side, 'next');
    assert.equal(d.current.game.round, i);
    d.move(1 - side, 'next');
  }
  assert.equal(d.current.phase, 'deal');
  assert.deepEqual(d.current.game.deckSizes, [26, 26]);
  assert.deepEqual(d.current.game.wins, [0, 0]);
});
test('Игрок выбирает ключи, данные карт берутся только из каталога', () => {
  const keys = second.cards.map(({ key }) => ({ key }));
  assert.deepEqual(setup({ ...second, cards: keys }), second);
  Object.assign(keys[4], { name: 'Подмена', q: 'Текст', i: 33, photo: 'x', n: 99, a: 16 });
  assert.deepEqual(setup({ ...second, cards: keys }), second);
  keys[4].key = 'unknown';
  assert.throws(() => setup({ ...second, cards: keys }));
});

test('Подмена и повторы зашифрованных сообщений отклоняются', async () => {
  const h = await identity(),
    g = await identity();
  const a = await h.channel(g.code, true),
    b = await g.channel(h.code, false);
  const wire = await a.seal({ type: 'pass' });
  await assert.rejects(
    b.open(wire.slice(0, 20) + (wire[20] === 'a' ? 'b' : 'a') + wire.slice(21)),
  );
  assert.deepEqual(await b.open(wire), { type: 'pass' });
  assert.equal(await b.open(wire), null);
  await assert.rejects(a.open(wire));
});

test(
  'Комната передаёт состав колоды, повторяет потерянный пакет и исключает третьего игрока',
  { timeout: 14000 },
  async (t) => {
    const inboxes = new Map();
    let dropped = false;
    function route(topic, guest, opened, receive) {
      const address = guest || 'host';
      inboxes.set(address, receive);
      queueMicrotask(opened);
      return {
        send(to, wire) {
          assert.ok(wire.length < 32000);
          if (!dropped && wire.length > 500) {
            dropped = true;
            return;
          }
          const accept = inboxes.get(to);
          if (accept)
            queueMicrotask(() => {
              accept(wire);
              accept(wire);
            });
        },
        close() {
          inboxes.delete(address);
        },
      };
    }
    const views = [],
      statuses = [],
      errors = [];
    function connect(index, code, own) {
      const session = startSession(
        {
          code,
          own,
          status: (type, data) => {
            statuses[index] = { type, data };
          },
          error: (text) => {
            errors[index] = text;
          },
          render: (r) => {
            views[index] = r;
          },
          delay: () => {},
        },
        route,
      );
      t.after(() => session.close());
      return session;
    }
    async function until(fn) {
      for (let i = 0; i < 500; i++) {
        if (fn()) return;
        await sleep(10);
      }
      assert.fail('Состояние не обновилось. ' + JSON.stringify(errors));
    }
    const host = connect(0, null, first);
    await until(() => statuses[0]?.type === 'invite');
    const key = statuses[0].data;
    const guestDeck = structuredClone(second);
    guestDeck.cards[4].name = 'Подмена';
    const guest = connect(1, key, guestDeck);
    await until(() => statuses[0]?.type === 'ready');
    assert.ok(dropped);
    assert.deepEqual(statuses[0].data, second);
    connect(2, key, second);
    await until(() => errors[2]);
    assert.match(errors[2], /два игрока/);
    host.begin();
    await until(() => views[1]?.phase === 'deal');
    host.act({ type: 'done' });
    guest.act({ type: 'swap', id: views[1].game.hands[1][0] });
    guest.act({ type: 'done' });
    await until(() => views[1]?.phase === 'play');
    assert.equal(views[1].game.swaps[1], 1);
    if (views[0].game.turn === 1) {
      guest.act({
        type: 'play',
        id: views[1].game.hands[1].find(
          (i) => !['SPY', 'SUMMON', 'UNSUMMON'].includes(views[1].game.cards[i].effect),
        ),
      });
      await until(() => views[0].game.turn === 0);
    }
    const before = views[0].game.log.length;
    host.act({ type: 'pass' });
    await until(() => views[1].game.turn === 1);
    const id = views[1].game.hands[1].find(
      (i) => !['SPY', 'SUMMON', 'UNSUMMON'].includes(views[1].game.cards[i].effect),
    );
    assert.ok(guest.act({ type: 'play', side: 0, id }));
    assert.equal(guest.act({ type: 'pass' }), false);
    await until(() => views[1].game.log.length === before + 2);
    assert.equal(views[0].game.hands[1].length, 9 - before);
    assert.equal(views[1].game.log[0][1], 'Вы');
    assert.deepEqual(views[1].game.scores, views[0].game.scores);
    host.close();
    await until(() => errors[1]);
    assert.match(errors[1], /вышел/);
  },
);
