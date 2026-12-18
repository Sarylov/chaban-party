import { esc } from '../../browser/dom.js';
import { describe, isHero, isSpecial, rows } from '../../game/catalog.js';

export const icons = ['swords', 'bow', 'tower'];
export const skillIcons = {
  AGILE: 'change',
  MEDIC: 'plus',
  SPY: 'spy',
  BOOST: 'boost',
  HORN: 'horn',
  LINKED: 'bond',
  SUMMON: 'muster',
  MORPH: 'bear',
  MUSHROOM: 'growth',
  REBIRTH: 'rebirth',
  SCORCH: 'fire',
  SCORCH_MELEE: 'scorch-swords',
  SCORCH_RANGED: 'scorch-bow',
  SCORCH_SIEGE: 'scorch-tower',
};
export const icon = (id) => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
export const skillIcon = (card) =>
  isSpecial(card)
    ? icon(card.symbol)
    : skillIcons[card.effect]
      ? icon(skillIcons[card.effect])
      : '';

export const party = document.documentElement.dataset.edition === 'party';
export const reduxArt = (card, small = false) =>
  small ? `thumbs/${card.id}.webp` : `cards/${card.id}.png`;

export function pic(card, small = false) {
  if (!party) return `url(${reduxArt(card, small)})`;
  const portrait = card.portrait ?? card.i;
  return portrait == null ? `var(--weather${card.art})` : `var(--p${portrait})`;
}

// Разметка для отбоя и просмотра карты.
export function galleryCard(card, id) {
  const { name, r: row, n: power, title } = card;
  const weather = isSpecial(card);
  const kind = weather ? `weatherCard w${card.weather}` : `r${row}${isHero(card) ? ' hero' : ''}`;
  const hint = weather ? card.description : `${rows[row]} · ${title}`;
  const label = weather ? `${name} · Особая карта` : `${name} ${power} ${hint}`;
  const badge = weather
    ? `<b class="weatherBadge">${skillIcon(card)}</b>`
    : `<b class="power">${power}</b><i>${icon(icons[row])}</i>`;
  return `<button class="small galleryCard ${kind}" data-id="${id}"
  ${weather ? 'data-weather="' + card.weather + '"' : ''} title="${esc(name + ' · ' + hint)}"
  aria-label="${esc(label)}" style="background-image:${pic(card, true)}">
  ${badge}<span>${esc(name)}</span>
 </button>`;
}

export function portrait(card) {
  const { name, r: row, n: power, title, q: quote } = card;
  const weather = isSpecial(card);
  const kind = weather ? `forecast w${card.weather}` : `r${row}${isHero(card) ? ' hero' : ''}`;
  const rowIcon = weather ? '' : icon(icons[row]);
  const badge = weather ? '' : `<b class="power">${power}</b><div class="ribbon">${rowIcon}</div>`;
  const caption = weather ? '' : `<span>${rowIcon}${rows[row]}</span>`;
  const paper = `<b>${esc(title)}</b><div>${esc(describe(card))}</div><em>${esc(quote)}</em>`;
  return `<article class="portrait ${kind}">
   <div class="art" style="background-image:${pic(card)}">
    ${badge}<div class="caption"><strong>${esc(name)}</strong>${caption}</div>
   </div>
   <div class="paper">${paper}</div>
 </article>`;
}
