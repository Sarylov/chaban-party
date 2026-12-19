import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { useLayoutEffect, useRef } from 'react';

import { $ } from '../../browser/dom.js';
import { Face, Icon } from '../cards/Card.jsx';
import { describe, isSpecial } from '../../game/catalog.js';
import { skillIcons } from '../cards/presentation.js';
import { useCardTrack } from './useCardTrack.js';
import { hideHint } from '../cards/hints.js';
import { mountDialog } from '../dialogs/modal.js';

let viewerRoot = null;

function closeViewerRoot() {
  if (!viewerRoot) return;
  const root = viewerRoot;
  viewerRoot = null;
  root.unmount();
}

export function openViewer(props) {
  const dialog = $('#modal');
  if (!viewerRoot) {
    hideHint();
    dialog.onclick = dialog.oncancel = null;
    dialog.replaceChildren();
    dialog.className = 'viewer';
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    viewerRoot = createRoot(dialog);
    mountDialog(closeViewerRoot);
  }

  flushSync(() => viewerRoot.render(<HandViewer {...props} />));
}
function HandViewer({ cards, list, start, change, remaining, leave, replace, play }) {
  const { ref, controller, index, dragging } = useCardTrack(start, list.length);
  // После замены новая карта может оказаться в другой группе.
  useLayoutEffect(() => {
    const track = controller.current;
    if (track && track.selectedScrollSnap() !== start) track.scrollTo(start);
  }, [controller, list, start]);
  const actions = useRef(null);
  useLayoutEffect(() => {
    actions.current = { leave, replace, play };
  });
  useLayoutEffect(() => {
    const dialog = $('#modal'),
      api = controller.current;
    let sum = 0,
      lastWheel = 0,
      lastStep = -Infinity;
    function cancel(e) {
      e.preventDefault();
      actions.current.leave(api?.selectedScrollSnap() ?? start);
    }
    function key(e) {
      if (!api || dragging.current || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
      if (change && (e.key === 'Enter' || e.code === 'Space' || e.key === ' ')) {
        if (e.target.closest('#prev,#forward,#done,#closeViewer')) return;
        e.preventDefault();
        if (!e.repeat) actions.current.replace(api.selectedScrollSnap());
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        e.key === 'ArrowLeft' ? api.scrollPrev() : api.scrollNext();
      }
    }
    function wheel(e) {
      if (!api || e.ctrlKey || e.metaKey || e.altKey || dragging.current) return;
      if (dialog.scrollHeight > dialog.clientHeight + 1 && !e.target.closest('.carrow')) return;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (!delta) return;
      e.preventDefault();
      const now = e.timeStamp;
      if (now - lastWheel > 150 || Math.sign(delta) !== Math.sign(sum)) sum = 0;
      lastWheel = now;
      sum += delta * (e.deltaMode ? 40 : 1);
      if (Math.abs(sum) < 36 || now - lastStep < 65) return;
      lastStep = now;
      sum > 0 ? api.scrollNext() : api.scrollPrev();
      sum = 0;
    }
    dialog.addEventListener('cancel', cancel);
    document.addEventListener('keydown', key);
    dialog.addEventListener('wheel', wheel, { passive: false });
    return () => {
      dialog.removeEventListener('cancel', cancel);
      document.removeEventListener('keydown', key);
      dialog.removeEventListener('wheel', wheel);
    };
  }, [controller, change, dragging, start]);
  const current = () => controller.current?.selectedScrollSnap() ?? index;
  function press(i) {
    const api = controller.current;
    if (!api || dragging.current) return;
    if (i !== current()) api.scrollTo(i);
    else if (change) replace(i);
    else leave(i);
  }
  return (
    <div
      className="content"
      onClick={(e) => {
        if (
          !change &&
          !dragging.current &&
          !e.target.closest('button,.skillbar,.cardTrack,.titlebar')
        )
          leave(current());
      }}
    >
      <div className="titlebar">
        {change ? 'Замен осталось · ' + remaining : 'Карты в руке'}
        <button
          id="closeViewer"
          title="Закрыть (Esc)"
          aria-label="Закрыть"
          onClick={() => leave(current())}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M5 5l14 14M19 5 5 19" />
          </svg>
        </button>
      </div>
      <div
        className="carrow"
        ref={ref}
        role="group"
        aria-label="Листайте свайпом, колёсиком или стрелками"
      >
        <div className="cardTrack">
          {list.map((id, i) => (
            <div key={i} className="cardSlot">
              <button
                className={'spot s' + Math.min(3, Math.abs(i - index))}
                data-offset={i - index}
                data-card={id}
                aria-current={i === index ? 'true' : undefined}
                tabIndex={i === index ? 0 : -1}
                aria-label={cards[id].name + ', ' + (i + 1) + ' из ' + list.length}
                onClick={() => press(i)}
              >
                <Face key={id} card={cards[id]} />
                <i className="edgeGlow" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </div>
      <div className="skillbar" aria-live="polite">
        {list.map((id, i) => {
          const c = cards[id];
          return (
            <div key={id} className="cardRule" aria-hidden={i !== index}>
              <b>
                {(isSpecial(c) || skillIcons[c.effect]) && (
                  <Icon id={isSpecial(c) ? c.symbol : skillIcons[c.effect]} />
                )}
                {c.title}
              </b>
              {describe(c)}
            </div>
          );
        })}
      </div>
      <div className="carouselbuttons">
        <button
          id="prev"
          aria-label="Предыдущая карта"
          disabled={!index}
          onClick={() => controller.current?.scrollPrev()}
        >
          ‹
        </button>
        {change ? (
          <>
            <button id="choose" onClick={() => replace(current())}>
              Заменить карту <kbd>Пробел</kbd>
              <kbd>Enter</kbd>
            </button>
            <button id="done" onClick={() => leave(current())}>
              Готово <kbd>Esc</kbd>
            </button>
          </>
        ) : (
          play && (
            <button id="playCard" onClick={() => play(current())}>
              Сыграть
            </button>
          )
        )}
        <button
          id="forward"
          aria-label="Следующая карта"
          disabled={index >= list.length - 1}
          onClick={() => controller.current?.scrollNext()}
        >
          ›
        </button>
      </div>
    </div>
  );
}
