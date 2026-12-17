import { memo } from 'react';

import { isSpecial } from '../../game/catalog.js';
import { pic, icons, skillIcons } from './presentation.js';

function Icon({ id }) {
  return (
    <svg aria-hidden="true">
      <use href={'#' + id} />
    </svg>
  );
}
const Face = memo(function CardFace({ card: c }) {
  const weather = isSpecial(c);
  return (
    <div className={'fullcard' + (weather ? ' forecast w' + c.weather : '')}>
      <div className="picture" style={{ backgroundImage: pic(c) }}>
        <div className="seal">
          <b>{weather ? <Icon id={c.symbol} /> : c.n}</b>
          <i>
            <Icon id={weather ? icons[c.weather] || 'change' : icons[c.r]} />
          </i>
          {!weather && (
            <em>
              <Icon id={skillIcons[c.a]} />
            </em>
          )}
          <span>✦</span>
        </div>
      </div>
      <div className="quote">
        <b>{c.name}</b>
        <span>{weather || c.slot !== undefined ? c.q : '«' + c.q + '»'}</span>
      </div>
    </div>
  );
});

export { Icon, Face };
