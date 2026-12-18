import { clans } from './units.js';
import { factionRules } from './redux/rules.js';

const badges = [
  ['Королевства Севера', '#234d91', 'northLily', 14, 24, 33, 2, 10],
  ['Нильфгаард', '#633d85', 'empire', 25, 30, 19, 14, 27],
  ['Скоя’таэли', '#892031', 'squirrel', 22, 31, 27, 20, 29],
  ['Чудовища', '#355f49', 'claw', 29, 19, 25, 30, 14],
  ['Скеллиге', '#206676', 'ship', 27, 33, 2, 14, 27],
];
const passives = new Set([
  'CP_COUNTER_KING_ABLILITY',
  'CP_11TH_CARD',
  'EFFECT_WEATHER_RESISTANT',
  'EFFECT_DOUBLE_SPY',
  'EFFECT_RANDOM_RESSURECT',
]);
const skills = {
  CP_PICK_FOG_CARD: 'Густой туман',
  CP_SIEGE_SCORCH: 'Казнь · осада',
  CP_VIEW_3_ENEMY_CARDS: 'Разведка',
  CP_COUNTER_KING_ABLILITY: 'Отмена умения',
  CP_RESURECT_FROM_ENEMY: 'Чужой сброс',
  CP_11TH_CARD: 'Две лишние карты',
  CP_RANGE_HORN: 'Процветание · стрелки',
  EFFECT_WEATHER_RESISTANT: 'Стойкость к погоде',
  CP_BIN2_PICK1: 'Обмен карт',
  CP_RESURECT_CARD: 'Возврат из сброса',
  EFFECT_DOUBLE_SPY: 'Двойная сила шпионов',
  EFFECT_RANDOM_RESSURECT: 'Случайное воскрешение',
  CP_CLEAR_WEATHER: 'Чистое небо',
  CP_SIEGE_HORN: 'Процветание · осада',
  CP_PICK_RAIN_CARD: 'Проливной дождь',
  EFFECT_RANGED_SCORCH: 'Казнь · стрелки',
  CP_PICK_FROST_CARD: 'Трескучий мороз',
  EFFECT_AGILE_REPOSITION: 'Проворство',
  EFFECT_GRAVEYARD_SHUFFLE: 'Возврат сброса',
  CP_MELEE_SCORCH: 'Казнь · ближний бой',
  CP_PICK_WEATHER_CARD: 'Погода',
  CP_MELEE_HORN: 'Процветание · ближний бой',
};
function leader(faction, index) {
  const card = clans[faction].filter((c) => c.id >= 1000)[index];
  return {
    ...card,
    faction,
    portrait: badges[faction][3 + index],
    skill: skills[card.effect],
    passive: passives.has(card.effect),
  };
}
export const factionLeaders = clans.map((_, f) => leader(f, 0));
// Первые десять индексов уже используются в сохранённых колодах и сетевых партиях.
export const leaders = [
  ...[2, 3, 0, 4, 1].map((f) => leader(f, 1)),
  ...factionLeaders,
  ...clans.flatMap((_, f) => [2, 3, 4].map((i) => leader(f, i))),
];

export function blocked(game, side) {
  return game.captains?.[1 - side]?.effect === 'CP_COUNTER_KING_ABLILITY';
}
export function hasPower(game, side, effect) {
  return game.captains?.[side]?.effect === effect && !blocked(game, side);
}
export function globalPower(game, effect) {
  return hasPower(game, 0, effect) || hasPower(game, 1, effect);
}
export const factions = badges.map(([name, color, icon], i) => ({
  name,
  color,
  icon,
  rule: factionRules[i],
  leader: factionLeaders[i],
}));

export function sideFaction(match, side) {
  return Array.isArray(match.faction) ? match.faction[side] : match.faction;
}
