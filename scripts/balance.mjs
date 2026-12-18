// node scripts/balance.mjs [партий на пару сборок] [начальное число]
import { leaders } from '../src/game/catalog.js';
import { factions } from '../src/game/factions.js';
import { starter } from '../src/game/roster.js';
import { chooseMove } from '../src/game/bot.js';
import { createMatch, reduceMatch, matchOver } from '../src/game/match.js';

const count = Number(process.argv[2] || 200);
let seed = Number(process.argv[3] || 740121);
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const builds = leaders.map((cap, i) => ({
  i,
  cap,
  f: cap.faction,
  deck: starter(cap.faction, i),
  w: 0,
  l: 0,
  t: 0,
}));
let first = 0,
  second = 0,
  draw = 0;
const pairs = [];
for (const a of builds)
  for (const b of builds) {
    if (a.i >= b.i || a.f === b.f) continue;
    let wins = 0,
      loss = 0;
    for (let i = 0; i < count; i++) {
      const sides = i % 2 ? [a, b] : [b, a];
      let g = createMatch(
        {
          decks: sides.map((x) => x.deck),
          captains: sides.map((x) => x.cap),
          faction: sides.map((x) => x.f),
          online: false,
        },
        random,
      );
      for (let n = 0; !matchOver(g); n++) {
        if (n > 80) throw Error('Затянувшаяся игра');
        g = reduceMatch(g, g.ended ? { type: 'next' } : chooseMove(g, random));
      }
      if (g.wins[0] === g.wins[1]) {
        draw++;
        a.t++;
        b.t++;
        continue;
      }
      const winner = Number(g.wins[1] > g.wins[0]);
      sides[winner].w++;
      sides[1 - winner].l++;
      if (sides[winner] === a) wins++;
      else loss++;
      if (winner) second++;
      else first++;
    }
    pairs.push({ a: a.cap.name, b: b.cap.name, p: (100 * wins) / (wins + loss) });
  }
const rate = (w, l) => ((100 * w) / (w + l)).toFixed(1) + '%';
console.log({ first, second, draw, firstRate: rate(first, second) });
for (const [f, clan] of factions.entries()) {
  const team = builds.filter((x) => x.f === f);
  console.log(
    clan.name,
    rate(
      team.reduce((n, x) => n + x.w, 0),
      team.reduce((n, x) => n + x.l, 0),
    ),
    team.map((x) => x.cap.name + ' ' + rate(x.w, x.l)).join(' / '),
  );
}
console.log(
  'Самая односторонняя пара',
  pairs.sort((a, b) => Math.abs(b.p - 50) - Math.abs(a.p - 50))[0],
);
