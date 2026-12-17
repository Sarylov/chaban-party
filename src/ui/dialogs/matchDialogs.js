import { $, $$, esc } from '../../browser/dom.js';
import { popup, closePopup } from './modal.js';
import { portrait, galleryCard } from '../cards/presentation.js';
import { matchOver, playerName } from '../../game/match.js';

export function inspectDeck(match, s) {
  const { grave, drawPiles, cards } = match;
  const pile = grave[s];
  const note =
    '<p>В колоде осталось карт — ' +
    drawPiles[s].length +
    ' из ' +
    match.deckSizes[s] +
    '.</p><h3>Отбой · ' +
    pile.length +
    '</h3>';
  const list = pile.length
    ? '<div class="gallery">' + pile.map((i) => galleryCard(cards[i], i)).join('') + '</div>'
    : '<p>Здесь появятся карты из завершённых раундов.</p>';
  popup('Колода · ' + playerName(match, s), note + list, false, !!pile.length);
  $$('.galleryCard').forEach(
    (button) =>
      (button.onclick = () => {
        popup(
          'Отбой · ' + playerName(match, s),
          '<div class="single">' +
            portrait(cards[button.dataset.id]) +
            '</div><div class="tools"><button id="backPile" class="outline">К колоде</button></div>',
        );
        $('#backPile').onclick = () => inspectDeck(match, s);
      }),
  );
}

export function historyView(log) {
  popup(
    'История ходов',
    log.length
      ? log
          .map(
            ([r, s, t, v]) =>
              '<div class="entry"><small>' +
              r +
              '</small><span>' +
              s +
              '</span><b>' +
              esc(t) +
              '</b><span>' +
              v +
              '</span></div>',
          )
          .join('')
      : 'Здесь появятся сыгранные карты и счёт после каждого хода.',
  );
}

export function showResults(match, enterLobby, proceed) {
  const { results, wins, round, local } = match;
  const name = (s) => playerName(match, s);
  const [x, y] = results.at(-1);
  function scoreTable() {
    return (
      '<table class="results"><tr><th>Раунд</th><th>' +
      name(0) +
      '</th><th>' +
      name(1) +
      '</th></tr>' +
      results
        .map(
          ([a, b], i) =>
            '<tr><td>' +
            (i + 1) +
            '</td><td class="' +
            (a >= b ? 'best' : '') +
            '">' +
            a +
            '</td><td class="' +
            (b >= a ? 'best' : '') +
            '">' +
            b +
            '</td></tr>',
        )
        .join('') +
      '</table>'
    );
  }

  const over = matchOver(match),
    win =
      (over
        ? Math.sign(wins[0] - wins[1])
        : match.winner == null
          ? 0
          : match.winner === 0
            ? 1
            : -1) * (match.online && match.actor === 1 ? -1 : 1);
  const result = !win
    ? 'Ничья'
    : local
      ? name(win > 0 ? 0 : 1) + ' побеждает'
      : win > 0
        ? 'Вы победили'
        : match.online
          ? 'Победил соперник'
          : 'Победил трактирщик';
  const title = over ? 'Итог партии' : 'Раунд ' + round + ' завершён';
  popup(
    title,
    '<div class="summary"><h2>' +
      result +
      '</h2>' +
      scoreTable() +
      '<p>Победы в раундах &nbsp; ' +
      wins.join(' ∶ ') +
      '</p>' +
      (!over && match.winner == null ? '<p>Оба получают по победе.</p>' : '') +
      '<button class="gold" id="next">' +
      (over ? 'Сыграть ещё' : 'Следующий раунд') +
      '</button><button id="backDeck" class="outline">К колоде</button></div>',
    true,
  );
  $('#backDeck').onclick = enterLobby;

  $('#next').onclick = () => {
    if (!match.online) closePopup();
    else {
      $('#next').disabled = true;
      $('#next').textContent = 'Ждём соперника…';
    }
    proceed();
  };
}
export function showCover(match, reveal) {
  popup(
    'Смена игрока',
    '<div class="summary"><h2>' +
      playerName(match, match.turn) +
      '</h2><p>Передайте устройство следующему игроку.</p><button class="gold" id="reveal">Открыть руку</button></div>',
    true,
  );

  $('#reveal').onclick = () => {
    closePopup();
    reveal();
  };
}
