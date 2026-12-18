import { catalogByKey, deckIssue } from './roster.js';

// Соперник выбирает состав колоды. Данные карт берём из локального каталога.
export function validate(list, faction) {
  if (!Array.isArray(list) || list.length > catalogByKey.size) throw Error('Неверная колода.');
  const seen = new Set();
  const deck = list.map((item) => {
    const base = catalogByKey.get(item?.key);
    if (
      !base ||
      item.reserve ||
      seen.has(base.key) ||
      (base.faction !== undefined && base.faction !== faction)
    )
      throw Error('Проверьте карты фракции.');
    seen.add(base.key);
    return { ...base, reserve: false };
  });
  const issue = deckIssue(deck);
  if (issue) throw Error(issue);
  return deck;
}
