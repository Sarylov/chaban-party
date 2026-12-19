import test from 'node:test';
import assert from 'node:assert/strict';
import { byNumber } from '../src/game/catalog.js';
import { orderedHand } from '../src/ui/cards/hand.js';

test('Рука — чучела, шпионы, погода, отряды и остальные особые карты', () => {
  const cards = [25, 7, 6, 213, 0, 105, 12, 3, 0, 29, 1].map((id) => byNumber.get(id));
  const dealt = Object.freeze([9, 8, 3, 6, 2, 0, 1, 5, 4, 7, 10]);
  const game = { hands: [[null], dealt], cards, actor: 1 };
  assert.deepEqual(orderedHand(game), [8, 4, 3, 5, 2, 7, 6, 1, 9, 0, 10]);
});
