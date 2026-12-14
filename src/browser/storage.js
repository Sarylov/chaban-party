import { forecasts, originals, leaders, botLeader, clans } from '../game/catalog.js';
import { validate, completeCollection } from '../game/collection.js';

const key = 'svoikrug-v2';
export let library = [...forecasts, ...originals];
let faction = 0,
  leaderIndex = 0,
  secondLeader = botLeader;
try {
  const saved = localStorage.getItem(key);
  if (saved) library = completeCollection(validate(JSON.parse(saved)), true);
} catch {}
export function saveList(list) {
  try {
    list = validate(list);
  } catch (e) {
    alert(e.message);
    return false;
  }
  return persistList(completeCollection(list));
}
export function persistList(list) {
  library = list;
  try {
    localStorage.setItem(key, JSON.stringify(library));
  } catch {
    alert('Браузер не смог сохранить колоду. Скачайте её, чтобы не потерять изменения.');
  }
  return true;
}

try {
  const opt = JSON.parse(localStorage.getItem('table-v2'));
  if (opt && clans[opt.f] && leaders[opt.l]) {
    faction = opt.f;
    leaderIndex = opt.l;
    if (leaders[opt.second]) secondLeader = opt.second;
  }
} catch {}

export const preferences = { faction, leaderIndex };
let lastSettings;
export function savePreferences() {
  const { faction, leaderIndex } = preferences;
  const next = JSON.stringify({ f: faction, l: leaderIndex, second: secondLeader });
  if (next !== lastSettings)
    try {
      localStorage.setItem('table-v2', next);
      lastSettings = next;
    } catch {}
}
