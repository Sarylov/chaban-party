import { Face, Icon } from './cards/Card.jsx';
import { factions } from '../game/factions.js';
import { chooseFaction, Crest } from './dialogs/Factions.jsx';
import { isWeather, rows, describe } from '../game/catalog.js';
import { icons, portrait } from './cards/presentation.js';
import { popup } from './dialogs/modal.js';
import { editor } from './dialogs/editor.js';
import { showDeckGuide } from './dialogs/help.js';

function CardPool({ reserve, items, moveCard }) {
  const ids = items.map((_, i) => i).filter((i) => !!items[i].reserve === reserve);
  ids.sort((a, b) => Number(items[b].slot !== undefined) - Number(items[a].slot !== undefined));
  return (
    <div className={'pool ' + (reserve ? 'reserve' : 'picked')}>
      <h2>{reserve ? 'Коллекция карт' : 'Карты в колоде'}</h2>
      <div className="gridCards" id={reserve ? 'bank' : 'activeDeck'}>
        {!ids.length && (
          <div className="empty">
            {reserve
              ? 'Вы добавили все карты в колоду.'
              : 'Нажимайте на карты слева, чтобы добавить их в колоду.'}
          </div>
        )}
        {ids.map((i) => {
          const c = items[i],
            weather = isWeather(c);
          return (
            <div className="tile" key={i}>
              <button
                data-toggle={i}
                data-weather={c.weather}
                onClick={() => moveCard(i)}
                title={c.name + ' · ' + (weather ? c.description : c.title + ' — ' + describe(c))}
                aria-label={c.name + (reserve ? ' в колоду' : ' в коллекцию')}
              >
                <Face card={c} />
              </button>
              {c.slot !== undefined ? (
                <button
                  className="exclusive"
                  aria-label={'Способность · ' + c.name}
                  title={c.title + ' · ' + c.description}
                  onClick={() =>
                    popup(factions[c.faction].name, '<div class="single">' + portrait(c) + '</div>')
                  }
                >
                  <Crest faction={c.faction} />
                </button>
              ) : (
                !weather && (
                  <button
                    data-edit={i}
                    title="Изменить карту"
                    aria-label={'Изменить карту ' + c.name}
                    onClick={() => editor(i)}
                  >
                    <Icon id="quill" />
                  </button>
                )
              )}
            </div>
          );
        })}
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
  launch,
  chooseLeader,
  showRules,
  invite,
  online,
  cancelInvite,
}) {
  const deck = items.filter((c) => !c.reserve),
    count = deck.length;
  const stats = [
    ['Карт в колоде', count, 'cards'],
    ...rows.map((n, r) => [n, deck.filter((c) => c.r === r).length, icons[r]]),
    ['Погода', deck.filter(isWeather).length, 'cloud'],
    ['Общая сила', deck.reduce((v, c) => v + c.n, 0), 'star'],
  ];
  return (
    <>
      <div className="lobbyTop">
        <h1>
          <Icon id="cards" />
          Чабан Пати
        </h1>
        {invite && (
          <p className="inviteHint">Вас пригласили в игру. Выберите свою колоду и лидера.</p>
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
          <span
            className="leaderArt"
            style={{ backgroundImage: 'var(--p' + boss.portrait + ')' }}
          />
          <span>{boss.name} ▾</span>
          <small>{boss.skill}</small>
        </button>
        <div className="statbox">
          {stats.map(([n, v, k]) => (
            <div key={n}>
              {n}
              <b>
                <Icon id={k} />
                {v}
              </b>
            </div>
          ))}
        </div>
        <div className="gameModes">
          <button id="go" disabled={count < 12} onClick={invite ? online : launch}>
            {count < 12 ? 'Нужно ещё ' + (12 - count) : invite ? 'Войти в игру' : 'С ботом'}
          </button>
          {invite ? (
            <button id="cancelInvite" onClick={cancelInvite}>
              Отказаться
            </button>
          ) : (
            <button id="online" disabled={count < 12} onClick={online}>
              <Icon id="friends" />С другом
            </button>
          )}
        </div>
      </div>
      <CardPool key={'deck' + faction} reserve={false} items={items} moveCard={moveCard} />
      <div className="hint">
        <button id="about" onClick={showRules}>
          Правила
        </button>
        <button id="guide" onClick={showDeckGuide}>
          Как собрать колоду
        </button>
      </div>
    </>
  );
}
