import { allowedLeader } from '../game/catalog.js';
import { factions } from '../game/factions.js';
import { deckIssue, pool, starter } from '../game/roster.js';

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
const key = 'party-redux-404-v1';
let settings = read(key) ?? {};
const initial = settings.faction ?? read('party-decks-v3')?.faction;
const faction = Number.isInteger(initial) && factions[initial] ? initial : 0;
function chosen(f) {
  const id = settings.selected?.[f];
  return allowedLeader(id, f) ? id : 5 + f;
}
export const preferences = { faction, leaderIndex: chosen(faction) };

// Стабильные ссылки позволяют React пропустить неизменившиеся карты.
const reserves = new Map();
const defaults = new Map();
function initialKeys(f, id) {
  if (!defaults.has(id))
    defaults.set(
      id,
      starter(f, id).map((c) => c.key),
    );
  return defaults.get(id);
}
function saved(id) {
  const keys = settings.decks?.[id];
  return Array.isArray(keys) ? keys : null;
}
function validCustom(f, id) {
  const keys = saved(id);
  if (!keys || !allowedLeader(id, f)) return false;
  const cards = new Set(keys);
  if (initialKeys(f, id).length === cards.size && initialKeys(f, id).every((k) => cards.has(k)))
    return false;
  return !deckIssue(pool(f).filter((c) => cards.has(c.key)));
}
function activeKeys() {
  const { faction: f, leaderIndex: id } = preferences;
  return saved(id) ?? initialKeys(f, id);
}

export function roster() {
  const active = new Set(activeKeys());
  return pool(preferences.faction).map((card) => {
    if (active.has(card.key)) return card;
    if (!reserves.has(card)) reserves.set(card, { ...card, reserve: true });
    return reserves.get(card);
  });
}

// Старая вкладка обновляет только свою сборку и выбор в текущей фракции.
function refresh() {
  settings = read(key) ?? settings;
}
function save(keys) {
  const { faction: f, leaderIndex: id } = preferences;
  const selected = factions.map((_, i) => (i === f ? id : chosen(i)));
  settings = { ...settings, faction: f, selected };
  if (keys) {
    settings.decks = { ...settings.decks, [id]: keys };
    if (validCustom(f, id)) settings.lastCustom = { ...settings.lastCustom, [f]: id };
  }
  write(key, settings);
}

export function toggleCard(index) {
  refresh();
  const cards = new Set(activeKeys());
  const card = pool(preferences.faction)[index];
  if (cards.has(card.key)) cards.delete(card.key);
  else cards.add(card.key);
  save([...cards]);
}
export function resetDeck() {
  refresh();
  const { faction: f, leaderIndex: id } = preferences;
  save(initialKeys(f, id));
}
export function changeLeader(id) {
  refresh();
  const { faction: f, leaderIndex: previous } = preferences;
  if (!allowedLeader(id, f) || id === previous) return;
  preferences.leaderIndex = id;
  // Копируем состав только при первом выборе. Свои правки лидера всегда важнее.
  const source = [previous, settings.lastCustom?.[f]].find((i) => validCustom(f, i));
  save(!saved(id) && source != null ? saved(source).slice() : undefined);
}
export function changeFaction(f) {
  if (!factions[f] || f === preferences.faction) return;
  refresh();
  preferences.faction = f;
  preferences.leaderIndex = chosen(f);
  save();
}
export function onDeckChange(render) {
  window.addEventListener('storage', (event) => {
    if (event.key !== key) return;
    const before = activeKeys();
    refresh();
    const after = activeKeys();
    if (before.length !== after.length || before.some((k, i) => k !== after[i])) render();
  });
}
