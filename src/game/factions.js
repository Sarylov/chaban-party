import { clans } from './units.js';
import { factionRules } from './redux/rules.js';

const badges = [
  ['Королевства Севера', '#234d91', 'tower', 14, 24],
  ['Нильфгаард', '#633d85', 'sun', 25, 30],
  ['Скоя’таэли', '#892031', 'bow', 22, 31],
  ['Чудовища', '#355f49', 'fire', 29, 19],
  ['Скеллиге', '#206676', 'guard', 27, 33],
];
const skills = {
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
  return { ...card, faction, portrait: badges[faction][3 + index], skill: skills[card.effect] };
}
export const factionLeaders = clans.map((_, f) => leader(f, 0));
export const leaders = [...[2, 3, 0, 4, 1].map((f) => leader(f, 1)), ...factionLeaders];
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
