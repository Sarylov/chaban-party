import { hasPower, globalPower } from './factions.js';
import { byNumber, rows } from './catalog.js';

// id указывает на экземпляр в партии, card.id — номер в каталоге Redux.
export function fieldCard(game, id) {
  const base = byNumber.get(game.variants[id]) ?? game.cards[id];
  const r = game.positions[id];
  return r === undefined ? base : { ...base, r };
}
export function evaluate(game, field = game.field, weather = game.climate) {
  const spies = globalPower(game, 'EFFECT_DOUBLE_SPY');
  return field.map((ids, side) => {
    const resistant = hasPower(game, side, 'EFFECT_WEATHER_RESISTANT');
    const values = {},
      forms = {},
      groups = rows.map(() => []);
    for (const id of ids) {
      const card = fieldCard(game, id);
      groups[card.r].push(id);
      if (card !== game.cards[id]) forms[id] = card;
    }
    const totals = groups.map((group, r) => {
      const cards = group.map((id) => forms[id] ?? game.cards[id]);
      const count = (effect) => cards.filter((c) => c.effect === effect).length;
      const morale = count('BOOST'),
        horns = count('HORN') + Number(!!game.horns?.[side].includes(r));
      return group.reduce((sum, id, index) => {
        const c = cards[index];
        if (c.hero) return sum + (values[id] = c.n);
        if (c.effect === 'UNSUMMON') return sum + (values[id] = 0);
        let strength = c.n;
        if (weather.has(r)) strength = resistant ? Math.ceil(strength / 2) : 1;
        if (spies && c.effect === 'SPY') strength *= 2;
        const bond =
          c.effect === 'LINKED'
            ? 1 + cards.filter((ally, j) => j !== index && c.refs.includes(ally.id)).length
            : 1;
        const boost = morale - Number(c.effect === 'BOOST');
        const horn = horns > Number(c.effect === 'HORN') ? 2 : 1;
        values[id] = (strength * bond + boost) * horn;
        return sum + values[id];
      }, 0);
    });
    return { groups, values, forms, totals, sum: totals.reduce((a, b) => a + b, 0) };
  });
}
