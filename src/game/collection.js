import { isSpecial } from './catalog.js';
import { catalogByKey, deckIssue } from './roster.js';

// Для сетевой игры и сохранений берём только оформление. Все боевые параметры локальные.
export function decorate(base, item) {
  if (isSpecial(base)) return { ...base, reserve: false };
  const { name, q, i, photo } = item;
  if (
    ![name, q, photo].every((v) => typeof v === 'string') ||
    !name.trim() ||
    name.length > 22 ||
    q.length > 110 ||
    !Number.isInteger(i) ||
    i < 0 ||
    i >= 36 ||
    photo.length > 220000 ||
    (photo && !/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(photo))
  )
    throw Error('Не удалось прочитать карту.');
  return { ...base, name, q, i, photo, reserve: false };
}
export function validate(list, faction) {
  if (!Array.isArray(list) || list.length > 64) throw Error('Неверная колода.');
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
    return decorate(base, item);
  });
  const issue = deckIssue(deck);
  if (issue) throw Error(issue);
  return deck;
}
