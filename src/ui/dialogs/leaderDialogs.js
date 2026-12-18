import { pic } from '../cards/presentation.js';
import { popup, closePopup } from './modal.js';
import { $, $$, esc } from '../../browser/dom.js';
import { leaders, allowedLeader } from '../../game/catalog.js';
import { factions, sideFaction } from '../../game/factions.js';
import { leaderAvailable, playerName } from '../../game/match.js';

const portraitOf = (c) =>
  '<span class="leaderArt" style="background-image:' + pic(c) + '"></span>';

export function chooseLeader(faction, chosen, select) {
  const options = leaders
    .map((c, i) => ({ c, i }))
    .filter(({ i }) => allowedLeader(i, faction))
    .sort((a, b) => b.i - a.i)
    .map(
      ({ c, i }) =>
        '<button data-captain="' +
        i +
        '" aria-pressed="' +
        (i === chosen) +
        '">' +
        portraitOf(c) +
        '<span><b>' +
        c.name +
        '</b><small>' +
        'Раз за партию' +
        '</small><span>' +
        esc(c.description) +
        '</span><small>' +
        esc(c.q) +
        '</small></span></button>',
    )
    .join('');
  popup(
    'Выбор лидера',
    '<p>У каждого лидера своя сборка. Изменения сохраняются автоматически.</p><div class="leaderList">' +
      options +
      '</div>',
  );
  $('#modal').className = 'leaderPicker';

  $$('[data-captain]').forEach(
    (btn) =>
      (btn.onclick = () => {
        select(+btn.dataset.captain);
        closePopup();
      }),
  );
}
export function commander(match, s, activate) {
  const { captains, actor, cover, ended, passed, turn, command } = match;
  const c = captains[s],
    own = s === actor,
    can =
      own &&
      !match.pending &&
      !cover &&
      !ended &&
      !passed[s] &&
      turn === s &&
      leaderAvailable(match, s);
  const clan = factions[sideFaction(match, s)];
  const state = command[s]
    ? 'Умение уже использовано.'
    : !own
      ? 'Раз за партию.'
      : turn !== s
        ? 'Дождитесь своего хода.'
        : !can
          ? 'Подходящей карты в колоде нет.'
          : 'Займёт ход. Карты останутся в руке.';
  popup(
    'Лидер · ' + playerName(match, s),
    '<div class="leaderDetail">' +
      portraitOf(c) +
      '<h3>' +
      c.name +
      ' · ' +
      c.skill +
      '</h3><p>' +
      c.description +
      '</p><p>' +
      esc(c.q) +
      '</p><p>' +
      clan.name +
      ' · ' +
      clan.rule +
      '</p><p>' +
      state +
      '</p>' +
      (can ? '<button id="activateLeader" class="gold">' + 'Применить умение' + '</button>' : '') +
      '</div>',
  );
  if (can)
    $('#activateLeader').onclick = () => {
      closePopup();
      activate();
    };
}
