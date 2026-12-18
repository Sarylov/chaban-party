import { $, $$ } from './dom.js';

// Снимок видимых карточек перед обновлением разметки.
const quietMotion = matchMedia('(prefers-reduced-motion: reduce)');
let dropStart = null;
function animateUI(el, frames, duration = 210) {
  if (!quietMotion.matches && el?.animate)
    el.animate(frames, { duration, easing: 'cubic-bezier(.2,.72,.24,1)' });
}
function cardRects(query, key) {
  const result = new Map();
  if (!quietMotion.matches)
    for (const el of $$(query)) {
      const r = el.getBoundingClientRect();
      if (r.width && r.bottom > 0 && r.top < innerHeight) result.set(key(el), r);
    }
  return result;
}
function returnCard(el, from, ms = 200, to = null) {
  if (!from || !el || quietMotion.matches) return;
  to ??= el.getBoundingClientRect();
  if (!to.width || !to.height) return;
  const x = from.left + from.width / 2 - to.left - to.width / 2,
    y = from.top + from.height / 2 - to.top - to.height / 2;
  if (Math.abs(x) + Math.abs(y) + Math.abs(from.width - to.width) < 1) return;
  animateUI(
    el,
    [
      {
        translate: x + 'px ' + y + 'px',
        scale: from.width / to.width + ' ' + from.height / to.height,
      },
      { translate: '0px 0px', scale: '1' },
    ],
    ms,
  );
}
// Видимость отслеживает браузер. На прокрутке не вызываем setState.
const visibleTiles = new Set();
const observer = new IntersectionObserver((entries) => {
  for (const { isIntersecting, target } of entries) {
    if (isIntersecting && target.isConnected) visibleTiles.add(target);
    else visibleTiles.delete(target);
  }
});
export function watchTile(el) {
  observer.observe(el);
  return () => {
    observer.unobserve(el);
    visibleTiles.delete(el);
  };
}
function deckRects() {
  const before = new Map();
  if (!quietMotion.matches)
    for (const el of visibleTiles) before.set(el.dataset.toggle, [el, el.getBoundingClientRect()]);
  return before;
}
function arrangeDeck(old, id) {
  const moved = $('[data-toggle="' + id + '"]');
  moved?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  if (quietMotion.matches) return;
  const shifts = [];
  for (const [el, rect] of old.values()) {
    if (!el.isConnected) continue;
    const to = el.getBoundingClientRect();
    if (Math.abs(rect.top - to.top) < rect.height * 1.3) shifts.push([el, rect, to]);
  }
  for (const [el, rect, to] of shifts) returnCard(el.querySelector('.fullcard'), rect, 210, to);
  const from = dropStart || old.get(String(id))?.[1];
  if (!from || !moved) return;
  // Перелёт поверх границ двух прокручиваемых колонок.
  const fly = moved.cloneNode(true),
    r = moved.getBoundingClientRect();
  fly.removeAttribute('data-toggle');
  fly.className = 'movingTile';
  fly.inert = true;
  Object.assign(fly.style, {
    top: r.top + 'px',
    left: r.left + 'px',
    width: r.width + 'px',
    height: r.height + 'px',
  });
  $('#lobby').append(fly);
  returnCard(fly, from, 240);
  const path = fly.getAnimations()[0];
  if (!path) {
    fly.remove();
    return;
  }
  moved.style.opacity = '0';
  moved.parentElement.style.zIndex = '2';
  const finish = () => {
    moved.onpointerdown = null;
    path.onfinish = path.oncancel = null;
    fly.remove();
    moved.style.opacity = '';
    moved.parentElement.style.zIndex = '';
  };
  moved.onpointerdown = finish;
  path.onfinish = path.oncancel = finish;
}
const scoreQuery = '.total,.laneScore,.handCount,.state';
const boardKey = (el) => el.dataset.side + '/' + el.dataset.id;
function boardRects() {
  if (quietMotion.matches || !$('#board .team')) return null;
  return {
    hand: cardRects('.handcard', (el) => el.dataset.id),
    units: cardRects('.unit', boardKey),
    scores: $$(scoreQuery).map((el) => el.textContent),
    side: $('.station.bottom .leader')?.dataset.leader,
  };
}
function settleBoard(old, actor, cover) {
  if (!old || old.side !== String(actor) || cover || quietMotion.matches) return;
  for (const el of $$('.handcard')) returnCard(el, old.hand.get(el.dataset.id));
  for (const el of $$('.unit')) {
    const r = old.units.get(boardKey(el));
    if (r) returnCard(el, r);
    else if (el.dataset.side === String(actor))
      returnCard(el, dropStart || old.hand.get(el.dataset.id), 260);
    else
      animateUI(
        el,
        [
          { opacity: 0.15, translate: '0 -12px', scale: '.9' },
          { opacity: 1, translate: '0 0', scale: '1' },
        ],
        240,
      );
  }
  $$(scoreQuery).forEach((el, i) => {
    if (el.textContent !== old.scores[i])
      animateUI(
        el,
        [
          { opacity: 0.56, scale: '.95' },
          { opacity: 1, scale: '1.08', offset: 0.45 },
          { scale: '1' },
        ],
        250,
      );
  });
}

export { quietMotion, deckRects, arrangeDeck, boardRects, settleBoard, returnCard };
export function setDropStart(rect) {
  dropStart = rect;
}
