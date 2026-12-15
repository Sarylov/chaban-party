import { rows } from './catalog.js';

function factionBonus(groups, faction) {
  switch (faction) {
    case 0:
      return groups.every((row) => row.length) ? 4 : 0;
    case 1:
      return groups[1].length >= 2 ? 3 : 0;
    case 2:
      return 2 * groups.filter((row) => row.length >= 2).length;
    default:
      return 0;
  }
}

// Индексы эффектов совпадают с powers в каталоге и со старыми колодами.
function personalBonus(ability, position, row, enemy, occupied, round) {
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
    default:
      return 0;
  }
}

// Бот может оценить предполагаемое поле, не меняя состояние партии.
export function evaluate(state, field = state.field, weather = state.climate) {
  const { cards, boost, round, faction } = state;
  const bySide = field.map((ids) => rows.map((_, row) => ids.filter((id) => cards[id].r === row)));
  return bySide.map((groups, side) => {
    const occupied = groups.filter((row) => row.length > 0).length;
    const bonus = factionBonus(groups, Array.isArray(faction) ? faction[side] : faction);
    const values = {};
    const totals = groups.map((ids, row) => {
      const enemy = bySide[1 - side][row];
      const supporters = ids.filter((id) => cards[id].a === 0).length;
      const penalty = 2 * enemy.filter((id) => cards[id].a === 1).length;
      const multiplier = boost[side] === row ? 2 : 1;
      return ids.reduce((total, id, position) => {
        const { n: power, a: ability } = cards[id];
        const base = weather.has(row) ? 1 : power;
        const personal = personalBonus(ability, position, ids, enemy, occupied, round);
        const support = 2 * (supporters - Number(ability === 0));
        const damage = ability === 6 ? 0 : penalty;
        values[id] = Math.max(0, base + personal + support - damage) * multiplier;
        return total + values[id];
      }, 0);
    });
    const sum = totals.reduce((total, points) => total + points, bonus);
    return { groups, values, totals, bonus, sum };
  });
}
