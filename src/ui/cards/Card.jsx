import { memo } from 'react';

import { isHero, isSpecial } from '../../game/catalog.js';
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
  const kind = special ? ' forecast' : isHero(c) ? ' hero' : '';
  const tint = c.weather != null ? ' w' + c.weather : '';
  return (
    <div className={'fullcard' + kind + tint}>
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
