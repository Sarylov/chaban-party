import { allowedLeader, isSpecial, originals } from '../game/catalog.js';
import { factions } from '../game/factions.js';
import { collection, pool, starter } from '../game/roster.js';
import { decorate } from '../game/collection.js';

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}
function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    alert('Недостаточно места в браузере для сохранения.');
    return false;
  }
}
const settings = read('party-decks-v3') ?? {};
const old = read('table-v2') ?? {};
const initial = settings.faction ?? old.f;
const faction = Number.isInteger(initial) && factions[initial] ? initial : 0;
const selected = factions.map((_, f) => {
  const id = settings.selected?.[f] ?? old.profiles?.[f]?.leader;
  return allowedLeader(id, f) ? id : 5 + f;
});
export const preferences = { faction, leaderIndex: selected[faction] };
const profiles = new Map();

function skins(list) {
  if (!Array.isArray(list)) throw Error('Выберите файл коллекции.');
  const saved = new Map(list.map((c) => [c.key, c]));
  if (list.length && !collection.some((c) => saved.has(c.key)) && !list.every((c) => !c.key))
    throw Error('Неизвестный формат коллекции.');
  // Старые файлы не имели ключей. Сохраняем их пользовательское оформление по порядку.
  const legacy = list.filter((c) => !c.key && !isSpecial(c));
  let index = 0;
  return collection.map((card) => {
    if (isSpecial(card)) return card;
    const prev = legacy[index],
      original = originals[index++];
    const changed =
      prev &&
      (prev.photo ||
        prev.q !== original?.q ||
        prev.name !== original?.name ||
        prev.i !== original?.i);
    const item = saved.get(card.key) ?? (changed ? prev : null);
    return item ? decorate(card, item) : card;
  });
}
function load() {
  try {
    return skins(read('party-looks-v3') ?? read('svoikrug-v2') ?? []);
  } catch {
    return collection.slice();
  }
}
export let library = load();
export function saveList(list) {
  try {
    const next = skins(list);
    const looks = next
      .filter((c, i) => !isSpecial(c) && c !== collection[i])
      .map(({ key, name, q, i, photo }) => ({ key, name, q, i, photo }));
    if (!write('party-looks-v3', looks)) return false;
    library = next;
    return true;
  } catch (e) {
    alert(e.message);
    return false;
  }
}
export function roster() {
  const { faction: f, leaderIndex: id } = preferences;
  if (!profiles.has(id)) {
    const saved = settings.decks?.[id];
    profiles.set(id, new Set(Array.isArray(saved) ? saved : starter(f, id).map((c) => c.key)));
  }
  return pool(f).map((c) => {
    const index = collection.indexOf(c);
    return { ...library[index], index, reserve: !profiles.get(id).has(c.key) };
  });
}
export function toggleCard(index) {
  const cards = profiles.get(preferences.leaderIndex);
  const key = pool(preferences.faction)[index].key;
  if (cards.has(key)) cards.delete(key);
  else cards.add(key);
  savePreferences();
}
export function savePreferences() {
  const { faction: f, leaderIndex: l } = preferences;
  selected[f] = l;
  const decks = { ...settings.decks };
  for (const [id, keys] of profiles) decks[id] = [...keys];
  write('party-decks-v3', { faction: f, selected, decks });
}
export function resetDeck() {
  const { faction, leaderIndex: id } = preferences;
  profiles.set(id, new Set(starter(faction, id).map((c) => c.key)));
  savePreferences();
}
export function changeFaction(f) {
  if (!factions[f] || f === preferences.faction) return;
  preferences.faction = f;
  preferences.leaderIndex = selected[f];
  savePreferences();
}
