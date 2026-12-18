import { originals, factionCards, byNumber, isSpecial, leaders } from './catalog.js';
export const specials = factionCards.map((list) =>
  list.filter((c) => !c.formOnly && !isSpecial(c)),
);
export const forms = factionCards.flat().filter((c) => c.formOnly);
export const collection = [...originals, ...factionCards.flat().filter((c) => !c.formOnly)];

// Один номер Redux может иметь несколько физических экземпляров.
function copies(c) {
  return Array.from({ length: c.copies ?? 1 }, (_, i) => (i ? { ...c, key: c.key + '-' + i } : c));
}
const all = collection.flatMap(copies).sort((a, b) => Number(b.id === 3) - Number(a.id === 3));
export const catalogByKey = new Map(all.map((c) => [c.key, c]));
const pools = factionCards.map((_, f) =>
  all.filter((c) => c.faction === undefined || c.faction === f),
);
export const pool = (f) => pools[f];

export function deckIssue(cards) {
  const special = cards.filter(isSpecial).length;
  const need = 22 - (cards.length - special);
  if (need > 0) return 'Нужно отрядов · ' + need;
  if (special > 10) return 'До 10 особых';
  return '';
}

// Сборки проекта используют номера Redux. Одинаковые номера занимают разные слоты.
const builds = [
  [
    [11, 12, 101, 121, 126, 127, 105, 109, 107, 175, 111, 112, 113, 140, 100, 106, 161, 162, 163],
    [11, 12, 101, 121, 126, 127, 105, 109, 107, 175, 125, 125, 145, 111, 112, 113, 120, 120, 170],
  ],
  [
    [200, 201, 250, 250, 250, 211, 213, 214, 219, 249, 206, 208, 246, 247, 216, 231, 236, 207, 217],
    [200, 211, 253, 214, 218, 249, 206, 208, 246, 247, 254, 231, 236, 230, 230, 230, 252, 251, 251],
  ],
  [
    [301, 302, 303, 306, 309, 326, 315, 365, 322, 341, 366, 305, 340, 340, 340, 313, 8, 135, 136],
    [301, 302, 303, 308, 365, 309, 326, 315, 322, 341, 366, 305, 340, 340, 340, 313, 8, 135, 136],
  ],
  [
    [16, 18, 20, 335, 336, 337, 413, 400, 403, 453, 453, 453, 407, 415, 435, 404, 8, 135, 136],
    [16, 18, 335, 336, 337, 413, 400, 407, 415, 435, 455, 456, 457, 496, 404, 403, 8, 135, 136],
  ],
  [
    [501, 502, 504, 505, 506, 510, 509, 513, 515, 525, 529, 532, 536, 535, 560, 520, 524, 533, 541],
    [501, 502, 504, 505, 509, 513, 515, 515, 525, 529, 532, 536, 560, 561, 562, 506, 510, 520, 524],
  ],
];
export function starter(f, leader = 5 + f) {
  const alt = Number(leader < 5);
  const captain = leaders[leader]?.id;
  const spell = captain === 1001 ? 4 : [25, 5, 2, 24, 23][f];
  const spells = [3, 6, spell, alt && [3, 4].includes(f) ? 1 : 0];
  let core = builds[f][alt];
  if (captain === 1004)
    core = [
      11, 12, 101, 121, 126, 127, 105, 109, 175, 146, 125, 125, 145, 120, 120, 140, 140, 140, 170,
    ];
  if (captain === 3003) core = [...core.slice(0, -3), 355, 355, 325];
  const ids = [...spells, 7, 9, 10, ...core];
  const used = new Map();
  return ids.map((id) => {
    const n = used.get(id) ?? 0;
    used.set(id, n + 1);
    const card = catalogByKey.get(byNumber.get(id).key + (n ? '-' + n : ''));
    if (!card || (card.faction !== undefined && card.faction !== f))
      throw Error('Неверный номер Redux ' + id);
    return { ...card };
  });
}
