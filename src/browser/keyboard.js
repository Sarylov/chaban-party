import { $ } from './dom.js';
import { orderedHand } from '../ui/cards/hand.js';

export function enableKeyboard({ getMatch, getSelection, selectCard, zoom, play, showHint }) {
  document.addEventListener('keydown', (e) => {
    const match = getMatch();
    if (!match) return;
    const { cover, ended, turn, actor, cards } = match,
      selected = getSelection();
    if (
      !$('#settingsMenu').hidden ||
      $('#modal').open ||
      cover ||
      ended ||
      match.pending ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.repeat ||
      turn !== actor ||
      e.target.matches('input,textarea,select')
    )
      return;
    const list = orderedHand(match);
    if (!list.length) return;
    if (['ArrowRight', 'ArrowLeft'].includes(e.key)) {
      e.preventDefault();
      selectCard(
        list[
          (list.indexOf(selected) + (e.key === 'ArrowRight' ? 1 : -1) + list.length) % list.length
        ],
      );
      showHint($('.handcard.chosen'), cards[getSelection()]);
    }
    if (e.code === 'KeyZ' && selected != null) zoom(selected);
    if (e.key === 'Enter' && selected != null && !e.target.closest('button')) {
      e.preventDefault();
      play(selected);
    }
  });
}
