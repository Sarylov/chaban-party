import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';

import { createMatch, reduceMatch, remainingSwaps, matchOver } from './game/match.js';
import { chooseMove } from './game/bot.js';
import { leaders } from './game/catalog.js';
import { starter, deckIssue } from './game/roster.js';
import { factions } from './game/factions.js';
import { $ } from './browser/dom.js';
import {
  roster,
  toggleCard,
  resetDeck,
  changeFaction,
  preferences,
  changeLeader,
  onDeckChange,
} from './browser/storage.js';
import { tone } from './browser/sound.js';
import { enableDrag } from './browser/drag.js';
import { enableKeyboard } from './browser/keyboard.js';
import { boardRects, settleBoard, deckRects, arrangeDeck } from './browser/motion.js';
import { hideHint, showHint } from './ui/cards/hints.js';
import { orderedHand } from './ui/cards/hand.js';
import { chooseAction, chooseFirst, showPeek } from './ui/dialogs/choices.js';
import { closePopup } from './ui/dialogs/modal.js';
import { showRules } from './ui/dialogs/help.js';
import { chooseLeader, commander } from './ui/dialogs/leaderDialogs.js';
import { historyView, inspectDeck, showCover, showResults } from './ui/dialogs/matchDialogs.js';
import { openViewer } from './ui/viewer/HandViewer.jsx';
import { Settings } from './ui/Settings.jsx';
import { Lobby } from './ui/Lobby.jsx';
import { Table } from './ui/Table.jsx';
import { setup } from './network/duel.js';
import { startSession } from './network/session.js';
import { showRoom, roomError, roomUrl, waitForFriend } from './ui/dialogs/Room.jsx';

const lobby = createRoot($('#lobby'));
const board = createRoot($('#board'));
const settings = createRoot($('header'));
let match = null,
  selected = null,
  botTimer;
const rules = () => showRules(preferences.faction);
const roomCode = () => new URLSearchParams(location.hash.slice(1)).get('room');
let invitation = roomCode();
let waitingRoom = null;
let session = null,
  phase = null;

function forgetInvite() {
  if (invitation !== null) history.replaceState(null, '', location.pathname + location.search);
  invitation = null;
}

function leaveNetwork() {
  session?.close();
  session = null;
  waitingRoom = null;
  phase = null;
  $('#notice').hidden = true;
}

function currentDeck() {
  return {
    cards: roster().filter((card) => !card.reserve),
    leader: preferences.leaderIndex,
    faction: preferences.faction,
  };
}

function openRoom() {
  const code = invitation;
  const host = code === null;
  const state = { step: host ? 'opening' : 'confirm' };
  let update;
  function begin() {
    const deck = currentDeck();
    if (!deckIssue(deck.cards)) session?.begin(deck);
  }
  function edit() {
    update = null;
    closePopup();
    renderLobby();
  }
  function show() {
    update = showRoom({
      host,
      join: connect,
      begin,
      edit,
      cancel() {
        leaveNetwork();
        closePopup();
        renderLobby();
      },
    });
    refresh();
  }
  function refresh() {
    if (update) {
      const own = currentDeck();
      update({ ...state, own, issue: deckIssue(own.cards) });
    } else renderLobby();
  }
  function status(step, value) {
    state.step = step;
    if (step === 'invite') state.link = roomUrl(value);
    if (step === 'ready') state.other = value;
    refresh();
  }
  function connect() {
    if (session) return;
    const deck = currentDeck();
    if (deckIssue(deck.cards)) return edit();
    const own = setup(deck);
    status('opening');
    session = startSession({
      code,
      own,
      status,
      render: syncMatch,
      delay(waiting) {
        const notice = $('#notice');
        notice.hidden = !waiting;
        notice.textContent = 'Восстанавливаем связь с соперником…';
      },
      error(message) {
        const canRetry = !match;
        leaveNetwork();
        if (canRetry) renderLobby();
        roomError(
          message,
          canRetry && !deckIssue(currentDeck().cards) ? openRoom : null,
          enterLobby,
        );
      },
    });
  }
  if (host) waitingRoom = { state, begin, show, refresh };
  show();
  if (host) connect();
}

function syncMatch({ game, phase: next, ready }) {
  const previous = phase;
  const old = match;
  const side = game.actor;
  const changedRound = old?.round !== game.round;
  if (!old) {
    waitingRoom = null;
    forgetInvite();
    showBoard();
  }
  phase = next;
  if (next === 'deal') {
    if (previous === 'deal' && old.swaps[side] === game.swaps[side] && old.waiting === ready[side])
      return;
    if (previous !== 'deal') closePopup();
    else if (old.swaps[side] !== game.swaps[side]) tone(540);
    match = { ...game, turn: side, waiting: ready[side] };
    const slot = previous === 'deal' ? old.hands[side].indexOf(selected) : -1;
    selected = game.hands[side][slot] ?? orderedHand(match)[0];
    renderBoard(false);
    if (ready[side]) waitForFriend(enterLobby);
    else viewHand(selected, true);
    return;
  }
  match = game;
  if (next === 'round' && previous === 'round' && !changedRound) return;
  if (next === 'round' || previous !== 'play' || $('#modal').classList.contains('viewer'))
    closePopup();
  if (old && game.log.length > old.log.length) tone(game.turn === side ? 330 : 440);
  showTurn();
}

function renderLobby() {
  $('#lobby').dataset.f = preferences.faction;
  document.documentElement.style.setProperty('--cloth', factions[preferences.faction].color);
  flushSync(() =>
    lobby.render(
      <Lobby
        items={roster()}
        faction={preferences.faction}
        changeFaction={(f) => {
          if (preferences.faction === f) return;
          changeFaction(f);
          renderLobby();
        }}
        boss={leaders[preferences.leaderIndex]}
        moveCard={moveCard}
        reset={() => {
          if (confirm('Вернуть готовую сборку этого лидера?')) {
            resetDeck();
            renderLobby();
          }
        }}
        waitingRoom={waitingRoom}
        invite={invitation !== null}
        online={openRoom}
        cancelInvite={() => {
          forgetInvite();
          renderLobby();
        }}
        launch={launch}
        showRules={rules}
        chooseLeader={() =>
          chooseLeader(preferences.faction, preferences.leaderIndex, (id) => {
            if (preferences.leaderIndex === id) return;
            changeLeader(id);
            renderLobby();
          })
        }
      />,
    ),
  );
}
function moveCard(id) {
  const positions = deckRects();
  toggleCard(id);
  tone(352);
  renderLobby();
  arrangeDeck(positions, id);
}
function enterLobby(keepInvite = false) {
  leaveNetwork();
  if (keepInvite !== true) forgetInvite();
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
function showBoard() {
  document.body.classList.remove('preparing');
  $('#lobby').hidden = true;
  flushSync(() => lobby.render(null));
  $('main').inert = false;
  document.documentElement.style.setProperty('--cloth', factions[preferences.faction].color);
}
function launch() {
  const cards = roster().filter((card) => !card.reserve);
  if (deckIssue(cards)) return;
  showBoard();
  const opponent =
    (preferences.faction + 1 + Math.floor(Math.random() * (factions.length - 1))) % factions.length;
  const options = leaders.map((l, i) => (l.faction === opponent ? i : -1)).filter((i) => i >= 0);
  const botLeader = options[Math.floor(Math.random() * options.length)];
  const botDeck = starter(opponent, botLeader);
  match = createMatch({
    decks: [cards, botDeck],
    online: false,
    captains: [leaders[preferences.leaderIndex], leaders[botLeader]],
    faction: [preferences.faction, opponent],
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
  const list = orderedHand(match),
    start = list.indexOf(id);
  if (start < 0) return;
  const canPlay = !change && !match.pending && turn === actor && !cover && !ended && !passed[actor];
  openViewer({
    cards,
    list,
    start,
    change,
    remaining: remainingSwaps(match),
    leave(index) {
      if (change && session) {
        selected = list[index];
        session.act({ type: 'done' });
        return;
      }
      closePopup();
      selectCard(list[index]);
      if (change) chooseFirst(match, dispatch);
    },
    play: canPlay
      ? (index) => {
          closePopup();
          actions.play(list[index]);
        }
      : null,
    replace(index) {
      const outgoing = list[index];
      if (change && session) {
        selected = outgoing;
        session.act({ type: 'swap', id: outgoing });
        return;
      }
      const next = reduceMatch(match, { type: 'swap', side: actor, id: outgoing });
      if (match === next) return;
      match = next;
      selected = match.hands[actor][hands[actor].indexOf(outgoing)];
      tone(540);
      renderBoard();
      if (remainingSwaps(match)) viewHand(selected, true);
      else {
        closePopup();
        chooseFirst(match, dispatch);
      }
    },
  });
}
function dispatch(action) {
  if (!match) return;
  if (match.online) {
    if (match.pending) return;
    const guest = match.actor === 1;
    if (session?.act(action) && guest && phase === 'play') {
      match = { ...match, pending: true };
      renderBoard(false);
    }
    return;
  }
  const next = reduceMatch(match, action);
  if (match === next) return;
  match = next;
  if (action.type === 'play') tone(action.side ? 330 : 440);
  if (action.type === 'pass') tone(220);
  if (action.type === 'leader') tone(285);
  showTurn();
}
function runBot() {
  if (!match || match.online || match.ended || match.local || match.turn !== 1) return;
  if ($('#modal').open) {
    botTimer = setTimeout(runBot, 500);
    return;
  }
  dispatch(chooseMove(match));
}
function showTurn() {
  clearTimeout(botTimer);
  selected = match.ended ? null : (orderedHand(match)[0] ?? null);
  renderBoard();
  if (match.peek?.side === match.actor && !match.ended) showPeek(match);
  if (match.chooser != null) {
    chooseFirst(match, dispatch);
    return;
  }
  if (match.ended) {
    showResults(match, enterLobby, () =>
      !match.online && matchOver(match) ? launch() : dispatch({ type: 'next' }),
    );
  } else if (match.cover) {
    showCover(match, () => dispatch({ type: 'reveal', side: match.actor }));
  } else if (!match.online && !match.local && match.turn === 1) botTimer = setTimeout(runBot, 920);
}
const actions = {
  selectCard,
  zoom: viewHand,
  play: (id, row) => chooseAction(match, { type: 'play', side: match.actor, id, row }, dispatch),
  pass: () => dispatch({ type: 'pass', side: match.actor }),
  commander: (side) =>
    commander(match, side, () => chooseAction(match, { type: 'leader', side }, dispatch)),
  inspectDeck: (side) => inspectDeck(match, side),
  historyView: () => historyView(match.log),
};
onDeckChange(() => {
  if (waitingRoom) waitingRoom.refresh();
  else if (!match && !session) renderLobby();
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
enterLobby(true);
window.addEventListener('hashchange', () => {
  if (match || session || $('#modal').open) return;
  invitation = roomCode();
  renderLobby();
});
window.addEventListener('pagehide', () => {
  if (session) enterLobby();
});
