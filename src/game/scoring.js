import { byNumber, rows } from './catalog.js';

// id указывает на экземпляр в партии, card.id — номер в каталоге Redux.
export function fieldCard(game, id) {
  const base = byNumber.get(game.variants[id]) ?? game.cards[id];
  const r = game.positions[id];
  return r === undefined ? base : { ...base, r };
}
export function evaluate(game, field = game.field, weather = game.climate) {
  return field.map((ids) => {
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
        horns = count('HORN');
      return group.reduce((sum, id, index) => {
        const c = cards[index];
        if (c.hero) return sum + (values[id] = c.n);
        if (c.effect === 'UNSUMMON') return sum + (values[id] = 0);
        const strength = weather.has(r) ? 1 : c.n;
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
