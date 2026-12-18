import { pic } from '../cards/presentation.js';
import { popup, closePopup } from './modal.js';
import { $, $$, esc } from '../../browser/dom.js';
import { leaders, allowedLeader } from '../../game/catalog.js';
import { factions, sideFaction, blocked } from '../../game/factions.js';
import { leaderAvailable, playerName } from '../../game/match.js';

const portraitOf = (c) =>
  '<span class="leaderArt" style="background-image:' + pic(c, true) + '"></span>';

export function chooseLeader(faction, chosen, select) {
  const options = leaders
    .map((c, i) => ({ c, i }))
    .filter(({ i }) => allowedLeader(i, faction))
    .sort((a, b) => a.c.id - b.c.id)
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
        esc(c.description) +
        '</span></span></button>',
    )
    .join('');
  popup(
    'Выбор лидера',
    '<p>Новый лидер получит копию вашей готовой сборки фракции. Дальше колоды сохраняются отдельно.</p><div class="leaderList">' +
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
  function status() {
    if (blocked(match, s)) return 'Умение отменено Узурпатором.';
    if (c.passive) return 'Пассивное умение. Срабатывает автоматически.';
    if (command[s]) return 'Умение уже использовано.';
    if (!own) return 'Раз за партию.';
    if (passed[s]) return 'Вы спасовали.';
    if (turn !== s) return 'Дождитесь своего хода.';
    if (!can) {
      if (c.effect.startsWith('CP_RESURECT_')) return 'Сброс пока пуст.';
      if (c.effect === 'CP_BIN2_PICK1') return 'Нужны две карты в руке и одна в колоде.';
      if (c.effect === 'CP_VIEW_3_ENEMY_CARDS') return 'У соперника нет карт в руке.';
      return 'Подходящей карты в колоде нет.';
    }
    return 'Займёт ход. Один раз за партию.';
  }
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
      status() +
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
