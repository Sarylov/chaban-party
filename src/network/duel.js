import { createMatch, reduceMatch, matchOver, remainingSwaps } from '../game/match.js';
import { leaders, allowedLeader, isSpecial, byNumber } from '../game/catalog.js';
import { factions, hasPower } from '../game/factions.js';
import { validate } from '../game/collection.js';
import { targets, weatherMap } from '../game/effects.js';
import { evaluate } from '../game/scoring.js';

const integer = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
const pair = (a, test) => Array.isArray(a) && a.length === 2 && a.every(test);
function check(ok) {
  if (!ok) throw Error('Некорректные данные партии');
}

// По сети передаём только активные карты. Не записываем их в коллекцию другого игрока.
export function setup({ cards, leader, faction }) {
  check(integer(faction, factions.length - 1) && allowedLeader(leader, faction));
  return { cards: validate(cards, faction), leader, faction };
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
    if (!['play', 'pass', 'leader', 'first'].includes(type)) return room;
    const next = reduceMatch(game, { ...action, side });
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
  const { round, turn, wins, swaps, played, command, grave, field, results, passed, log } = g;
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
    passed,
    opening: g.opening,
    growth: g.growth,
    horns: g.horns,
    transfers: g.transfers,
    peek: g.peek?.side === 1 ? g.peek.ids : null,
    availableDeck:
      !command[1] && hasPower(g, 1, 'CP_BIN2_PICK1') ? targets(g, 1, 'CP_BIN2_PICK1') : [],
    variants: g.variants,
    positions: g.positions,
    fronts: g.fronts,
    chooser: g.chooser,
    winner: g.winner ?? null,
    availableWeather:
      !command[1] && g.captains[1].effect.startsWith('CP_PICK_')
        ? targets(g, 1, g.captains[1].effect).sort((a, b) => a - b)
        : [],
    hand: g.hands[1],
    otherCount: g.hands[0].length,
    pileSizes: g.drawPiles.map((p) => p.length),

    log: log.map(([r, who, title, score]) => [r, who === 'Вы' ? 0 : 1, title, score]),
  };
}

export function readSnapshot(s, players) {
  const { captains, faction, decks } = options(players);
  const cards = decks.flat(),
    deckSizes = decks.map((d) => d.length);
  const valid = (id) => integer(id, cards.length - 1);
  const own = (id, side) =>
    (id < deckSizes[0] ? 0 : 1) === side || cards[id].effect === 'SPY' || s.transfers[side] === id;
  const validIds = (ids, side) =>
    Array.isArray(ids) &&
    ids.length <= cards.length &&
    ids.every((id) => valid(id) && own(id, side));
  for (const modifiers of [s.growth, s.horns])
    check(
      pair(
        modifiers,
        (ids) =>
          Array.isArray(ids) && ids.length <= cards.length && ids.every((r) => integer(r, 2)),
      ),
    );
  check(s.chooser === null || integer(s.chooser, 1));
  check(s.winner === null || integer(s.winner, 1));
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
    pair(
      s.transfers,
      (id, side) =>
        id === null ||
        (valid(id) && s.command[side] && hasPower({ captains }, side, 'CP_RESURECT_FROM_ENEMY')),
    ),
  );
  check(pair(s.wins, (n) => integer(n, 2)) && pair(s.swaps, (n) => integer(n, 2)));
  check(
    validIds(s.hand, 1) &&
      integer(s.otherCount, cards.length) &&
      pair(s.pileSizes, (n) => integer(n, cards.length)),
  );
  check(
    pair(s.grave, validIds) &&
      pair(
        s.field,
        (ids) =>
          Array.isArray(ids) &&
          ids.length <= cards.length &&
          ids.every(
            (id) => valid(id) && (!isSpecial(cards[id]) || cards[id].effect === 'UNSUMMON'),
          ),
      ),
  );
  const table = s.field.flat();
  for (const [key, n] of Object.entries(s.variants)) {
    const c = cards[key];
    check(table.includes(+key) && ['MORPH', 'REBIRTH'].includes(c?.effect));
    const form = byNumber.get(c.refs[0]);
    check(form.id === n || (form.effect === 'REBIRTH' && form.refs[0] === n));
  }
  for (const [key, r] of Object.entries(s.positions)) {
    const effect = cards[key]?.effect;
    check(
      table.includes(+key) &&
        ['AGILE', 'UNSUMMON'].includes(effect) &&
        integer(r, effect === 'AGILE' ? 1 : 2),
    );
  }
  check(table.every((id) => cards[id].effect !== 'UNSUMMON' || Object.hasOwn(s.positions, id)));
  check(
    Array.isArray(s.fronts) &&
      s.fronts.length <= cards.length &&
      s.fronts.every(
        ({ side, id }) =>
          integer(side, 1) && valid(id) && own(id, side) && cards[id].effect === 'WEATHER',
      ),
  );
  check(validIds(s.availableWeather, 1) && s.availableWeather.every((id) => cards[id].zones));
  const revealed = [...s.hand, ...s.grave.flat(), ...table, ...s.fronts.map((x) => x.id)];
  const exchange = hasPower({ captains }, 1, 'CP_BIN2_PICK1') && !s.command[1];
  check(validIds(s.availableDeck, 1) && s.availableDeck.length === (exchange ? s.pileSizes[1] : 0));
  if (s.peek !== null) {
    check(
      hasPower({ captains }, 1, 'CP_VIEW_3_ENEMY_CARDS') &&
        s.command[1] &&
        validIds(s.peek, 0) &&
        s.peek.length <= Math.min(s.otherCount, 5),
    );
  }
  const visible = [...revealed, ...s.availableWeather, ...s.availableDeck, ...(s.peek ?? [])];
  check(new Set(visible).size === visible.length);
  check(revealed.length + s.otherCount + s.pileSizes[0] + s.pileSizes[1] === cards.length);
  check(
    Array.isArray(s.results) &&
      s.results.length === s.round - Number(s.phase !== 'round') &&
      s.results.every((row) => pair(row, (n) => Number.isInteger(n) && Math.abs(n) <= 10000)),
  );
  check(Array.isArray(s.log) && s.log.length <= cards.length * 3 + 12);
  const log = s.log.map(([r, side, title, points]) => {
    check(
      integer(r, 3) &&
        integer(side, 1) &&
        typeof title === 'string' &&
        title.length <= 120 &&
        typeof points === 'string' &&
        /^-?\d{1,5} ∶ -?\d{1,5}$/.test(points),
    );
    return [r, side ? 'Вы' : 'Соперник', title, points];
  });
  const { round, turn, wins, swaps, played, command, grave, field, results, passed } = s;
  const game = {
    opening: s.opening,
    growth: s.growth,
    horns: s.horns,
    transfers: s.transfers,
    peek: s.peek && { side: 1, ids: s.peek },
    availableDeck: s.availableDeck,
    positions: s.positions,
    variants: s.variants,
    fronts: s.fronts,
    availableWeather: s.availableWeather,
    chooser: s.chooser,
    winner: s.winner,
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
    passed,
    log,
    climate: weatherMap(cards, s.fronts),
    hands: [Array(s.otherCount).fill(null), s.hand],
    drawPiles: s.pileSizes.map((n) => Array(n).fill(null)),
  };
  game.scores = evaluate(game);
  return { game, phase: s.phase, ready: s.ready };
}
