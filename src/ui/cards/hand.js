import { isSpecial, isWeather } from '../../game/catalog.js';

function priority(card) {
  if (card.effect === 'UNSUMMON') return 0;
  if (card.effect === 'SPY') return 1;
  if (isWeather(card)) return 2;
  return isSpecial(card) ? 4 : 3;
}

// Внутри группы сохраняем порядок раздачи. Исходные позиции нужны для замены карт.
const orders = new WeakMap();
export function orderedHand({ hands, cards, actor }) {
  const hand = hands[actor];
  if (!orders.has(hand)) {
    const sorted = hand.slice().sort((a, b) => priority(cards[a]) - priority(cards[b]));
    orders.set(hand, sorted);
  }
  return orders.get(hand);
}
