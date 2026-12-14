import { $ } from '../../browser/dom.js';
import { hideHint } from '../cards/hints.js';

let cleanup = null;
export function mountDialog(onClose) {
  cleanup = onClose;
}
function dispose() {
  const fn = cleanup;
  cleanup = null;
  fn?.();
}
$('#modal').addEventListener('close', (event) => {
  if (!event.target.open) dispose();
});
function closePopup() {
  $('#modal').close();
  dispose();
}
function popup(title, body, locked = false, wide = false) {
  dispose();
  hideHint();
  const m = $('#modal');
  m.className = wide ? 'wide' : '';
  m.innerHTML =
    '<div class="head"><h2>' +
    title +
    '</h2>' +
    (!locked ? '<button id="close" aria-label="Закрыть">×</button>' : '') +
    '</div><div class="content">' +
    body +
    '</div>';
  m.oncancel = (e) => {
    if (locked) e.preventDefault();
  };
  m.onclick = (e) => {
    if (!locked && e.target === m) closePopup();
  };
  if (!locked) $('#close').onclick = closePopup;
  if (!m.open) m.showModal();
  m.scrollTop = 0;
}

export { closePopup, popup };
