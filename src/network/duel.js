import { createMatch, reduceMatch, matchOver, remainingSwaps } from '../game/match.js';
import { leaders, allowedLeader, isSpecial } from '../game/catalog.js';
import { factions } from '../game/factions.js';
import { validate } from '../game/collection.js';
import { evaluate } from '../game/scoring.js';

const integer = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
const pair = (a, test) => Array.isArray(a) && a.length === 2 && a.every(test);
function check(ok) {
  if (!ok) throw Error('Некорректные данные партии');
}

// По сети передаём только активные карты. Не записываем их в коллекцию другого игрока.
export function setup({ cards, leader, faction }) {
  check(integer(faction, factions.length - 1) && allowedLeader(leader, faction));
  const deck = validate(cards, faction);
  check(deck.every((c) => !c.reserve));
  return { cards: deck, leader, faction };
}
function options(players) {
  return {
    decks: players.map((p) => p.cards),
    captains: players.map((p) => leaders[p.leader]),
    faction: players.map((p) => p.faction),
  };
}
export function duel(players, random) {
  return { game: createMatch(options(players), random), ready: [false, false], phase: 'deal' };
}

// Каждая сторона меняет карты независимо. Начальный ход фиксируется до замены.
export function advance(room, players, side, action) {
  const { game, phase, ready } = room;
  if (!integer(side, 1) || ready[side] || !action) return room;
  const { type, id } = action;
  if (phase === 'deal' && type === 'swap') {
    const own = { ...game, turn: side, actor: side };
    const next = reduceMatch(own, { type, side, id });
    if (next === own) return room;
    const updated = { ...room, game: { ...next, turn: game.turn, actor: game.actor } };
    return remainingSwaps(next) ? updated : advance(updated, players, side, { type: 'done' });
  }
  if (phase === 'play') {
    if (!['play', 'pass', 'leader'].includes(type)) return room;
    const next = reduceMatch(game, { type, id, side });
    return next === game ? room : { ...room, game: next, phase: next.ended ? 'round' : 'play' };
  }
  if (type !== (phase === 'deal' ? 'done' : 'next')) return room;
  const votes = ready.slice();
  votes[side] = true;
  if (!votes.every(Boolean)) return { ...room, ready: votes };
  if (phase === 'round' && matchOver(game)) return duel(players);
  const next = phase === 'round' ? reduceMatch(game, { type: 'next' }) : game;
  return { game: next, ready: [false, false], phase: next.ended ? 'round' : 'play' };
}

// Явный список полей исключает руку ведущего, порядок колод и служебные данные.
export function snapshot({ game: g, phase, ready }) {
  const { round, turn, wins, swaps, played, command, grave, field, results, boost, passed, log } =
    g;
  return {
    phase,
    ready,
    round,
    turn,
    wins,
    swaps,
    played,
    command,
    grave,
    field,
    results,
    boost,
    passed,
    opening: g.opening,
    effects: g.effects,
    hand: g.hands[1],
    otherCount: g.hands[0].length,
    pileSizes: g.drawPiles.map((p) => p.length),
    weather: [...g.climate.keys()],
    log: log.map(([r, who, title, score]) => [r, who === 'Вы' ? 0 : 1, title, score]),
  };
}

export function readSnapshot(s, players) {
  const { captains, faction, decks } = options(players);
  const cards = decks.flat(),
    deckSizes = decks.map((d) => d.length);
  const validIds = (ids, side) =>
    Array.isArray(ids) &&
    ids.length <= deckSizes[side] &&
    ids.every((id) => integer(id, cards.length - 1) && (id < deckSizes[0] ? 0 : 1) === side);
  check(
    pair(
      s.effects,
      (e, i) =>
        e &&
        Object.keys(e).every(
          (k) =>
            ['fort', 'elixir'].includes(k) &&
            e[k] === true &&
            s.grave[i]?.some((id) => cards[id]?.spell === k),
        ),
    ),
  );
  check(
    ['deal', 'play', 'round'].includes(s.phase) &&
      integer(s.round, 3) &&
      s.round >= 1 &&
      integer(s.turn, 1) &&
      integer(s.opening, 1),
  );
  for (const flags of [s.ready, s.played, s.command, s.passed])
    check(pair(flags, (b) => typeof b === 'boolean'));
  check(
    pair(s.wins, (n) => integer(n, 2)) &&
      pair(s.swaps, (n) => integer(n, 2)) &&
      pair(s.boost, (n) => integer(n + 1, 3)),
  );
  check(
    validIds(s.hand, 1) &&
      s.hand.length <= deckSizes[1] &&
      integer(s.otherCount, deckSizes[0]) &&
      pair(s.pileSizes, (n, i) => integer(n, deckSizes[i])),
  );
  check(
    pair(s.grave, validIds) &&
      pair(
        s.field,
        (ids, i) =>
          Array.isArray(ids) &&
          ids.length <= cards.length &&
          ids.every(
            (id) =>
              integer(id, cards.length - 1) &&
              !isSpecial(cards[id]) &&
              (id < deckSizes[0] ? 0 : 1) === (cards[id].a === 11 ? 1 - i : i),
          ),
      ),
  );
  const revealed = [...s.hand, ...s.grave.flat(), ...s.field.flat()];
  check(new Set(revealed).size === revealed.length);
  check(Array.isArray(s.weather) && s.weather.length <= 3 && s.weather.every((n) => integer(n, 2)));
  check(
    Array.isArray(s.results) &&
      s.results.length === s.round - Number(s.phase !== 'round') &&
      s.results.every((row) => pair(row, (n) => integer(n, 10000))),
  );
  check(Array.isArray(s.log) && s.log.length <= cards.length + 10);
  const log = s.log.map(([r, side, title, points]) => {
    check(
      integer(r, 3) &&
        integer(side, 1) &&
        typeof title === 'string' &&
        title.length <= 120 &&
        typeof points === 'string' &&
        /^\d{1,5} ∶ \d{1,5}$/.test(points),
    );
    return [r, side ? 'Вы' : 'Соперник', title, points];
  });
  const { round, turn, wins, swaps, played, command, grave, field, results, boost, passed } = s;
  const game = {
    opening: s.opening,
    effects: s.effects,
    online: true,
    actor: 1,
    local: false,
    cover: false,
    ended: s.phase === 'round',
    cards,
    deckSizes,
    captains,
    faction,
    round,
    turn,
    wins,
    swaps,
    played,
    command,
    grave,
    field,
    results,
    boost,
    passed,
    log,
    climate: new Map(s.weather.map((row) => [row, true])),
    hands: [Array(s.otherCount).fill(null), s.hand],
    drawPiles: s.pileSizes.map((n) => Array(n).fill(null)),
  };
  game.scores = evaluate(game);
  return { game, phase: s.phase, ready: s.ready };
}
