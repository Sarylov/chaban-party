import { isSpecial } from './catalog.js';
import { reduceMatch, leaderAvailable } from './match.js';

// Оба места за столом оцениваются одинаково. Бот не смотрит в чужую руку.
export function chooseMove(state, random = Math.random) {
  const side = state.turn,
    other = 1 - side;
  if (state.ended || state.cover) throw Error('Нет доступного хода');
  const lead = state.scores[side].sum - state.scores[other].sum;
  const passed = state.passed[other];
  const pass = { type: 'pass', side };
  if (passed && lead > 0) return pass;
  const actions = state.hands[side].map((id) => ({ type: 'play', side, id }));
  if (leaderAvailable(state, side)) actions.push({ type: 'leader', side });
  const options = [];
  for (const action of actions) {
    const next = reduceMatch(state, action);
    const gain = next.scores[side].sum - next.scores[other].sum - lead;
    const card = state.cards[action.id];
    const drawn = next.hands[side].length - state.hands[side].length + Number(!!card);
    if ((!card || isSpecial(card)) && gain <= 0) continue;
    // Добор окупается в следующих ходах. Медика лучше оставить до появления отбоя.
    const saveMedic = card?.a === 12 && next.grave[side].length === state.grave[side].length;
    const value = gain + drawn * 7 - (saveMedic ? 4 : 0);
    options.push({ action, gain, value });
  }
  if (!options.length) return pass;
  options.sort((a, b) => a.value - b.value);
  const best = options.at(-1);
  if (passed) {
    const win = options.find((o) => lead + o.gain > 0);
    if (win) return win.action;
  }
  if (!state.wins[other] && state.field[side].length >= 2 && (lead >= 11 || lead < -best.value - 9))
    return pass;
  if (!passed && state.round === 1 && options.length >= 3 && random() < 0.45)
    return options.at(-2).action;
  return best.action;
}
