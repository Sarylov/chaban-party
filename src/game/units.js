import { north } from './redux/north.js';
import { nilfgaard } from './redux/nilfgaard.js';
import { scoia } from './redux/scoia.js';
import { monsters } from './redux/monsters.js';
import { skellige } from './redux/skellige.js';
export { neutral } from './redux/neutral.js';

// Порядок фракций используется в сохранениях и сетевой игре.
export const clans = [north, nilfgaard, scoia, monsters, skellige];
