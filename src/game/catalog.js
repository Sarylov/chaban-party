import { leaders } from './factions.js';
import { rules } from './redux/rules.js';
import { clans, neutral } from './units.js';

export { leaders };
export const rows = ['Ближний бой', 'Стрелки', 'Осада'];
export const isHero = (card) => !!card.hero;
export const isWeather = (card) => Number.isInteger(card?.weather);
// На столе у чучела появляется ряд, но оно остаётся особой картой.
export const isSpecial = (card) => card.r === undefined || card.effect === 'UNSUMMON';
export const describe = (card) => card.description;
export const allowedLeader = (i, f) =>
  Number.isInteger(i) && !!leaders[i] && leaders[i].faction === f;

const skies = {
  3: [0, 'snow', [0]],
  4: [1, 'mist', [1]],
  5: [2, 'rain', [2]],
  6: [3, 'sun', []],
  2: [4, 'forest', [0, 2], 23],
  23: [5, 'storm', [1, 2], 24],
  24: [6, 'whitecold', [0, 1], 2],
};
// Портреты версии «Чабан Пати». Номера карт не зависят от порядка портретов.
const art = {
  7: 28,
  8: 27,
  9: 29,
  10: 3,
  135: 2,
  136: 20,
  480: 30,
  481: 19,
  11: 13,
  12: 0,
  13: 22,
  100: 8,
  101: 14,
  102: 25,
  105: 7,
  106: 6,
  107: 1,
  108: 10,
  109: 33,
  111: 15,
  112: 16,
  113: 18,
  114: 22,
  152: 34,
  175: 7,
  422: 33,
  200: 10,
  201: 14,
  206: 16,
  207: 4,
  208: 21,
  211: 18,
  213: 19,
  214: 30,
  216: 25,
  217: 7,
  218: 20,
  219: 2,
  220: 8,
  236: 30,
  249: 13,
  250: 14,
  301: 6,
  302: 14,
  303: 2,
  304: 11,
  306: 9,
  308: 25,
  309: 30,
  310: 18,
  315: 4,
  322: 1,
  326: 31,
  367: 23,
  35: 16,
  36: 21,
  37: 29,
  335: 4,
  336: 18,
  337: 11,
  413: 23,
  435: 21,
  440: 1,
  465: 16,
  466: 30,
  496: 13,
  497: 15,
  500: 28,
  501: 2,
  504: 35,
  505: 22,
  506: 33,
  509: 16,
  510: 14,
  519: 0,
  532: 1,
  560: 11,
  561: 27,
};
function card(raw, index, faction) {
  const { id, hero, effect } = raw;
  const [title, description] = rules[effect] ?? (hero ? rules.HERO : ['Отряд', '']);
  const c = {
    key: 'redux-' + id,
    faction,
    reserve: false,
    n: 0,
    ...raw,
    title: hero && effect ? 'Герой · ' + title : title,
    description: description + (hero && effect ? ' ' + rules.HERO[1] : ''),
  };
  if (!isSpecial(c)) {
    c.i = art[id] ?? [5, 7, 8, 10, 12, 14, 17, 19, 20, 22, 25, 27, 30, 33, 35][index % 15];
    if (faction !== undefined) c.slot = index;
  } else if (skies[id]) {
    const [weather, symbol, zones, cancels] = skies[id];
    Object.assign(c, { weather, symbol, zones, cancels, art: weather < 4 ? weather : zones[0] });
  } else {
    c.art = id === 0 ? 1 : id === 1 ? 3 : 2;
    c.symbol = id === 0 ? 'decoy' : id === 1 ? 'growth' : effect === 'HORN' ? 'horn' : 'fire';
  }
  return c;
}
export const originals = neutral.map((v, i) => card(v, i));
export const forecasts = [3, 4, 5, 6].map((id) => originals.find((c) => c.id === id));
export const factionCards = clans.map((list, f) =>
  list.filter((c) => c.id < 1000).map((v, i) => card(v, i, f)),
);
export const byNumber = new Map([...originals, ...factionCards.flat()].map((c) => [c.id, c]));
