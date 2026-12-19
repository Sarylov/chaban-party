import { createPortal } from 'react-dom';
import { memo } from 'react';

import { $ } from '../browser/dom.js';
import { popup } from './dialogs/modal.js';
import { Icon } from './cards/Card.jsx';
import { orderedHand } from './cards/hand.js';
import { factions, sideFaction, blocked } from '../game/factions.js';
import { rows, isHero, isSpecial, forecasts } from '../game/catalog.js';
import { targets } from '../game/effects.js';
import { icons, skillIcons, pic, portrait } from './cards/presentation.js';
import { hideHint, showHint } from './cards/hints.js';
import { tone } from '../browser/sound.js';
import { acceptsCard, playerName } from '../game/match.js';

const Station = memo(function Station({ side: s, info, match, actions }) {
  const { actor, captains, wins, hands, passed, command } = match;
  const { commander, inspectDeck } = actions;
  const faction = sideFaction(match, s);
  const position = s === actor ? 'bottom' : 'topside',
    c = captains[s],
    cancelled = blocked(match, s),
    remaining = 2 - wins[1 - s],
    count = hands[s].length;
  const status = passed[s] ? 'Пас' : '';
  return (
    <div className={'station ' + position} role="group" aria-label={playerName(match, s)}>
      <button
        className={'leader ' + position + (cancelled || command[s] ? ' spent' : '')}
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
          (cancelled ? ' Умение отменено.' : command[s] ? ' Уже применено.' : '')
        }
        aria-label={'Лидер · ' + playerName(match, s)}
      >
        <span style={{ backgroundImage: pic(c, true) }} />
        <b>{cancelled ? '×' : command[s] ? '✓' : <Icon id="leaderCrown" />}</b>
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
});
const MiniCard = memo(function MiniCard({
  id,
  card: c,
  chosen,
  side = -1,
  value,
  actions,
  canReturn,
}) {
  const { selectCard, zoom } = actions;
  const hand = side === -1,
    n = value ?? c.n,
    weather = isSpecial(c);
  const kind =
    (hand ? 'handcard' + (chosen ? ' chosen' : '') : 'unit') + (isHero(c) ? ' hero' : '');
  function press(e) {
    // Дать ряду открыть выбор цели «Чучела», даже если нажали на сам отряд.
    if (canReturn) return;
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
      data-redux={c.id}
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
      title={
        canReturn
          ? 'Кого вернуть в руку?'
          : hand
            ? undefined
            : c.name + ' · ' + rows[c.r] + ' · ' + c.title
      }
      style={{ backgroundImage: pic(c, true) }}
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
          {skillIcons[c.effect] && (
            <em className="ability" title={c.title}>
              <Icon id={skillIcons[c.effect]} />
            </em>
          )}
        </>
      )}
      <span>{c.name}</span>
    </button>
  );
});
const Lane = memo(function Lane({ r, side: s, info, match, actions, selected }) {
  const { cards, climate } = match;
  const ok = selected != null,
    returnable = ok && cards[selected].effect === 'UNSUMMON' ? targets(match, s, 'UNSUMMON') : [],
    frost = climate.has(r),
    horn = match.horns[s].includes(r),
    growth = match.growth[s].includes(r),
    buff = growth || horn;
  return (
    <div
      data-side={s}
      data-row={r}
      className={
        'lane r' + r + (ok ? ' target' : '') + (frost ? ' frost' : '') + (buff ? ' boost' : '')
      }
      data-target={ok ? '1' : undefined}
      title={ok ? 'Сыграть выбранную карту' : undefined}
      onClick={ok ? () => actions.play(selected, r) : undefined}
    >
      <div
        className="laneName"
        title={rows[r] + (growth ? ' · Процветание' : '') + (horn ? ' · Рог' : '')}
      >
        <Icon id={icons[r]} />
        <span>{rows[r]}</span>
        {buff && (
          <b className="multiplier">
            {growth && <Icon id="growth" />}
            {horn && <Icon id="horn" />}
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
            canReturn={returnable.includes(i)}
            side={s}
            value={info.values[i]}
          />
        ))}
      </div>
      <b className={'laneScore' + (info.totals[r] >= 100 ? ' triple' : '')}>{info.totals[r]}</b>
    </div>
  );
});
function Team({ side, info, active, top, match, actions, selected }) {
  return (
    <div className={'team team' + side}>
      <div className="lanes">
        {(top ? [2, 1, 0] : [0, 1, 2]).map((r) => (
          <Lane
            key={r}
            r={r}
            side={side}
            info={info}
            match={match}
            actions={actions}
            selected={
              active && acceptsCard(match.cards[selected], side, r, match.actor) ? selected : null
            }
          />
        ))}
      </div>
    </div>
  );
}
function turnStatus(match) {
  if (match.waiting) return ['neutral', 'Ждём соперника'];
  if (match.chooser != null) return ['neutral', 'Выбор первого хода'];
  if (match.pending) return ['neutral', 'Отправляем ход…'];
  if (match.ended) return ['neutral', 'Конец раунда'];
  if (match.local) {
    const label = 'Ходит ' + playerName(match, match.turn).toLowerCase();
    return [match.cover ? 'neutral' : 'player', label];
  }
  if (match.turn !== match.actor)
    return ['opponent', match.online ? 'Ход соперника' : 'Ход трактирщика'];
  return ['player', 'Ваш ход'];
}

export function Table({ match, selected, actions }) {
  const { scores, actor, local, cover, cards, round } = match;
  const [turnSide, label] = turnStatus(match);
  const active = turnSide === 'player';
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
      <div className="turnBanner" data-turn={turnSide} role="status" aria-atomic="true">
        <span key={label}>{label}</span>
      </div>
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
              orderedHand(match).map((id) => (
                <MiniCard
                  actions={actions}
                  key={id}
                  id={id}
                  card={cards[id]}
                  chosen={active && selected === id}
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
            <Icon id="star" />
            <span id="round">Раунд {['I', 'II', 'III'][round - 1]}</span>
            <Icon id="star" />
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
