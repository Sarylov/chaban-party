import { createPortal } from 'react-dom';
import { memo } from 'react';

import { $ } from '../browser/dom.js';
import { popup } from './dialogs/modal.js';
import { Icon } from './cards/Card.jsx';
import { factions, sideFaction } from '../game/factions.js';
import { rows, isHero, isSpecial, forecasts } from '../game/catalog.js';
import { icons, skillIcons, pic, portrait } from './cards/presentation.js';
import { hideHint, showHint } from './cards/hints.js';
import { tone } from '../browser/sound.js';
import { acceptsCard, playerName } from '../game/match.js';

function Station({ side: s, info, match, actions }) {
  const { actor, captains, wins, hands, passed, command } = match;
  const { commander, inspectDeck } = actions;
  const faction = sideFaction(match, s);
  const position = s === actor ? 'bottom' : 'topside',
    c = captains[s],
    remaining = 2 - wins[1 - s],
    count = hands[s].length;
  const status = [
    passed[s] ? 'Пас' : '',
    info.bonus ? 'Бонус +' + info.bonus : '',
    match.effects[s].elixir ? 'Эликсир' : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <div className={'station ' + position} role="group" aria-label={playerName(match, s)}>
      <button
        className={'leader ' + position + (command[s] && !c.passive ? ' spent' : '')}
        data-leader={s}
        onClick={() => commander(s)}
        title={
          playerName(match, s) +
          ' · ' +
          factions[faction].name +
          ' · ' +
          c.name +
          ' · ' +
          c.description +
          (command[s] && !c.passive ? ' Уже применено.' : '')
        }
        aria-label={'Лидер · ' + playerName(match, s)}
      >
        <span style={{ backgroundImage: 'var(--p' + c.portrait + ')' }} />
        <b>{c.passive ? <Icon id={factions[faction].icon} /> : command[s] ? '✓' : '♛'}</b>
      </button>
      <span className="playerName">{playerName(match, s)}</span>
      <strong
        className="total"
        title={'Сумма очков · ' + playerName(match, s)}
        aria-label={playerName(match, s) + ', очков ' + info.sum}
      >
        {info.sum}
      </strong>
      <div className="stats">
        <button
          className="handCount"
          data-pile={s}
          title={'Карт в руке — ' + count + '. Открыть колоду и отбой'}
          aria-label={playerName(match, s) + ', карт в руке ' + count + '. Открыть колоду и отбой'}
          onClick={() => inspectDeck(s)}
        >
          <Icon id="cards" />
          {count}
        </button>
        <span
          className="gems"
          role="img"
          aria-label={'Осталось рубинов — ' + remaining}
          title={'Осталось рубинов — ' + remaining}
        >
          {[0, 1].map((i) => (
            <i key={i} className={i < remaining ? 'ruby' : 'lost'} />
          ))}
        </span>
      </div>
      {status && <small className="teamNote">{status}</small>}
    </div>
  );
}
const MiniCard = memo(function MiniCard({ id, card: c, chosen, side = -1, value, actions }) {
  const { selectCard, zoom } = actions;
  const hand = side === -1,
    n = value ?? c.n,
    weather = isSpecial(c);
  const kind = (hand ? 'handcard' + (chosen ? ' chosen' : '') : 'unit') + (isHero(c) ? ' hero' : '');
  function press(e) {
    e.stopPropagation();
    if (!hand)
      return popup(
        'Карта на столе',
        '<div class="single">' +
          portrait(c) +
          '</div><p style="text-align:center">Сила в этом раунде — ' +
          n +
          '</p>',
      );
    if (chosen || e.nativeEvent.pointerType === 'touch' || matchMedia('(hover: none)').matches)
      return zoom(id);
    tone(580);
    selectCard(id);
    showHint(e.currentTarget, c);
  }
  return (
    <button
      className={'small ' + kind + (weather ? ' weatherCard w' + c.weather : ' r' + c.r)}
      data-id={id}
      data-side={side}
      data-weather={c.weather}
      onClick={press}
      onPointerEnter={(e) => {
        if (hand && e.pointerType === 'mouse') showHint(e.currentTarget, c);
      }}
      onPointerLeave={hideHint}
      onFocus={(e) => {
        if (hand && e.currentTarget.matches(':focus-visible')) showHint(e.currentTarget, c);
      }}
      onBlur={hideHint}
      aria-label={
        c.name + (weather ? ' · Особая карта' : ' ' + n + ' ' + rows[c.r] + ' · ' + c.title)
      }
      title={hand ? undefined : c.name + ' · ' + rows[c.r] + ' · ' + c.title}
      style={{ backgroundImage: pic(c) }}
    >
      {weather ? (
        <b className="weatherBadge">
          <Icon id={c.symbol} />
        </b>
      ) : (
        <>
          <b className={'power ' + (n > c.n ? 'green' : n < c.n ? 'red' : '')}>
            {isHero(c) ? <strong>{n}</strong> : n}
          </b>
          <i>
            <Icon id={icons[c.r]} />
          </i>
          <em className="ability" aria-hidden="true">
            <Icon id={skillIcons[c.a]} />
          </em>
        </>
      )}
      <span>{c.name}</span>
    </button>
  );
});
function Lane({ r, side: s, info, active, match, actions, selected }) {
  const { cards, boost, climate, actor } = match;
  const ok = active && acceptsCard(cards[selected], s, r, actor),
    frost = climate.has(r),
    buff = boost[s] === r,
    fort = match.effects[s].fort && r === 2;
  return (
    <div
      data-side={s}
      data-row={r}
      className={
        'lane r' + r + (ok ? ' target' : '') + (frost ? ' frost' : '') + (buff ? ' boost' : '')
      }
      data-target={ok ? '1' : undefined}
      title={ok ? 'Сыграть выбранную карту' : undefined}
      onClick={ok ? () => actions.play(selected) : undefined}
    >
      <div className="laneName" title={rows[r] + (buff ? ' · Поддержка лидера' : '')}>
        <Icon id={icons[r]} />
        <span>{rows[r]}</span>
        {(buff || fort) && (
          <b className="multiplier">
            +
            {(buff
              ? Math.min(3, info.groups[r].filter((id) => cards[id].a !== 16).length) * 2
              : 0) + (fort && info.groups[r].some((id) => cards[id].a !== 16) ? 6 : 0)}
          </b>
        )}
      </div>
      <div className="played">
        {frost && (
          <span className="weatherMark" title={forecasts[r].name}>
            <Icon id={forecasts[r].symbol} />
          </span>
        )}
        {info.groups[r].map((i) => (
          <MiniCard
            actions={actions}
            key={i}
            id={i}
            card={info.forms[i] ?? cards[i]}
            side={s}
            value={info.values[i]}
          />
        ))}
      </div>
      <b className={'laneScore' + (info.totals[r] >= 100 ? ' triple' : '')}>{info.totals[r]}</b>
    </div>
  );
}
function Team({ side, info, active, top, ...props }) {
  return (
    <div className={'team team' + side}>
      <div className="lanes">
        {(top ? [2, 1, 0] : [0, 1, 2]).map((r) => (
          <Lane {...props} key={r} r={r} side={side} info={info} active={active} />
        ))}
      </div>
    </div>
  );
}
export function Table({ match, selected, actions }) {
  const { scores, actor, local, turn, ended, cover, hands, cards, round } = match;
  const waiting = turn !== actor,
    active = !ended && !waiting && !cover && !match.pending;
  const label = match.pending
    ? 'Отправляем ход…'
    : ended
      ? 'Конец раунда'
      : local
        ? 'Ходит ' + playerName(match, turn).toLowerCase()
        : waiting
          ? match.online
            ? 'Ход соперника'
            : 'Ход трактирщика'
          : 'Ваш ход';
  return (
    <>
      <Team
        match={match}
        selected={selected}
        actions={actions}
        top
        side={1 - actor}
        info={scores[1 - actor]}
        active={active}
      />
      <Team
        match={match}
        selected={selected}
        actions={actions}
        side={actor}
        info={scores[actor]}
        active={active}
      />
      {createPortal(
        <>
          <Station match={match} actions={actions} side={1 - actor} info={scores[1 - actor]} />
          <Station match={match} actions={actions} side={actor} info={scores[actor]} />
          <section id="hand" aria-label={local ? 'Карты игрока ' + (actor + 1) : 'Ваша рука'}>
            {!cover &&
              hands[actor].map((id) => (
                <MiniCard
                  actions={actions}
                  key={id}
                  id={id}
                  card={cards[id]}
                  chosen={selected === id}
                />
              ))}
          </section>
        </>,
        $('#matchDock'),
      )}
      {createPortal(
        <div className="belt">
          <button id="historyBtn" title="История ходов" onClick={actions.historyView}>
            <Icon id="history" />
            <span>Ходы</span>
          </button>
          <div className="state" aria-live="polite">
            <span id="round">Раунд {['I', 'II', 'III'][round - 1]}</span>
            <Icon id="star" />
            <span>{label}</span>
          </div>
          <button id="pass" disabled={!active} onClick={actions.pass}>
            Пас
          </button>
        </div>,
        $('#controls'),
      )}
    </>
  );
}
