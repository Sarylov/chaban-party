// Порядок фракций и лидеров используется в сохранениях и в сетевой игре.
const pairs = (rows) => rows.filter((row) => row.length === 2).length;
const occupied = (rows) => rows.filter((row) => row.length).length;

export const factions = [
  {
    name: 'Свой круг',
    color: '#234d91',
    icon: 'fox',
    rule: 'Займите три ряда, чтобы получить 4 очка.',
    bonus: (rows) => (occupied(rows) === 3 ? 4 : 0),
    leader: {
      portrait: 24,
      name: 'Княгиня',
      skill: 'Под одним знаменем',
      description: 'По 2 очка за каждый занятый ряд.',
      points: (rows) => 2 * occupied(rows),
    },
  },
  {
    name: 'Ночной дозор',
    color: '#633d85',
    icon: 'owl',
    rule: 'Два стрелка или больше дают 3 очка.',
    bonus: (rows) => (rows[1].length >= 2 ? 3 : 0),
    leader: {
      portrait: 28,
      name: 'Звездочёт',
      skill: 'Полярная звезда',
      description: 'По 2 очка за стрелка, максимум 6 за раунд.',
      points: (rows) => 2 * Math.min(rows[1].length, 3),
    },
  },
  {
    name: 'Гости таверны',
    color: '#892031',
    icon: 'cup',
    rule: 'По 2 очка за ряд с двумя и более отрядами.',
    bonus: (rows) => 2 * rows.filter((r) => r.length >= 2).length,
    leader: {
      portrait: 32,
      name: 'Хозяйка',
      skill: 'Стол на двоих',
      description: 'По 5 очков за ряд ровно с двумя отрядами.',
      points: (rows) => 5 * pairs(rows),
    },
  },
  {
    name: 'Дикий стан',
    color: '#355f49',
    icon: 'fire',
    rule: 'Ряд из трёх и более отрядов даёт 5 очков один раз за раунд.',
    bonus: (rows) => (rows.some((r) => r.length >= 3) ? 5 : 0),
    leader: {
      portrait: 20,
      name: 'Атаман',
      skill: 'Шумная ватага',
      description: 'По 2 очка за каждый отряд в самом большом ряду, до 6.',
      points: (rows) => 2 * Math.min(3, Math.max(...rows.map((r) => r.length))),
    },
  },
  {
    name: 'Вольный флот',
    color: '#206676',
    icon: 'guard',
    rule: 'По 1 очку за занятый крайний ряд (ближний бой и осада).',
    bonus: (rows) => Number(!!rows[0].length) + Number(!!rows[2].length),
    leader: {
      portrait: 14,
      name: 'Капитан',
      skill: 'Попутный ветер',
      description: 'По 2 очка за отряд в осаде, максимум 5 за раунд.',
      points: (rows) => Math.min(5, 2 * rows[2].length),
    },
  },
];

export const factionLeaders = factions.map(({ leader: { points, ...card } }, faction) => ({
  ...card,
  faction,
  passive: true,
}));

export function sideFaction(match, side) {
  return Array.isArray(match.faction) ? match.faction[side] : match.faction;
}
