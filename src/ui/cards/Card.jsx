import { memo } from 'react';

import { isHero, isSpecial } from '../../game/catalog.js';
import { party, pic, reduxArt, icons, skillIcons } from './presentation.js';

function Icon({ id }) {
  return (
    <svg aria-hidden="true">
      <use href={'#' + id} />
    </svg>
  );
}
const Face = memo(function CardFace({ card: c, lazy = false }) {
  const special = isSpecial(c);
  const kind = special ? ' forecast' : isHero(c) ? ' hero' : '';
  const tint = c.weather != null ? ' w' + c.weather : '';
  return (
    <div data-redux={c.id} className={'fullcard' + kind + tint}>
      <div className="picture" style={party ? { backgroundImage: pic(c) } : undefined}>
        {!party && (
          <img
            src={reduxArt(c, lazy)}
            loading={lazy ? 'lazy' : 'eager'}
            decoding="async"
            draggable={false}
            alt=""
          />
        )}
        <div className="seal">
          {!special && <b>{c.n}</b>}
          <i>
            <Icon id={special ? c.symbol : icons[c.r]} />
          </i>
          {!special && skillIcons[c.effect] && (
            <em title={c.title}>
              <Icon id={skillIcons[c.effect]} />
            </em>
          )}
          <span>✦</span>
        </div>
      </div>
      <div className={'quote' + (c.q.length + c.name.length > 88 ? ' longCopy' : '')}>
        <b>{c.name}</b>
        <span>{c.q}</span>
      </div>
    </div>
  );
});

export { Icon, Face };
