import { forecasts, originals, leaders, allowedLeader, isWeather } from '../game/catalog.js';
import { factions, specials } from '../game/factions.js';
import { validate, completeCollection } from '../game/collection.js';

const key = 'svoikrug-v2';
function read(name) {
  try {
    return JSON.parse(localStorage.getItem(name));
  } catch {
    return null;
  }
}
function write(name, value) {
  try {
    localStorage.setItem(name, JSON.stringify(value));
  } catch {
    alert('Браузер не смог сохранить колоду. Скачайте её, чтобы не потерять изменения.');
  }
}
const saved = read('table-v2') ?? {};
const initial = Number.isInteger(saved.f) && factions[saved.f] ? saved.f : 0;
const profiles = factions.map((_, f) => {
  const prior = saved.profiles?.[f];
  const leader = prior?.leader ?? (initial === f ? saved.l : null);
  return {
    leader: allowedLeader(leader, f) ? leader : leaders.findIndex((c) => c.faction === f),
    slots: specials[f].map((_, slot) => prior?.slots?.[slot] ?? f !== initial),
  };
});
export const preferences = { faction: initial, leaderIndex: profiles[initial].leader };

// У общей карты одно фото и три независимые отметки о включении в колоды.
// Старое поле reserve относится только к выбранной до обновления фракции.
function restore(list, legacy) {
  const cards = validate(list).map((card, index) => ({ ...card, decks: list[index].decks }));
  const ordered = completeCollection(cards, legacy);
  return ordered.map((card, index) => {
    const decks = factions.map((_, f) => {
      if (typeof card.decks?.[f] === 'boolean') return card.decks[f];
      if (f === preferences.faction) return !card.reserve;
      return isWeather(card) || index < forecasts.length + 9;
    });
    return { ...card, decks, reserve: !decks[preferences.faction] };
  });
}
function loadLibrary() {
  const savedList = read(key);
  if (savedList) {
    try {
      return restore(savedList, true);
    } catch {}
  }
  return restore([...forecasts, ...originals], false);
}
export let library = loadLibrary();

export function roster() {
  const f = preferences.faction;
  return library.concat(
    specials[f].map((card) => ({
      ...card,
      reserve: !profiles[f].slots[card.slot],
    })),
  );
}
export function saveList(list) {
  try {
    library = restore(list, false);
  } catch (e) {
    alert(e.message);
    return false;
  }
  write(key, library);
  return true;
}
export function toggleCard(id) {
  const f = preferences.faction;
  if (id >= library.length) {
    const slot = id - library.length;
    profiles[f].slots[slot] = !profiles[f].slots[slot];
    savePreferences();
    return;
  }
  const card = library[id];
  const decks = card.decks.slice();
  decks[f] = !!card.reserve;
  library = library.slice();
  library[id] = { ...card, decks, reserve: !decks[f] };
  write(key, library);
}
export function savePreferences() {
  const { faction: f, leaderIndex: l } = preferences;
  profiles[f].leader = l;
  write('table-v2', { f, l, profiles });
}
export function changeFaction(f) {
  if (!factions[f] || f === preferences.faction) return;
  preferences.faction = f;
  preferences.leaderIndex = profiles[f].leader;
  library = library.map((card) => ({ ...card, reserve: !card.decks[f] }));
  write(key, library);
  savePreferences();
}
