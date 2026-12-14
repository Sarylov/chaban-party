import { isWeather } from './catalog.js';
import { leaderAvailable } from './match.js';
import { evaluate } from './scoring.js';

function preview(state, id) {
  const card = state.cards[id];
  const [human, bot] = state.field;
  if (!isWeather(card)) return evaluate(state, [human, [...bot, id]]);
  const weather = new Set(state.climate.keys());
  if (card.weather === 3) weather.clear();
  else weather.add(card.weather);
  return evaluate(state, state.field, weather);
}
function shouldUseLeader(state, lead) {
  const extra = state.scores[1].totals[state.captains[1].row];
  if (!leaderAvailable(state, 1) || !extra || (state.passed[0] && lead > 0)) return false;
  return (
    (state.passed[0] && lead + extra > 0) ||
    !state.hands[1].length ||
    state.round === 3 ||
    (lead < 0 && state.field[1].length >= 2)
  );
}
function shouldPass(state, options, lead) {
  const rivalPassed = state.passed[0];
  if (!options.length || (rivalPassed && lead > 0)) return true;
  if (state.wins[0] !== 1) {
    const bestGain = options.at(-1).gain;
    const invested = state.field[1].length >= 2;
    if (invested && (lead >= 10 || lead < -bestGain - 7)) return true;
    if (rivalPassed && lead + bestGain <= 0 && options.length <= 3) return true;
  }
  return !rivalPassed && lead > 3 && options.length === 1 && state.round === 1;
}
export function chooseMove(state, random = Math.random) {
  if (state.ended || state.turn !== 1) throw Error('Сейчас не ход бота');
  const lead = state.scores[1].sum - state.scores[0].sum;
  if (shouldUseLeader(state, lead)) return { type: 'leader', side: 1 };
  const options = state.hands[1]
    .map((id) => {
      const [human, bot] = preview(state, id);
      return { id, gain: bot.sum - human.sum - lead };
    })
    .filter(({ id, gain }) => !isWeather(state.cards[id]) || gain > 0)
    .sort((a, b) => a.gain - b.gain);
  if (shouldPass(state, options, lead)) return { type: 'pass', side: 1 };
  // После паса достаточно самого дешёвого хода, который выводит нас вперёд.
  const winning = state.passed[0] && options.find((option) => option.gain + lead > 0);
  const offset =
    !state.passed[0] && state.round === 1 ? Math.floor(random() * Math.min(4, options.length)) : 0;
  const choice = winning || options.at(-1 - offset);
  return { type: 'play', side: 1, id: choice.id };
}
