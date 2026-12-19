import { $$, esc } from '../../browser/dom.js';
import { globalPower } from '../../game/factions.js';
import { targets } from '../../game/effects.js';
import { isSpecial, rows } from '../../game/catalog.js';
import { popup, closePopup } from './modal.js';
import { galleryCard } from '../cards/presentation.js';
import { orderedHand } from '../cards/hand.js';

function buttons(title, labels, choose, locked = false) {
  popup(
    title,
    '<div class="choice">' +
      labels.map((label) => '<button class="outline">' + esc(label) + '</button>').join('') +
      '</div>',
    locked,
  );
  $$('.choice button').forEach(
    (btn, i) =>
      (btn.onclick = () => {
        closePopup();
        choose(i);
      }),
  );
}
export function chooseFirst(game, dispatch) {
  if (game.chooser !== game.actor) return;
  buttons(
    'Скоя’таэли · Кто ходит первым?',
    ['Я', 'Соперник'],
    (i) => dispatch({ type: 'first', side: game.actor, first: i ? 1 - game.actor : game.actor }),
    true,
  );
}

function gallery(game, title, ids, choose) {
  popup(
    title,
    '<div class="gallery">' +
      ids.map((i) => galleryCard(game.scores[game.actor].forms[i] ?? game.cards[i], i)).join('') +
      '</div>',
    false,
    true,
  );
  for (const btn of $$('#modal .galleryCard')) {
    btn.onclick = () => {
      closePopup();
      choose?.(Number(btn.dataset.id));
    };
  }
}

export function showPeek(game) {
  gallery(game, 'Карты в руке соперника', game.peek.ids);
}

function exchange(game, action, send, discard = []) {
  if (discard.length === 2) {
    gallery(
      game,
      'Возьмите карту из колоды',
      targets(game, action.side, 'CP_BIN2_PICK1'),
      (target) => send({ ...action, discard, target }),
    );
    return;
  }
  const hand = orderedHand(game).filter((id) => !discard.includes(id));
  gallery(game, 'Выберите карту для сброса · ' + (discard.length + 1) + ' из 2', hand, (id) =>
    exchange(game, action, send, [...discard, id]),
  );
}

// Собираем весь ход до отправки ведущему. Отмена не тратит карту или способность.
export function chooseAction(game, action, send, used = []) {
  const { id, side, type, row } = action;
  const c = type === 'leader' ? game.captains[side] : game.cards[id];
  const { effect } = c;
  if (effect === 'CP_BIN2_PICK1') return exchange(game, action, send);
  if (effect === 'MEDIC' && globalPower(game, 'EFFECT_RANDOM_RESSURECT')) return send(action);
  if (
    row === undefined &&
    (effect === 'AGILE' || (['MUSHROOM', 'HORN'].includes(effect) && isSpecial(c)))
  ) {
    return buttons(c.name + ' · Выберите ряд', rows.slice(0, effect === 'AGILE' ? 2 : 3), (r) =>
      send({ ...action, row: r }),
    );
  }
  let choices = targets(game, side, effect).filter((i) => !used.includes(i));
  if (effect === 'UNSUMMON' && row !== undefined)
    choices = choices.filter((i) => game.scores[side].groups[row].includes(i));
  if (effect === 'UNSUMMON' && !choices.length) {
    popup(c.name, '<p>Выберите ряд с дружественным отрядом. Героя вернуть в руку нельзя.</p>');
    return;
  }
  if (!choices.length) return send(action);
  if (type === 'leader' && choices.length === 1) return send({ ...action, target: choices[0] });
  const title =
    {
      MEDIC: 'Кого вернуть из отбоя?',
      UNSUMMON: 'Кого вернуть в руку?',
      CP_RESURECT_CARD: 'Верните карту из своего сброса',
      CP_RESURECT_FROM_ENEMY: 'Возьмите карту из сброса соперника',
    }[effect] ?? 'Выберите погоду';
  gallery(game, title, choices, (target) => {
    if (effect !== 'MEDIC') return send({ ...action, target });
    chooseAction(
      game,
      { type: 'play', side, id: target },
      ({ target: next, row, revive }) =>
        send({ ...action, target, revive: { target: next, row, revive } }),
      [...used, target],
    );
  });
}
