import { openLink } from './link.js';
import { advance, duel, readSnapshot, setup, snapshot } from './duel.js';

export function startSession({ code, own, status, render, error, delay }, route) {
  const host = code === null;
  const players = host ? [own, null] : [null, own];
  let room = null,
    closed = false,
    pending = false,
    ack = 0,
    finishDeal = false;
  function sendDeck() {
    const { leader, faction, cards } = players[host ? 0 : 1];
    link.send({
      type: 'deck',
      deck: { leader, faction, cards: cards.map(({ key }) => ({ key })) },
    });
  }
  function sendAction(action) {
    pending = true;
    link.send({ type: 'action', id: ++ack, action });
  }
  let link;
  function publish(next) {
    const changed = room !== next;
    room = next;
    link.send({ type: 'state', ack, state: snapshot(room) });
    if (changed) render(room);
  }
  function message(msg) {
    if (closed) return;
    if (host) {
      if (msg.type === 'deck' && !players[1]) {
        players[1] = setup(msg.deck);
        status('ready', players[1]);
      } else if (msg.type === 'action' && room && msg.id === ack + 1) {
        ack++;
        // Сторона определяется соединением. Гость не может передать ход от лица ведущего.
        publish(advance(room, players, 1, msg.action));
      }
    } else if (msg.type === 'deck' && !players[0]) {
      players[0] = setup(msg.deck);
    } else if (msg.type === 'state' && players[0]) {
      if (msg.ack === ack) pending = false;
      room = readSnapshot(msg.state, players);
      if (!pending && finishDeal) {
        finishDeal = false;
        if (room.phase === 'deal' && !room.ready[1]) sendAction({ type: 'done' });
      }
      render(room);
    }
  }
  link = openLink(
    code,
    {
      invite: (key) => status('invite', key),
      connected() {
        status('connected');
        if (!host) sendDeck();
      },
      message,
      delay,
      error,
    },
    route,
  );
  return {
    begin(finalDeck = own) {
      if (closed || !host || room || !players[1]) return;
      players[0] = setup(finalDeck);
      sendDeck();
      publish(duel(players));
    },
    act(action) {
      if (closed || !room) return false;
      if (pending) {
        if (room.phase === 'deal' && action.type === 'done') finishDeal = true;
        return false;
      }
      if (host) {
        const next = advance(room, players, 0, action);
        if (next === room) return false;
        publish(next);
      } else {
        sendAction(action);
      }
      return true;
    },
    close() {
      closed = true;
      link.close();
    },
  };
}
