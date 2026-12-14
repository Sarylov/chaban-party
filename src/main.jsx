import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';

import { createMatch, reduceMatch, remainingSwaps, matchOver } from './game/match.js';
import { chooseMove } from './game/bot.js';
import { botLeader, leaders } from './game/catalog.js';
import { $ } from './browser/dom.js';
import { library, persistList, preferences, savePreferences } from './browser/storage.js';
import { tone } from './browser/sound.js';
import { enableDrag } from './browser/drag.js';
import { enableKeyboard } from './browser/keyboard.js';
import { boardRects, settleBoard, deckRects, arrangeDeck } from './browser/motion.js';
import { hideHint, showHint } from './ui/cards/hints.js';
import { closePopup } from './ui/dialogs/modal.js';
import { showRules } from './ui/dialogs/help.js';
import { chooseLeader, commander } from './ui/dialogs/leaderDialogs.js';
import { historyView, inspectDeck, showCover, showResults } from './ui/dialogs/matchDialogs.js';
import { openViewer } from './ui/viewer/HandViewer.jsx';
import { Settings } from './ui/Settings.jsx';
import { Lobby } from './ui/Lobby.jsx';
import { Table } from './ui/Table.jsx';

const lobby = createRoot($('#lobby'));
const board = createRoot($('#board'));
const settings = createRoot($('header'));
let match = null,
  selected = null,
  botTimer;
const rules = () => showRules(preferences.faction);

function renderLobby() {
  $('#lobby').dataset.f = preferences.faction;
  flushSync(() =>
    lobby.render(
      <Lobby
        items={library}
        boss={leaders[preferences.leaderIndex]}
        moveCard={moveCard}
        launch={launch}
        showRules={rules}
        chooseLeader={() =>
          chooseLeader(preferences.leaderIndex, (id) => {
            preferences.leaderIndex = id;
            savePreferences();
          })
        }
      />,
    ),
  );
}
function moveCard(id) {
  const positions = deckRects();
  const items = library.slice();
  items[id] = { ...items[id], reserve: !items[id].reserve };
  persistList(items);
  tone(352);
  renderLobby();
  arrangeDeck(positions, id);
}
function enterLobby() {
  clearTimeout(botTimer);
  match = null;
  selected = null;
  hideHint();
  closePopup();
  flushSync(() => board.render(null));
  document.body.classList.add('preparing');
  $('main').inert = true;
  $('#lobby').hidden = false;
  renderLobby();
}
function launch() {
  const cards = library.filter((card) => !card.reserve);
  if (cards.length < 12) return;
  document.body.classList.remove('preparing');
  $('#lobby').hidden = true;
  flushSync(() => lobby.render(null));
  $('main').inert = false;
  document.documentElement.style.setProperty(
    '--cloth',
    ['#234d91', '#633d85', '#892031'][preferences.faction],
  );
  match = createMatch({
    cards,
    captains: [leaders[preferences.leaderIndex], leaders[botLeader]],
    faction: preferences.faction,
  });
  showTurn();
  viewHand(selected, true);
}
function renderBoard(animate = true) {
  const previous = animate ? boardRects() : null;
  hideHint();
  flushSync(() => board.render(<Table match={match} selected={selected} actions={actions} />));
  settleBoard(previous, match.actor, match.cover);
}
function selectCard(id) {
  if (selected === id) return;
  selected = id;
  renderBoard(false);
}
function viewHand(id, change = false) {
  const { cards, hands, actor, turn, cover, ended, passed } = match;
  const list = hands[actor],
    start = list.indexOf(id);
  if (start < 0) return;
  const canPlay = !change && turn === actor && !cover && !ended && !passed[actor];
  openViewer({
    cards,
    list,
    start,
    change,
    remaining: remainingSwaps(match),
    leave(index) {
      closePopup();
      selectCard(list[index]);
    },
    play: canPlay
      ? (index) => {
          closePopup();
          actions.play(list[index]);
        }
      : null,
    replace(index) {
      const next = reduceMatch(match, { type: 'swap', side: actor, id: list[index] });
      if (match === next) return;
      match = next;
      selected = match.hands[actor][index];
      tone(540);
      renderBoard();
      if (remainingSwaps(match)) viewHand(selected, true);
      else closePopup();
    },
  });
}
function dispatch(action) {
  if (!match) return;
  const next = reduceMatch(match, action);
  if (match === next) return;
  match = next;
  if (action.type === 'play') tone(action.side ? 330 : 440);
  if (action.type === 'pass') tone(220);
  if (action.type === 'leader') tone(285);
  showTurn();
}
function runBot() {
  if (!match || match.ended || match.local || match.turn !== 1) return;
  if ($('#modal').open) {
    botTimer = setTimeout(runBot, 500);
    return;
  }
  dispatch(chooseMove(match));
}
function showTurn() {
  clearTimeout(botTimer);
  selected = match.ended ? null : (match.hands[match.actor][0] ?? null);
  renderBoard();
  if (match.ended) {
    showResults(match, enterLobby, () =>
      matchOver(match) ? launch() : dispatch({ type: 'next' }),
    );
  } else if (match.cover) {
    showCover(match, () => dispatch({ type: 'reveal', side: match.actor }));
  } else if (!match.local && match.turn === 1) botTimer = setTimeout(runBot, 920);
}
const actions = {
  selectCard,
  zoom: viewHand,
  play: (id) => dispatch({ type: 'play', side: match.actor, id }),
  pass: () => dispatch({ type: 'pass', side: match.actor }),
  commander: (side) => commander(match, side, () => dispatch({ type: 'leader', side })),
  inspectDeck: (side) => inspectDeck(match, side),
  historyView: () => historyView(match.log),
};
$('#modal').addEventListener('close', () => {
  if (!match) renderLobby();
});
enableDrag({ getMatch: () => match, moveCard, act: actions.play, hideHint });
enableKeyboard({
  getMatch: () => match,
  getSelection: () => selected,
  selectCard,
  zoom: viewHand,
  play: actions.play,
  showHint,
});
flushSync(() => settings.render(<Settings enterLobby={enterLobby} showRules={rules} />));
enterLobby();
