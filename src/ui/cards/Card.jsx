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
  const special = isSpecial(c);
  return (
    <div className={'fullcard' + (special ? ' forecast' : '') + (c.weather != null ? ' w' + c.weather : '')}>
      <div className="picture" style={{ backgroundImage: pic(c) }}>
        <div className="seal">
          {!special && <b>{c.n}</b>}
          <i>
            <Icon id={special ? c.symbol : icons[c.r]} />
          </i>
          {!special && (
            <em>
              <Icon id={skillIcons[c.a]} />
            </em>
          )}
          <span>✦</span>
        </div>
      </div>
      <div className="quote">
        <b>{c.name}</b>
        <span>{special || c.slot !== undefined ? c.q : '«' + c.q + '»'}</span>
      </div>
    </div>
  );
});

export { Icon, Face };
