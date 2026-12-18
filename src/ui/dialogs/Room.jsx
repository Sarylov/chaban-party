import { party, pic } from '../cards/presentation.js';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { $ } from '../../browser/dom.js';
import { leaders } from '../../game/catalog.js';
import { factions } from '../../game/factions.js';
import { popup, mountDialog } from './modal.js';
import { Icon } from '../cards/Card.jsx';

function Seat({ title, deck, hint }) {
  const boss = deck && leaders[deck.leader];
  return (
    <div className="roomSeat">
      {boss ? (
        <span className="roomArt" style={{ backgroundImage: pic(boss) }} />
      ) : (
        <Icon id="friends" />
      )}
      <div>
        <b>{title}</b>
        <small>
          {boss
            ? factions[deck.faction].name +
              ' · ' +
              boss.name +
              ' · карт в колоде — ' +
              deck.cards.length
            : hint}
        </small>
      </div>
    </div>
  );
}

function Invitation({ url }) {
  const [copied, setCopied] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied('Скопировано');
    } catch {
      $('#roomLink')?.select();
      setCopied('Ссылка выделена');
    }
    setTimeout(() => setCopied(''), 2500);
  }
  return (
    <div className="inviteRow">
      <input
        id="roomLink"
        aria-label="Ссылка на партию"
        readOnly
        value={url}
        onFocus={(e) => e.target.select()}
      />
      <button className="gold" id="copyLink" onClick={copy}>
        {copied || 'Копировать'}
      </button>
    </div>
  );
}
function Room({ host, own, step, link, other, join, begin, cancel, edit, issue }) {
  const messages = {
    confirm: 'Проверьте колоду перед входом.',
    opening: host ? 'Создаём комнату…' : 'Подключаемся к другу…',
    invite: 'Отправьте ссылку другу и оставьте вкладку открытой.',
    connected: host
      ? 'Друг подключился. Получаем колоду…'
      : 'Передаём колоду и ждём старта партии…',
    ready: issue || 'Друг готов. Можно начинать!',
  };
  return (
    <div className="roomBody">
      <p role="status">{messages[step]}</p>
      {link && step === 'invite' && <Invitation url={link} />}
      <div className="roomSeats">
        <Seat title="Вы" deck={own} />
        <Seat
          title={host ? 'Друг' : 'Ведущий'}
          deck={other}
          hint={step === 'connected' ? 'В комнате' : host ? 'Ждём подключения' : 'По приглашению'}
        />
      </div>
      <p className="privacy">
        Играйте с теми, кому доверяете. {host ? 'При старте' : 'При входе'} друг получит состав
        колоды и выбор лидера. Браузер ведущего раздаёт карты и хранит обе руки.
      </p>
      {step === 'confirm' && (
        <button className="gold" id="joinRoom" onClick={join}>
          Я готов
        </button>
      )}
      {step === 'ready' && (
        <button className="gold" id="startRoom" disabled={!!issue} onClick={begin}>
          Начать партию
        </button>
      )}
      {host && (
        <button id="editRoomDeck" className="outline" onClick={edit}>
          Изменить колоду
        </button>
      )}
      <button id="cancelRoom" className="outline" onClick={cancel}>
        {host ? 'Закрыть комнату' : 'К своей колоде'}
      </button>
    </div>
  );
}

export function showRoom(props) {
  popup('Игра с другом', '<div id="roomBody"></div>', true);
  const modal = $('#modal');
  modal.className = 'roomModal';
  modal.oncancel = (e) => {
    e.preventDefault();
    if (props.host) props.edit();
    else props.cancel();
  };
  const root = createRoot($('#roomBody'));
  mountDialog(() => root.unmount());
  return (state) => root.render(<Room {...props} {...state} />);
}

export function roomUrl(code) {
  const site = 'https://gwint.jalsan.ru/' + (party ? 'party/' : '');
  const url = new URL(location.protocol === 'file:' ? site : location.href);
  url.hash = 'room=' + code;
  return url.href;
}

export function waitForFriend(leave) {
  popup(
    'Ваша рука готова',
    '<div class="summary"><p>Ждём, пока друг закончит замену карт…</p><button class="outline" id="leaveRoom">Выйти из партии</button></div>',
    true,
  );
  $('#leaveRoom').onclick = leave;
}

export function roomError(message, retry, back) {
  popup(
    'Игра с другом',
    '<div class="summary"><p id="roomError"></p>' +
      (retry ? '<button id="retryRoom" class="gold">Попробовать снова</button>' : '') +
      '<button class="outline" id="backDeck">К своей колоде</button></div>',
    true,
  );
  $('#roomError').textContent = message;
  if (retry) $('#retryRoom').onclick = retry;
  $('#backDeck').onclick = back;
}
