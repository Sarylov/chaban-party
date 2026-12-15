import { isWeather, rows } from './catalog.js';
import { evaluate } from './scoring.js';

export function acceptsCard(card, side, row, actor) {
  if (!card || !rows[row] || ![0, 1].includes(side)) return false;
  return isWeather(card)
    ? card.weather === 3 || card.weather === row
    : side === actor && card.r === row;
}
export function leaderAvailable({ captains, command, climate }, side) {
  const leader = captains[side];
  return !command[side] && !leader.passive && (!leader.clear || climate.size > 0);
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
  if (Math.min(first.length, second.length) < 12) throw Error('Для партии нужно не меньше 12 карт');
  // В сетевой игре у каждой колоды свой диапазон идентификаторов, даже при совпадении имён.
  const drawPiles = [
    shuffledIds(first, random),
    shuffledIds(second, random, decks ? first.length : 0),
  ];
  const hands = drawPiles.map((pile, s) => pile.splice(0, captains[s].extraCard ? 11 : 10));
  const game = {
    cards: decks ? first.concat(second) : cards,
    deckSizes: [first.length, second.length],
    online,
    captains,
    drawPiles,
    hands,
    faction,
    local,
    round: 1,
    turn: 0,
    wins: [0, 0],
    swaps: [0, 0],
    played: [false, false],
    command: captains.map((c) => !!c.passive),
    grave: [[], []],
    field: [[], []],
    climate: new Map(),
    log: [],
    results: [],
  };
  return beginRound(game);
}

// Изменяются только массивы копии. Иллюстрации и описания не копируются при ходе.
function copyMatch(state) {
  const next = { ...state, climate: new Map(state.climate) };
  for (const key of ['hands', 'field', 'drawPiles', 'grave'])
    next[key] = state[key].map((ids) => ids.slice());
  for (const key of ['passed', 'boost', 'command', 'swaps', 'wins', 'played'])
    next[key] = state[key].slice();
  return next;
}
function clearWeather(game) {
  for (const { owner, id } of game.climate.values()) game.grave[owner].push(id);
  game.climate.clear();
}
function place(game, side, id) {
  const card = game.cards[id],
    hand = game.hands[side];
  hand.splice(hand.indexOf(id), 1);
  if (!isWeather(card)) {
    game.field[side].push(id);
    return;
  }
  const row = card.weather;
  if (row === 3) clearWeather(game);
  if (row === 3 || game.climate.has(row)) game.grave[side].push(id);
  else game.climate.set(row, { owner: side, id });
}
function beginRound(game) {
  clearWeather(game);
  game.field.forEach((ids, s) => game.grave[s].push(...ids));
  game.field = [[], []];
  game.boost = [-1, -1];
  game.ended = false;
  game.passed = game.hands.map((h) => h.length === 0);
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
  if (x >= y) game.wins[0]++;
  if (y >= x) game.wins[1]++;
  game.ended = true;
  game.cover = false;
}
export function matchOver(game) {
  return game.wins.some((w) => w >= 2);
}

// Недопустимая команда возвращает прежний объект. Интерфейс не запускает эффекты повторно.
export function reduceMatch(state, { type, id, side }) {
  if (type === 'next') {
    if (!state.ended || matchOver(state)) return state;
    const game = copyMatch(state),
      [x, y] = game.results.at(-1);
    game.round++;
    game.turn = x === y ? game.round % 2 : Number(x < y);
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
  if (type === 'leader' && !leaderAvailable(state, side)) return state;
  if (type === 'play' && !state.hands[side].includes(id)) return state;
  if (!['leader', 'play', 'pass'].includes(type)) return state;
  const game = copyMatch(state);
  game.played[side] = true;
  let label;
  if (type === 'leader') {
    const leader = game.captains[side];
    game.command[side] = true;
    if (leader.clear) clearWeather(game);
    else game.boost[side] = leader.row;
    label = leader.name + ' · ' + (leader.clear ? 'Снята непогода' : rows[leader.row] + ' ×2');
  } else if (type === 'pass') {
    game.passed[side] = true;
    label = 'Пас';
  } else {
    place(game, side, id);
    label = game.cards[id].name;
  }
  if (!game.hands[side].length && !leaderAvailable(game, side)) game.passed[side] = true;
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
