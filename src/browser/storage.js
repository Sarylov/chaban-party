import { allowedLeader } from '../game/catalog.js';
import { factions } from '../game/factions.js';
import { pool, starter } from '../game/roster.js';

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
const settings = read('party-redux-404-v1') ?? {};
const old = read('party-decks-v3') ?? {};
const initial = settings.faction ?? old.faction;
const faction = Number.isInteger(initial) && factions[initial] ? initial : 0;
const selected = factions.map((_, f) => {
  const id = settings.selected?.[f];
  return allowedLeader(id, f) ? id : 5 + f;
});
export const preferences = { faction, leaderIndex: selected[faction] };
const profiles = new Map();

export function roster() {
  const { faction: f, leaderIndex: id } = preferences;
  if (!profiles.has(id)) {
    const saved = settings.decks?.[id];
    profiles.set(id, new Set(Array.isArray(saved) ? saved : starter(f, id).map((c) => c.key)));
  }
  const active = profiles.get(id);
  return pool(f).map((card) => ({ ...card, reserve: !active.has(card.key) }));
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
  write('party-redux-404-v1', { faction: f, selected, decks });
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
