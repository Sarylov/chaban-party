import { pic } from '../cards/presentation.js';
import { createRoot } from 'react-dom/client';
import { $ } from '../../browser/dom.js';
import { specials } from '../../game/roster.js';
import { factions, factionLeaders } from '../../game/factions.js';
import { Icon } from '../cards/Card.jsx';
import { popup, mountDialog, closePopup } from './modal.js';

export function Crest({ faction }) {
  const { color, icon } = factions[faction];
  return (
    <span className="shield" style={{ '--cloth': color }}>
      <Icon id={icon} />
    </span>
  );
}

export function chooseFaction(chosen, select) {
  popup('Выбор фракции', '<div id="factions"></div>');
  $('#modal').className = 'factionPicker';
  const root = createRoot($('#factions'));
  mountDialog(() => root.unmount());
  root.render(
    <>
      {factions.map(({ name, color, rule, leader }, f) => (
        <button
          key={name}
          data-faction={f}
          aria-pressed={f === chosen}
          style={{ '--cloth': color, '--art': pic(factionLeaders[f], true) }}
          onClick={() => {
            select(f);
            closePopup();
          }}
        >
          <span className="clanPortrait">
            <Crest faction={f} />
          </span>
          <span className="clanText">
            <b>{name}</b>
            <span>{rule}</span>
            <small>
              {leader.name} · {leader.skill}
            </small>
            <span className="clanCards">
              {specials[f].slice(0, 3).map((c) => (
                <span
                  key={c.key}
                  style={{ backgroundImage: pic(c, true) }}
                  title={c.name + ' · ' + c.description}
                  aria-label={c.name}
                />
              ))}
            </span>
          </span>
        </button>
      ))}
      <p>У каждой фракции пять лидеров. Состав колоды сохраняется отдельно для каждого.</p>
    </>,
  );
}
