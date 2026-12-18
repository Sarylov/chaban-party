import { isWeather, rows } from './catalog.js';
import { deckIssue } from './roster.js';
import { sideFaction, blocked, globalPower, hasPower } from './factions.js';
import { resetTable, place, command, targets } from './effects.js';
import { evaluate } from './scoring.js';

export function acceptsCard(card, side, row, actor) {
  if (!card || !rows[row] || ![0, 1].includes(side)) return false;
  if (isWeather(card)) return card.weather === 3 || card.zones.includes(row);
  if (card.r === undefined) return card.effect === 'SCORCH' || side === actor;
  return (
    side === (card.effect === 'SPY' ? 1 - actor : actor) &&
    (card.effect === 'AGILE' ? row < 2 : row === card.r)
  );
}
export function leaderAvailable(game, side) {
  const { effect, passive } = game.captains[side];
  if (passive || blocked(game, side) || game.command[side]) return false;
  if (effect === 'CP_VIEW_3_ENEMY_CARDS') return game.hands[1 - side].length > 0;
  if (effect === 'CP_BIN2_PICK1')
    return game.hands[side].length >= 2 && game.drawPiles[side].length > 0;
  if (effect.startsWith('CP_PICK_') || effect.startsWith('CP_RESURECT_'))
    return targets(game, side, effect).length > 0;
  return true;
}

function validCommand(game, side, { target, discard }) {
  if (!leaderAvailable(game, side)) return false;
  const { effect } = game.captains[side];
  if (effect === 'CP_BIN2_PICK1') {
    if (
      !Array.isArray(discard) ||
      discard.length !== 2 ||
      discard[0] === discard[1] ||
      !discard.every((id) => game.hands[side].includes(id))
    )
      return false;
  } else if (discard !== undefined) return false;
  if (target !== undefined) return targets(game, side, effect).includes(target);
  return effect !== 'CP_BIN2_PICK1' && !effect.startsWith('CP_RESURECT_');
}
export function remainingSwaps(state) {
  const s = state.actor;
  if (state.ended || state.cover || state.turn !== s || state.played[s] || state.round !== 1)
    return 0;
  return Math.min(2, state.drawPiles[s].length) - state.swaps[s];
}
export function playerName({ local, online, actor }, side) {
  if (online) return side === actor ? 'Вы' : 'Соперник';
  return local ? 'Игрок ' + (side + 1) : side ? 'Трактирщик' : 'Вы';
}

function shuffledIds(cards, random, offset = 0) {
  return Array.from(cards.keys(), (id) => [offset + id, random()])
    .sort((a, b) => a[1] - b[1])
    .map(([id]) => id);
}
export function createMatch(
  { cards, decks, captains, faction = 0, local = false, online = !!decks },
  random = Math.random,
) {
  const [first, second] = decks ?? [cards, cards];
  if (decks) {
    const issue = deckIssue(first) || deckIssue(second);
    if (issue) throw Error(issue);
  } else if (Math.min(first.length, second.length) < 12)
    throw Error('Для партии нужно не меньше 12 карт');
  // В сетевой игре у каждой колоды свой диапазон идентификаторов, даже при совпадении имён.
  const drawPiles = [shuffledIds(first, random), shuffledIds(second, random, first.length)];
  const hands = drawPiles.map((pile, s) =>
    pile.splice(0, hasPower({ captains }, s, 'CP_11TH_CARD') ? 12 : 10),
  );
  const game = {
    cards: first.concat(second),
    deckSizes: [first.length, second.length],
    online,
    captains,
    drawPiles,
    hands,
    faction,
    local,
    round: 1,
    turn: online && random() < 0.5 ? 1 : 0,
    wins: [0, 0],
    swaps: [0, 0],
    played: [false, false],
    command: [false, false],
    variants: {},
    positions: {},
    growth: [[], []],
    horns: [[], []],
    transfers: [null, null],
    fronts: [],
    seed: Math.floor(random() * 4294967296),
    grave: [[], []],
    field: [[], []],
    climate: new Map(),
    log: [],
    results: [],
  };
  const elves = [0, 1].filter((s) => sideFaction(game, s) === 2);
  game.chooser = elves.length === 1 && (online || elves[0] === 0) ? elves[0] : null;
  if (game.chooser !== null) game.turn = game.chooser;
  game.opening = game.turn;
  return beginRound(game);
}

// Изменяются только массивы копии. Иллюстрации и описания не копируются при ходе.
function copyMatch(state) {
  const next = {
    ...state,
    positions: { ...state.positions },
    variants: { ...state.variants },
    fronts: state.fronts.slice(),
    horns: state.horns.map((r) => r.slice()),
    transfers: state.transfers.slice(),
    growth: state.growth.map((r) => r.slice()),
    climate: new Map(state.climate),
  };
  for (const key of ['hands', 'field', 'drawPiles', 'grave'])
    next[key] = state[key].map((ids) => ids.slice());
  for (const key of ['passed', 'command', 'swaps', 'wins', 'played'])
    next[key] = state[key].slice();
  delete next.peek;
  return next;
}
function beginRound(game) {
  if (game.round > 1) resetTable(game);
  game.ended = false;
  game.passed = game.hands.map((h, s) => h.length === 0 && !leaderAvailable(game, s));
  if (game.passed[game.turn]) game.turn = 1 - game.turn;
  game.actor = game.local ? game.turn : 0;
  game.cover = game.local;
  game.scores = evaluate(game);
  if (game.passed.every(Boolean)) finishRound(game);
  return game;
}
function finishRound(game) {
  const [x, y] = game.scores.map((s) => s.sum);
  game.results = [...game.results, [x, y]];
  const nilf = [0, 1].filter((s) => sideFaction(game, s) === 1);
  game.winner = x === y ? (nilf.length === 1 ? nilf[0] : null) : Number(x < y);
  for (const s of [0, 1]) {
    if (game.winner === null || game.winner === s) game.wins[s]++;
    if (game.winner === s && sideFaction(game, s) === 0)
      game.hands[s].push(...game.drawPiles[s].splice(0, 1));
  }
  game.ended = true;
  game.cover = false;
}
export function matchOver(game) {
  return game.wins.some((w) => w >= 2);
}

// Недопустимая команда возвращает прежний объект. Интерфейс не запускает эффекты повторно.
function validPlay(g, s, id, action, grave = g.grave[s]) {
  const c = g.cards[id];
  const { row, target, revive } = action;
  if (row !== undefined && (!Number.isInteger(row) || row < 0 || row > 2)) return false;
  if (c.effect === 'AGILE' && row === 2) return false;
  if (c.effect === 'UNSUMMON')
    return (
      targets(g, s, c.effect).includes(target) &&
      (row === undefined || g.scores[s].groups[row].includes(target))
    );
  if (c.effect !== 'MEDIC') return target === undefined && revive === undefined;
  if (target === undefined) return revive === undefined;
  if (globalPower(g, 'EFFECT_RANDOM_RESSURECT')) return false;
  if (!grave.includes(target) || !targets(g, s, c.effect).includes(target)) return false;
  return (
    !revive ||
    validPlay(
      g,
      s,
      target,
      revive,
      grave.filter((x) => x !== target),
    )
  );
}
export function reduceMatch(state, action) {
  const { type, id, side } = action;
  if (type === 'next') {
    if (!state.ended || matchOver(state)) return state;
    const game = copyMatch(state);
    game.round++;
    game.turn = game.winner ?? game.round % 2;
    game.winner = null;
    return beginRound(game);
  }
  if (side !== state.turn || state.ended || state.passed[side]) return state;
  if (type === 'reveal') return state.cover ? { ...state, cover: false } : state;
  if (state.cover) return state;
  if (type === 'swap') {
    const index = state.hands[side].indexOf(id);
    if (!remainingSwaps(state) || index < 0) return state;
    const game = copyMatch(state),
      pile = game.drawPiles[side];
    game.hands[side][index] = pile.shift();
    pile.push(id);
    game.swaps[side]++;
    return game;
  }
  if (state.chooser != null) {
    if (type !== 'first' || side !== state.chooser || ![0, 1].includes(action.first)) return state;
    return { ...state, chooser: null, turn: action.first, opening: action.first };
  }
  if (type === 'leader' && !validCommand(state, side, action)) return state;
  if (type === 'play' && (!state.hands[side].includes(id) || !validPlay(state, side, id, action)))
    return state;
  if (!['leader', 'play', 'pass'].includes(type)) return state;
  const game = copyMatch(state);
  game.played[side] = true;
  let label;
  if (type === 'leader') {
    const leader = game.captains[side];
    game.command[side] = true;
    command(game, side, action);
    label = leader.name + ' · ' + leader.skill;
  } else if (type === 'pass') {
    game.passed[side] = true;
    label = 'Пас';
  } else {
    place(game, side, action);
    label = game.cards[id].name;
  }
  for (const s of [0, 1]) {
    if (!game.hands[s].length && !leaderAvailable(game, s)) game.passed[s] = true;
  }
  game.scores = evaluate(game);
  const points = game.scores.map((s) => s.sum).join(' ∶ ');
  game.log = [[game.round, playerName(game, side), label, points], ...state.log];
  if (game.passed.every(Boolean)) finishRound(game);
  else {
    if (!game.passed[1 - side]) game.turn = 1 - side;
    game.actor = game.local ? game.turn : 0;
    game.cover = game.local && side !== game.turn;
  }
  return game;
}
