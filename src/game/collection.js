import { isWeather, forecasts, rows, powers, originals } from './catalog.js';
import { specials } from './factions.js';

function validate(list, faction) {
  const roster = specials[faction];
  if (!Array.isArray(list) || list.length < 12 || list.length > 64 + (roster?.length ?? 0))
    throw Error('Нужно не менее 12 карт.');
  const seen = new Set();
  const checked = list.map((item) => {
    if (item.slot !== undefined) {
      const { slot } = item;
      if (
        !Number.isInteger(slot) ||
        !roster?.[slot] ||
        item.faction !== faction ||
        item.reserve ||
        seen.has('slot' + slot)
      )
        throw Error('Проверьте карты фракции.');
      seen.add('slot' + slot);
      return { ...roster[slot] };
    }
    if (isWeather(item)) {
      if (!forecasts[item.weather] || seen.has(item.weather))
        throw Error('Проверьте карты погоды.');
      seen.add(item.weather);
      return { ...forecasts[item.weather], reserve: !!item.reserve };
    }
    const { name, n, r, a, q, i, title, photo, reserve } = item;
    if (
      ![name, title, q, photo].every((v) => typeof v === 'string') ||
      !name.trim() ||
      !title.trim() ||
      name.length > 22 ||
      title.length > 32 ||
      q.length > 110 ||
      ![n, r, a, i].every(Number.isInteger) ||
      n < 1 ||
      n > 10 ||
      !rows[r] ||
      !powers[a] ||
      !originals[i] ||
      photo.length > 220000 ||
      (photo && !/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(photo))
    )
      throw Error('Не удалось прочитать карту.');
    return { name, n, r, a, q, i, title, photo, reserve: !!reserve };
  });
  if (checked.length - seen.size > 60) throw Error('Можно добавить не более 60 друзей.');
  return checked;
}
function completeCollection(list, legacy = false) {
  const active = legacy && !list.some(isWeather);
  return [
    ...forecasts.map(
      (c) => list.find((x) => x.weather === c.weather) || { ...c, reserve: !active },
    ),
    ...list.filter((c) => !isWeather(c)),
  ];
}

function suggest(q) {
  if (/голосов|короч|двух слов|слушай|сейчас расскажу/i.test(q) || q.length > 85) return 1;
  if (/выхож|опозд|минут|еду|в пути|почти|уже тут/i.test(q)) return 2;
  if (/спит|спать|ноч|утр|поздно/i.test(q)) return 7;
  if (/кто|собира|го |давайте|встреч|созвон/i.test(q)) return 3;
  if (/молчу|чита|тихо|тишин/i.test(q)) return 4;
  if (/ответ|сам ты|мем|зато|а вот/i.test(q)) return 5;
  if (/телефон|связ|интернет|офлайн/i.test(q)) return 6;
  return 0;
}

export { validate, completeCollection, suggest };
