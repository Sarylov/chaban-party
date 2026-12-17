import { popup, closePopup } from './modal.js';
import { $, $$ } from '../../browser/dom.js';
import { leaders, allowedLeader } from '../../game/catalog.js';
import { factions, sideFaction } from '../../game/factions.js';
import { leaderAvailable, playerName } from '../../game/match.js';

const portraitOf = (c) =>
  '<span class="leaderArt" style="background-image:var(--p' + c.portrait + ')"></span>';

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
        (c.passive ? 'Пассивно' : 'Раз за партию') +
        '</small><span>' +
        c.description +
        '</span></span></button>',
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
  const { bonus, leaderBonus, initiative } = match.scores[s];
  const state =
    c.passive && !c.extraCard
      ? 'Постоянный бонус лидера в этом раунде +' + leaderBonus
      : c.passive
        ? 'Пассивное умение сработало при раздаче.'
        : command[s]
          ? 'Умение уже использовано в этой партии.'
          : !own
            ? 'Соперник ещё может применить умение.'
            : turn !== s
              ? 'Дождитесь своего хода.'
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
      clan.name +
      ' · +' +
      (bonus - leaderBonus - initiative) +
      '. ' +
      clan.rule +
      (initiative ? ' Первый ход даёт ещё +2.' : '') +
      '</p><p>' +
      state +
      '</p>' +
      (can ? '<button id="activateLeader" class="gold">' + 'Усилить ряд' + '</button>' : '') +
      '</div>',
  );
  if (can)
    $('#activateLeader').onclick = () => {
      closePopup();
      activate();
    };
}
