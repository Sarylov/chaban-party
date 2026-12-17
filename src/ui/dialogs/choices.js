import { $$, esc } from '../../browser/dom.js';
import { targets } from '../../game/effects.js';
import { isSpecial, rows } from '../../game/catalog.js';
import { popup, closePopup } from './modal.js';
import { galleryCard } from '../cards/presentation.js';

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

// Собираем весь ход до отправки ведущему. Отмена не тратит карту или способность.
export function chooseAction(game, action, send, used = []) {
  const { id, side, type, row } = action;
  const c = type === 'leader' ? game.captains[side] : game.cards[id];
  const { effect } = c;
  if (row === undefined && (effect === 'AGILE' || (effect === 'MUSHROOM' && isSpecial(c)))) {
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
  if (!choices.length || (type === 'leader' && choices.length === 1)) return send(action);
  const title =
    effect === 'MEDIC'
      ? 'Кого вернуть из отбоя?'
      : effect === 'UNSUMMON'
        ? 'Кого вернуть в руку?'
        : 'Выберите погоду';
  popup(
    title,
    '<div class="gallery">' +
      choices.map((i) => galleryCard(game.scores[side].forms[i] ?? game.cards[i], i)).join('') +
      '</div>',
    false,
    true,
  );
  $$('.galleryCard').forEach(
    (btn) =>
      (btn.onclick = () => {
        const target = Number(btn.dataset.id);
        closePopup();
        if (effect !== 'MEDIC') return send({ ...action, target });
        chooseAction(
          game,
          { type: 'play', side, id: target },
          ({ target: next, row, revive }) =>
            send({ ...action, target, revive: { target: next, row, revive } }),
          [...used, target],
        );
      }),
  );
}
