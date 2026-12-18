import { isSpecial, isWeather } from './catalog.js';
import { sideFaction, globalPower } from './factions.js';
import { evaluate, fieldCard } from './scoring.js';

function remove(list, id) {
  const i = list.indexOf(id);
  if (i < 0) throw Error('Карта уже разыграна');
  list.splice(i, 1);
}
function randomIndex(game, size) {
  game.seed = (Math.imul(game.seed, 1664525) + 1013904223) >>> 0;
  return Math.floor((game.seed / 4294967296) * size);
}
function pick(game, list) {
  return list[randomIndex(game, list.length)];
}

export function weatherMap(cards, fronts) {
  const map = new Map();
  for (const { id } of fronts) for (const r of cards[id].zones) map.set(r, id);
  return map;
}
function clearWeather(g, cancel = undefined) {
  g.fronts = g.fronts.filter(({ side, id }) => {
    if (cancel !== undefined && g.cards[id].id !== cancel) return true;
    g.grave[side].push(id);
    return false;
  });
  g.climate = weatherMap(g.cards, g.fronts);
}
function forecast(g, s, id) {
  const c = g.cards[id];
  if (c.effect === 'CLEAR') {
    clearWeather(g);
    g.grave[s].push(id);
    return;
  }
  if (c.cancels !== undefined) clearWeather(g, c.cancels);
  g.fronts.push({ side: s, id });
  g.climate = weatherMap(g.cards, g.fronts);
}
function detach(g, s, id) {
  remove(g.field[s], id);
  delete g.positions[id];
  delete g.variants[id];
}
function leave(g, s, id) {
  const card = fieldCard(g, id);
  if (card.effect === 'REBIRTH') {
    transform(g, s, id, card.refs[0]);
    return;
  }
  detach(g, s, id);
  g.grave[s].push(id);
}

export function resetTable(g) {
  clearWeather(g);
  for (const s of [0, 1]) {
    const faction = sideFaction(g, s);
    const eligible = g.field[s].filter((i) => !fieldCard(g, i).hero && !isSpecial(g.cards[i]));
    const keep = faction === 3 && eligible.length ? pick(g, eligible) : null;
    g.growth[s] = [];
    g.horns[s] = [];
    for (const id of [...g.field[s]]) if (id !== keep) leave(g, s, id);
  }
  for (const s of [0, 1]) {
    if (sideFaction(g, s) === 4 && g.round === 3) {
      const grave = targets(g, s, 'MEDIC');
      for (let i = 0; i < 2 && grave.length; i++) {
        const id = pick(g, grave);
        remove(grave, id);
        remove(g.grave[s], id);
        g.field[s].push(id);
      }
    }
  }
}
const strikes = {
  SCORCH_MELEE: 0,
  SCORCH_RANGED: 1,
  SCORCH_SIEGE: 2,
  CP_MELEE_SCORCH: 0,
  CP_SIEGE_SCORCH: 2,
  EFFECT_RANGED_SCORCH: 1,
};
function scorch(g, s, row) {
  const scores = evaluate(g);
  if (row !== undefined && scores[1 - s].totals[row] < 10) return;
  const candidates = [];
  for (const side of row === undefined ? [0, 1] : [1 - s]) {
    for (const id of g.field[side]) {
      const c = fieldCard(g, id);
      if (!c.hero && !isSpecial(c) && (row === undefined || c.r === row))
        candidates.push({ side, id, value: scores[side].values[id] });
    }
  }
  const max = Math.max(...candidates.map((c) => c.value));
  for (const hit of candidates) if (hit.value === max) leave(g, hit.side, hit.id);
}

export function targets(g, s, effect) {
  if (effect === 'MEDIC')
    return g.grave[s].filter((i) => !isSpecial(g.cards[i]) && !g.cards[i].hero);
  if (effect === 'UNSUMMON')
    return g.field[s].filter((i) => !fieldCard(g, i).hero && !isSpecial(g.cards[i]));
  if (effect === 'CP_RESURECT_CARD') return g.grave[s].slice();
  if (effect === 'CP_RESURECT_FROM_ENEMY') return g.grave[1 - s].slice();
  if (effect === 'CP_BIN2_PICK1')
    return (g.availableDeck ?? g.drawPiles[s]).slice().sort((a, b) => a - b);
  if (effect?.startsWith('CP_PICK_')) {
    const need = { CP_PICK_FROST_CARD: 3, CP_PICK_FOG_CARD: 4, CP_PICK_RAIN_CARD: 5 }[effect];
    return (g.availableWeather ?? g.drawPiles[s]).filter(
      (i) => isWeather(g.cards[i]) && (need === undefined || g.cards[i].id === need),
    );
  }
  return [];
}
function summon(g, s, c) {
  for (const source of [g.hands[s], g.drawPiles[s]]) {
    for (const id of [...source]) {
      if (!source.includes(id) || !c.refs.includes(g.cards[id].id)) continue;
      remove(source, id);
      deploy(g, s, id);
    }
  }
}
function transform(g, s, id, form) {
  g.variants[id] = form;
  const card = fieldCard(g, id);
  if (card.effect === 'SUMMON') summon(g, s, card);
  if (card.effect === 'MUSHROOM') grow(g, s, card.r);
  if (card.effect === 'MEDIC') heal(g, s, {});
}
function grow(g, s, row) {
  for (const id of [...g.field[s]]) {
    const c = fieldCard(g, id);
    if (c.r !== row || c.effect !== 'MORPH') continue;
    transform(g, s, id, c.refs[0]);
  }
}

function deploy(g, s, id, action = {}) {
  const c = g.cards[id];
  if (c.effect === 'SPY') {
    g.field[1 - s].push(id);
    g.hands[s].push(...g.drawPiles[s].splice(0, 1));
    return;
  }
  if (c.effect === 'SCORCH' || Object.hasOwn(strikes, c.effect)) scorch(g, s, strikes[c.effect]);
  if (c.effect === 'AGILE') g.positions[id] = action.row ?? c.r;
  g.field[s].push(id);
  if (c.effect === 'SUMMON') summon(g, s, c);
  if (
    c.effect === 'MUSHROOM' ||
    (c.effect === 'MORPH' &&
      (g.growth[s].includes(c.r) ||
        g.field[s].some((i) => fieldCard(g, i).r === c.r && fieldCard(g, i).effect === 'MUSHROOM')))
  )
    grow(g, s, c.r);
  if (c.effect === 'MEDIC') heal(g, s, action);
}
function heal(g, s, action) {
  const choices = targets(g, s, 'MEDIC');
  if (!choices.length) return;
  const revived = globalPower(g, 'EFFECT_RANDOM_RESSURECT')
    ? pick(g, choices)
    : (action.target ?? choices.sort((a, b) => g.cards[b].n - g.cards[a].n)[0]);
  remove(g.grave[s], revived);
  deploy(g, s, revived, action.revive);
}
export function place(g, s, action) {
  const { id, row, target } = action,
    c = g.cards[id];
  remove(g.hands[s], id);
  if (isWeather(c)) return forecast(g, s, id);
  if (!isSpecial(c)) return deploy(g, s, id, action);
  if (c.effect === 'UNSUMMON') {
    g.positions[id] = fieldCard(g, target).r;
    detach(g, s, target);
    g.hands[s].push(target);
    g.field[s].push(id);
    return;
  }
  if (c.effect === 'SCORCH') scorch(g, s);
  if (c.effect === 'HORN') g.horns[s].push(row ?? 0);
  if (c.effect === 'MUSHROOM') {
    g.growth[s].push(row ?? 0);
    grow(g, s, row ?? 0);
  }
  g.grave[s].push(id);
}
export function command(g, s, action) {
  const { effect } = g.captains[s];
  if (effect === 'CP_CLEAR_WEATHER') clearWeather(g);
  else if (Object.hasOwn(strikes, effect)) scorch(g, s, strikes[effect]);
  else if (effect.endsWith('_HORN'))
    grow(g, s, { CP_MELEE_HORN: 0, CP_RANGE_HORN: 1, CP_SIEGE_HORN: 2 }[effect]);
  else if (effect === 'CP_VIEW_3_ENEMY_CARDS') {
    const hand = g.hands[1 - s].slice(),
      ids = [];
    while (hand.length && ids.length < 5) ids.push(...hand.splice(randomIndex(g, hand.length), 1));
    g.peek = { side: s, ids };
  } else if (effect === 'CP_BIN2_PICK1') {
    for (const id of action.discard) {
      remove(g.hands[s], id);
      g.grave[s].push(id);
    }
    remove(g.drawPiles[s], action.target);
    g.hands[s].push(action.target);
  } else if (effect === 'CP_RESURECT_CARD' || effect === 'CP_RESURECT_FROM_ENEMY') {
    const from = effect === 'CP_RESURECT_CARD' ? s : 1 - s;
    remove(g.grave[from], action.target);
    if (from !== s) g.transfers[s] = action.target;
    g.hands[s].push(action.target);
  } else if (effect === 'EFFECT_GRAVEYARD_SHUFFLE') {
    for (const side of [0, 1]) {
      const pile = g.drawPiles[side];
      pile.push(...g.grave[side].splice(0));
      for (let i = pile.length - 1; i > 0; i--) {
        const j = randomIndex(g, i + 1);
        [pile[i], pile[j]] = [pile[j], pile[i]];
      }
    }
  } else if (effect === 'EFFECT_AGILE_REPOSITION') {
    for (const id of g.field[s])
      if (g.cards[id].effect === 'AGILE') {
        const old = fieldCard(g, id).r,
          before = evaluate(g)[s].values[id];
        g.positions[id] = 1 - old;
        if (evaluate(g)[s].values[id] <= before) g.positions[id] = old;
      }
  } else {
    const id = action.target ?? targets(g, s, effect)[0];
    remove(g.drawPiles[s], id);
    forecast(g, s, id);
  }
}
