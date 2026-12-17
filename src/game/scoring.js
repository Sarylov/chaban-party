import { isHero, rows } from './catalog.js';

import { factions, sideFaction } from './factions.js';

// Индексы эффектов совпадают с powers в каталоге и со старыми колодами.
function personalBonus(ability, position, row, enemy, occupied, round, weather, passed) {
  switch (ability) {
    case 2:
      return position > 0 ? 4 : 0;
    case 3:
      return (occupied - 1) * 2;
    case 4:
      return row.length === 1 ? 3 : 0;
    case 5:
      return enemy.length * 2;
    case 7:
      return round > 1 ? 4 : 0;
    case 8:
      return occupied === 3 ? 5 : 0;
    case 9:
      return 2 * Math.min(row.length - 1, 3);
    case 10:
      return row.length === 2 ? 5 : 0;
    case 19:
      return weather.size ? 4 : 0;
    case 20:
      return passed ? 3 : 0;
    default:
      return 0;
  }
}

// Формы зависят от соседей. Не меняем оригиналы и не передаём отдельные карты по сети.
export function evaluate(state, field = state.field, weather = state.climate) {
  const { cards, boost, round, effects, captains } = state;
  const bySide = field.map((ids) => rows.map((_, row) => ids.filter((id) => cards[id].r === row)));
  return bySide.map((groups, side) => {
    const occupied = groups.filter((row) => row.length > 0).length;
    const captain = captains[side];
    const leaderBonus =
      captain.passive && !captain.extraCard ? factions[captain.faction].leader.points(groups) : 0;
    const initiative = round === 1 && side === state.opening && occupied ? 2 : 0;
    const bonus = initiative + factions[sideFaction(state, side)].bonus(groups) + leaderBonus;
    const values = {},
      forms = {};
    const totals = groups.map((ids, row) => {
      const enemy = bySide[1 - side][row];
      const support = ids.reduce((v, id) => v + supportOf(cards[id].a), 0);
      const penalty = 2 * enemy.filter((id) => cards[id].a === 1).length;
      let count = 0;
      const total = ids.reduce((sum, id, position) => {
        const original = cards[id];
        const changed = original.form && (ids.length > 1 || effects[side].elixir);
        const card = changed ? original.form : original;
        if (changed) forms[id] = card;
        if (isHero(card)) return sum + (values[id] = card.n);
        count++;
        const base = weather.has(row) ? 1 : card.n;
        const personal =
          card.a === 14
            ? ids.some((other) => cards[other].key === card.partner)
              ? 4
              : 0
            : personalBonus(
                card.a,
                position,
                ids,
                enemy,
                occupied,
                round,
                weather,
                state.passed[1 - side],
              );
        const damage = card.a === 6 ? 0 : penalty;
        values[id] = Math.max(0, base + personal + support - supportOf(card.a) - damage);
        return sum + values[id];
      }, 0);
      const rally = boost[side] === row ? Math.min(count, 3) * 2 : 0;
      const fort = effects[side].fort && row === 2 && count ? 6 : 0;
      return total + rally + fort;
    });
    const sum = totals.reduce((total, points) => total + points, bonus);
    return { groups, values, forms, totals, bonus, initiative, leaderBonus, sum };
  });
}
function supportOf(a) {
  return a === 0 ? 2 : a === 18 ? 1 : 0;
}
