import { forecasts, originals, powers, isSpecial, rows } from './catalog.js';
import { units } from './units.js';

const abilities = [
  'support',
  'voice',
  'arrive',
  'gather',
  'solo',
  'reply',
  'guard',
  'late',
  'map',
  'crowd',
  'pair',
  'spy',
  'medic',
  'call',
  'bond',
  'shift',
  'hero',
  'strike',
  'banner',
  'storm',
  'last',
];
const portraits = units.map((_, f) => {
  const faces = Array.from({ length: 28 }, (_, index) => 8 + ((index * 9 + f * 5) % 28));
  if (f >= 3) return faces;
  const featured = [25 + f * 4, 26 + f * 4, 27 + f * 4];
  return [...featured, ...faces.filter((i) => !featured.includes(i))];
});
function unit([name, r, n, effect, target], slot, faction) {
  const a = abilities.indexOf(effect);
  if (!powers[a]) throw Error('Неизвестный эффект ' + effect);
  const [title, rule] = powers[a];
  const i = portraits[faction][(slot + (slot >= 28 ? 7 : 0)) % 28];
  const card = {
    key: 'unit-' + faction + '-' + slot,
    slot,
    faction,
    name,
    n,
    r,
    a,
    i,
    title,
    description: rule,
    photo: '',
    q: title,
    reserve: false,
  };
  if (effect === 'call' || effect === 'bond') {
    const ally = units[faction][target][0];
    card.partner = 'unit-' + faction + '-' + target;
    card.q = 'В паре · ' + ally;
    card.description =
      effect === 'call'
        ? 'Вызывает из колоды карту «' + ally + '».'
        : 'Получает +4, пока рядом есть «' + ally + '».';
  }
  if (effect === 'shift') {
    card.form = {
      ...card,
      key: 'form-' + faction + '-' + slot,
      name: target,
      n: 10,
      i: (i + 13) % 36,
      a: 6,
      title: 'Новая форма',
      q: 'Из карты «' + name + '»',
      description: 'Базовая сила 10. Защита от голосовых.',
    };
    card.description =
      'При поддержке в ряду или под эликсиром превращается в «' +
      target +
      '» (10, защита от голосовых).';
    card.q = 'Форма · ' + target;
  }
  return card;
}
export const specials = units.map((list, f) => list.map((u, i) => unit(u, i, f)));
export const forms = specials.flat().flatMap((c) => (c.form ? [c.form] : []));

const tactic = (name, spell, art, symbol, description, faction) => ({
  key: 'tactic-' + spell,
  name,
  spell,
  art,
  symbol,
  title: name,
  description,
  q: {
    elixir: 'Раскрывает все формы',
    burn: 'Удар по сильнейшему',
    fort: 'Укрепляет осаду',
    ambush: 'Удар по стрелкам',
  }[spell],
  n: 0,
  reserve: false,
  ...(faction === undefined ? {} : { faction }),
});
const common = [
  ...forecasts,
  ...originals.slice(0, 8),
  tactic('Эликсир', 'elixir', 3, 'cup', 'Открывает все ваши формы до конца раунда.'),
  tactic('Костёр', 'burn', 2, 'fire', 'Убирает сильнейший обычный отряд врага с силой от 8.'),
];
const clanSpells = [
  tactic(
    'Бастион',
    'fort',
    0,
    'tower',
    'Усиливает осаду на 6 до конца раунда, пока там есть обычный отряд.',
    0,
  ),
  tactic('Засада', 'ambush', 1, 'bow', 'Убирает сильнейшего обычного стрелка врага.', 1),
  ...[
    [0, 2],
    [0, 1],
    [1, 2],
  ].map((zones, i) => ({
    key: 'front-' + i,
    name: ['Суховей', 'Пурга', 'Шторм'][i],
    weather: i + 4,
    zones,
    art: [1, 0, 2][i],
    symbol: ['mist', 'snow', 'rain'][i],
    faction: i + 2,
    title: 'Двойная непогода',
    q: zones.map((r) => rows[r]).join(' и '),
    description:
      zones.map((r) => rows[r]).join(' и ') +
      '. Базовая сила обычных отрядов обеих сторон равна 1.',
    n: 0,
    reserve: false,
  })),
];
export const pool = (f) => [...common, ...specials[f], clanSpells[f]];
export const collection = [...common, ...specials.flat(), ...clanSpells];
export const catalogByKey = new Map(collection.map((c) => [c.key, c]));

export function deckIssue(cards) {
  const special = cards.filter(isSpecial).length;
  const need = 22 - (cards.length - special);
  if (need > 0) return 'Нужно отрядов · ' + need;
  if (special > 10) return 'До 10 особых';
  return '';
}

// Две готовые сборки на фракцию. Общие карты остаются в начале раздачи при равных ключах сортировки.
export function starter(f, leader = 5 + f) {
  const alternative = leader < 5;
  const slots = alternative
    ? [0, 1, 2, 3, 4, 5, 6, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26]
    : Array.from({ length: 17 }, (_, i) => i);
  if (alternative && f === 3) {
    slots[6] = 16;
    slots[15] = 28;
  }
  if (!alternative) slots.push(20);
  const friends = alternative ? [0, 1, 5, 6, 7] : [0, 1, 2, 3, 4];
  const weather = alternative ? [0, 3] : [0, 1, 3];
  return [
    ...weather.map((i) => forecasts[i]),
    ...friends.map((i) => originals[i]),
    ...slots.map((i) => specials[f][i]),
    ...(alternative ? [common[12], clanSpells[f]] : []),
  ].map((c) => ({ ...c, reserve: false }));
}
