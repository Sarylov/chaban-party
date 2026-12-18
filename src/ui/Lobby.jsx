import { MusicButton } from './MusicButton.jsx';
import { memo } from 'react';
import { watchTile } from '../browser/motion.js';
import { Face, Icon } from './cards/Card.jsx';
import { factions } from '../game/factions.js';
import { chooseFaction, Crest } from './dialogs/Factions.jsx';
import { deckIssue } from '../game/roster.js';
import { isSpecial, rows, describe } from '../game/catalog.js';
import { icons, party, pic, portrait } from './cards/presentation.js';
import { popup } from './dialogs/modal.js';
import { showDeckGuide } from './dialogs/help.js';

const Tile = memo(function Tile({ c, i, moveCard, reserve }) {
  const weather = isSpecial(c);
  return (
    <div className="tile">
      <button
        ref={watchTile}
        data-toggle={i}
        data-weather={c.weather}
        onClick={() => moveCard(i)}
        title={c.name + ' · ' + (weather ? c.description : c.title + ' — ' + describe(c))}
        aria-label={c.name + (reserve ? ' в колоду' : ' в коллекцию')}
      >
        <Face card={c} lazy />
      </button>
      {c.faction !== undefined && (
        <button
          className="exclusive"
          aria-label={'Способность · ' + c.name}
          title={factions[c.faction].name + ' · ' + c.title + ' · ' + c.description}
          onClick={() =>
            popup(factions[c.faction].name, '<div class="single">' + portrait(c) + '</div>')
          }
        >
          <Crest faction={c.faction} />
        </button>
      )}
    </div>
  );
});

function CardPool({ reserve, items, moveCard }) {
  const ids = items.map((_, i) => i).filter((i) => !!items[i].reserve === reserve);
  ids.sort((a, b) => Number(items[b].slot !== undefined) - Number(items[a].slot !== undefined));
  return (
    <div className={'pool ' + (reserve ? 'reserve' : 'picked')}>
      <h2>
        {reserve ? 'Коллекция карт' : 'Карты в колоде'} · {ids.length}
      </h2>
      <div className="gridCards" id={reserve ? 'bank' : 'activeDeck'}>
        {!ids.length && (
          <div className="empty">
            {reserve
              ? 'Вы добавили все карты в колоду.'
              : 'Нажимайте на карты слева, чтобы добавить их в колоду.'}
          </div>
        )}
        {ids.map((i) => (
          <Tile key={i} c={items[i]} i={i} moveCard={moveCard} reserve={reserve} />
        ))}
      </div>
    </div>
  );
}
export function Lobby({
  items,
  faction,
  changeFaction,
  boss,
  moveCard,
  reset,
  launch,
  chooseLeader,
  showRules,
  invite,
  waitingRoom,
  online,
  cancelInvite,
}) {
  const ready = waitingRoom?.state.step === 'ready';
  const otherEdition = party ? '../' : './party/';
  const deck = items.filter((c) => !c.reserve),
    special = deck.filter(isSpecial).length,
    units = deck.length - special,
    issue = deckIssue(deck);
  const stats = [
    ['Отряды', units + ' / 22', 'cards', units < 22],
    ...rows.map((n, r) => [n, deck.filter((c) => c.r === r).length, icons[r]]),
    ['Особые', special + ' / 10', 'special', special > 10],
    ['Общая сила', deck.reduce((v, c) => v + c.n, 0), 'star'],
  ];
  return (
    <>
      <div className="lobbyTop">
        {!party && <MusicButton />}
        <h1>
          <Icon id="cards" />
          {document.title}
        </h1>
        {!invite && !waitingRoom && (
          <a
            className="editionLink"
            href={otherEdition + (location.protocol === 'file:' ? 'index.html' : '')}
          >
            {party ? 'Гвинт' : 'Чабан Пати'} <span aria-hidden="true">↗</span>
          </a>
        )}
        {invite && (
          <p className="inviteHint">
            Выберите колоду и лидера. Если сборки нет, откройте ссылку в браузере, где её собирали.
          </p>
        )}
      </div>
      <CardPool key={'bank' + faction} reserve items={items} moveCard={moveCard} />
      <div className="focuscol">
        <button
          id="clan"
          title={factions[faction].rule}
          aria-label={'Сменить фракцию · ' + factions[faction].name}
          onClick={() => chooseFaction(faction, changeFaction)}
        >
          <Crest faction={faction} />
          {factions[faction].name} <span>▾</span>
        </button>
        <button
          id="boss"
          onClick={() => chooseLeader()}
          title={'Выбрать лидера · ' + boss.description}
          aria-label={'Выбрать лидера · ' + boss.name}
        >
          <b className="leaderLabel">Лидер</b>
          <span className="leaderArt" style={{ backgroundImage: pic(boss, true) }} />
          <span>{boss.name} ▾</span>
          <small>{boss.skill}</small>
        </button>
        <div className="statbox">
          {stats.map(([n, v, k, invalid]) => (
            <div key={n} className={invalid ? 'invalidStat' : undefined}>
              {n}
              <b>
                <Icon id={k} />
                {v}
              </b>
            </div>
          ))}
        </div>
        <div className="gameModes">
          <button
            id="go"
            disabled={!!issue || (!!waitingRoom && !ready)}
            aria-live="polite"
            aria-describedby={issue ? 'deckIssue' : undefined}
            onClick={waitingRoom ? waitingRoom.begin : invite ? online : launch}
          >
            {waitingRoom
              ? ready
                ? 'Начать партию'
                : 'Ждём друга…'
              : invite
                ? 'Войти в игру'
                : 'С ботом'}
          </button>
          {waitingRoom ? (
            <button id="roomDetails" onClick={waitingRoom.show}>
              <Icon id="friends" />
              {ready ? 'Друг готов' : 'Комната'}
            </button>
          ) : invite ? (
            <button id="cancelInvite" onClick={cancelInvite}>
              Отказаться
            </button>
          ) : (
            <button
              id="online"
              disabled={!!issue}
              aria-describedby={issue ? 'deckIssue' : undefined}
              onClick={online}
            >
              <Icon id="friends" />С другом
            </button>
          )}
          {issue && (
            <div role="status" id="deckIssue">
              {units < 22 && <div>Не хватает отрядов · {22 - units}</div>}
              {special > 10 && <div>Уберите особые карты · {special - 10}</div>}
            </div>
          )}
        </div>
      </div>
      <CardPool key={'deck' + faction} reserve={false} items={items} moveCard={moveCard} />
      <div className="hint">
        <button id="about" onClick={showRules}>
          Правила
        </button>
        <button id="resetDeck" onClick={reset}>
          Сбросить сборку
        </button>
        <button id="guide" onClick={showDeckGuide}>
          Как собрать колоду
        </button>
      </div>
    </>
  );
}
