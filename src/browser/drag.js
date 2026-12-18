import { $, $$ } from './dom.js';
import { returnCard, setDropStart } from './motion.js';
import { acceptsCard } from '../game/match.js';

// Pointer capture keeps a drag active when the cursor leaves the card.
export function enableDrag({ getMatch, moveCard, act, hideHint }) {
  let drag = null,
    suppressClick = false;
  const selector = '#hand .handcard, .gridCards [data-toggle]';
  const playable = (id) => {
    const m = getMatch();
    return (
      m &&
      !m.ended &&
      !m.pending &&
      !m.cover &&
      m.turn === m.actor &&
      !m.passed[m.turn] &&
      m.hands[m.actor].includes(id)
    );
  };

  document.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0 || drag) return;
    suppressClick = false;
    const source = e.target.closest(selector);
    if (!source || $('#modal').open) return;
    const deck = source.hasAttribute('data-toggle');
    if (deck && e.pointerType === 'touch') return;
    const id = Number(deck ? source.dataset.toggle : source.dataset.id);
    const match = getMatch();
    if (deck ? match : !playable(id)) return;
    const targets = deck
      ? $$(source.closest('#bank') ? '#activeDeck' : '#bank')
      : $$('#board .lane').filter((el) =>
          acceptsCard(match.cards[id], +el.dataset.side, +el.dataset.row, match.actor),
        );
    if (!targets.length) return;
    source.setPointerCapture(e.pointerId);
    drag = {
      source,
      targets,
      deck,
      id,
      pointer: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      side: match?.actor,
    };
  });
  document.addEventListener('dragstart', (e) => {
    if (e.target.closest(selector)) e.preventDefault();
  });
  function lift(d) {
    const rect = d.source.getBoundingClientRect();
    const ghost = (d.ghost = d.source.cloneNode(true));
    ghost.removeAttribute('title');
    ghost.removeAttribute('data-toggle');
    ghost.removeAttribute('data-id');
    ghost.classList.remove('chosen', 'handcard');
    ghost.classList.add('floating-card');
    ghost.inert = true;
    ghost.setAttribute('aria-hidden', 'true');
    ghost.style.width = rect.width + 'px';
    ghost.style.height = rect.height + 'px';
    ghost.style.setProperty('--cloth', getComputedStyle(d.source).getPropertyValue('--cloth'));
    document.body.append(ghost);
    hideHint();
    d.source.classList.add('drag-origin');
    d.targets.forEach((el) => el.classList.add('drop-here'));
    document.body.classList.add('dragging');
    suppressClick = true;
  }
  function over(d, e) {
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    return (
      hit &&
      d.targets.find(
        (el) =>
          el.contains(hit) ||
          (d.deck && hit.closest('.pool') === el.closest('.pool') && !hit.closest('.hint')),
      )
    );
  }
  function release(e, commit = false) {
    const d = drag;
    if (!d || (e && e.pointerId !== d.pointer)) return;
    drag = null;
    const valid =
      commit &&
      d.ghost &&
      d.source.isConnected &&
      d.targets.every((el) => el.isConnected) &&
      !$('#modal').open &&
      over(d, e);
    if (d.source.hasPointerCapture(d.pointer)) d.source.releasePointerCapture(d.pointer);
    if (!d.ghost) return;
    const dropRect = d.ghost.getBoundingClientRect();
    d.ghost.remove();

    d.source.classList.remove('drag-origin');
    d.targets.forEach((el) => el.classList.remove('drop-here', 'drop-hot'));
    document.body.classList.remove('dragging');
    if (!valid) {
      returnCard(d.source, dropRect);
      return;
    }
    setDropStart(dropRect);
    try {
      if (d.deck && !getMatch()) {
        moveCard(d.id);
      } else if (!d.deck && getMatch()?.actor === d.side && playable(d.id)) {
        act(d.id, +valid.dataset.row);
      }
    } finally {
      setDropStart(null);
    }
  }
  document.addEventListener('pointermove', (e) => {
    const d = drag;
    if (!d || d.pointer !== e.pointerId) return;
    if (!d.source.isConnected || !d.targets.every((el) => el.isConnected) || e.buttons === 0)
      return release(e);
    if (!d.ghost) {
      const dx = e.clientX - d.x,
        dy = e.clientY - d.y;
      if (Math.hypot(dx, dy) < (e.pointerType === 'touch' ? 10 : 6)) return;
      if (d.deck && e.pointerType === 'touch' && Math.abs(dx) < Math.abs(dy)) return;
      lift(d);
    }
    const hovered = over(d, e);
    d.ghost.style.translate = e.clientX + 'px ' + e.clientY + 'px';
    if (hovered === d.hovered) return;
    d.hovered = hovered;
    d.targets.forEach((el) => el.classList.toggle('drop-hot', el === hovered));
  });
  document.addEventListener('pointerup', (e) => release(e, true));
  for (const type of ['pointercancel', 'lostpointercapture'])
    document.addEventListener(type, (e) => release(e));
  for (const type of ['blur', 'resize', 'pagehide']) window.addEventListener(type, () => release());
  document.addEventListener(
    'keydown',
    (e) => {
      if (!drag) return;
      if (e.key === 'Escape') {
        suppressClick = true;
        release();
      }
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );
  // Browsers synthesize a click after pointerup, including on cancelled drops.
  document.addEventListener(
    'click',
    (e) => {
      if (!suppressClick || e.detail === 0) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      suppressClick = false;
    },
    true,
  );
}
