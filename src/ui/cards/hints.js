import { $, esc } from '../../browser/dom.js';
import { isSpecial, describe, rows } from '../../game/catalog.js';
import { skillIcon } from './presentation.js';

function hideHint() {
  $('#cardHint').hidden = true;
}
function showHint(btn, c) {
  if (
    !btn ||
    !btn.isConnected ||
    !c ||
    $('#modal').open ||
    document.body.classList.contains('dragging')
  )
    return;
  const hint = $('#cardHint');
  hint.innerHTML =
    '<strong>' +
    esc(c.name) +
    '</strong> · ' +
    (isSpecial(c) ? 'Особая карта' : rows[c.r]) +
    '<b>' +
    skillIcon(c) +
    esc(c.title) +
    '</b>' +
    esc(describe(c));
  hint.hidden = false;
  const rect = btn.getBoundingClientRect(),
    left = rect.left + rect.width / 2 - hint.offsetWidth / 2;
  hint.style.left = Math.max(8, Math.min(innerWidth - hint.offsetWidth - 8, left)) + 'px';
  hint.style.top = Math.max(6, rect.top - hint.offsetHeight - 14) + 'px';
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') hideHint();
});
window.addEventListener('scroll', hideHint, true);
window.addEventListener('resize', hideHint);

export { showHint, hideHint };
