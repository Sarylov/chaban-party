import { isHero, isSpecial, isWeather } from './catalog.js';

export function owner(game, id) {
  return game.cards.length === game.deckSizes[0] ? null : Number(id >= game.deckSizes[0]);
}

function discard(game, side, id) {
  game.grave[owner(game, id) ?? side].push(id);
}

// Несколько фронтов могут накрыть один ряд. У каждой карты только одно место в отбое.
export function clearWeather(game) {
  for (const { owner, id } of new Set(game.climate.values())) game.grave[owner].push(id);
  game.climate.clear();
}
function strongest(ids, value) {
  let best,
    top = -Infinity;
  for (const id of ids) {
    const score = value(id);
    if (score > top) {
      top = score;
      best = id;
    }
  }
  return best;
}
function strike(game, side, row, min) {
  const ids = game.field[side];
  const id = strongest(ids, (i) => {
    const c = game.cards[i];
    return isHero(c) || (row !== undefined && c.r !== row)
      ? -Infinity
      : game.scores[side].values[i];
  });
  if (id === undefined || game.scores[side].values[id] < min) return;
  ids.splice(ids.indexOf(id), 1);
  discard(game, side, id);
}

export function resetTable(game) {
  clearWeather(game);
  game.field.forEach((ids, s) => ids.forEach((id) => discard(game, s, id)));
  game.field = [[], []];
  game.effects = [{}, {}];
}

export function place(game, side, id) {
  const c = game.cards[id],
    hand = game.hands[side],
    pile = game.drawPiles[side];
  hand.splice(hand.indexOf(id), 1);
  if (isWeather(c)) {
    if (c.weather === 3) clearWeather(game);
    const front = { owner: side, id };
    let placed = false;
    for (const row of c.zones ?? [c.weather]) {
      if (row === 3 || game.climate.has(row)) continue;
      game.climate.set(row, front);
      placed = true;
    }
    if (!placed) discard(game, side, id);
    return;
  }
  if (c.spell) {
    if (c.spell === 'burn') strike(game, 1 - side, undefined, 8);
    else if (c.spell === 'ambush') strike(game, 1 - side, 1, 0);
    else game.effects[side][c.spell] = true;
    discard(game, side, id);
    return;
  }
  if (c.a === 11) {
    game.field[1 - side].push(id);
    hand.push(...pile.splice(0, 2));
    return;
  }
  if (c.a === 17) strike(game, 1 - side, c.r, 8);
  game.field[side].push(id);
  if (c.a === 12) {
    const grave = game.grave[side];
    const revived = strongest(grave, (i) => {
      const card = game.cards[i];
      return isSpecial(card) || isHero(card) || [11, 12].includes(card.a) ? -Infinity : card.n;
    });
    if (revived !== undefined) game.field[side].push(...grave.splice(grave.indexOf(revived), 1));
  }
  if (c.a === 13) {
    const index = pile.findIndex((i) => game.cards[i].key === c.partner);
    if (index >= 0) game.field[side].push(...pile.splice(index, 1));
  }
}
