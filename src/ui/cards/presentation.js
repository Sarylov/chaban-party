import { esc } from '../../browser/dom.js';
import { describe, isSpecial, rows } from '../../game/catalog.js';

export const icons = ['swords', 'bow', 'tower'];
export const skillIcons = [
  'friends',
  'voice',
  'arrive',
  'plus',
  'soloist',
  'change',
  'guard',
  'night',
  'fox',
  'owl',
  'cup',
  'cards',
  'plus',
  'friends',
  'change',
  'fire',
  'star',
  'swords',
  'guard',
  'cloud',
  'history',
];
export const icon = (id) => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
export const skillIcon = (card) => icon(isSpecial(card) ? card.symbol : skillIcons[card.a]);

export function pic(card) {
  if (isSpecial(card)) return `var(--weather${card.art ?? card.weather})`;
  return card.photo ? `url(${card.photo})` : `var(--p${card.i})`;
}

// Разметка для галереи и отбоя. Данные пользовательских карт проходят через esc.
export function galleryCard(card, id) {
  const { name, r: row, n: power, title } = card;
  const weather = isSpecial(card);
  const kind = weather ? `weatherCard w${card.weather}` : `r${row}`;
  const hint = weather ? card.description : `${rows[row]} · ${title}`;
  const label = weather ? `${name} · Особая карта` : `${name} ${power} ${hint}`;
  const badge = weather
    ? `<b class="weatherBadge">${skillIcon(card)}</b>`
    : `<b class="power">${power}</b><i>${icon(icons[row])}</i>`;
  return `<button class="small galleryCard ${kind}" data-id="${id}"
  ${weather ? 'data-weather="' + card.weather + '"' : ''} title="${esc(name + ' · ' + hint)}"
  aria-label="${esc(label)}" style="background-image:${pic(card)}">
  ${badge}<span>${esc(name)}</span>
 </button>`;
}

export function portrait(card) {
  const { name, r: row, n: power, title, q: quote } = card;
  const weather = isSpecial(card);
  const kind = weather ? `forecast w${card.weather}` : `r${row}`;
  const rowIcon = weather ? '' : icon(icons[row]);
  const badge = weather ? '' : `<b class="power">${power}</b><div class="ribbon">${rowIcon}</div>`;
  const caption = weather ? '' : `<span>${rowIcon}${rows[row]}</span>`;
  const paper = weather
    ? `<b>Особая карта</b>${describe(card)}`
    : `<b>${esc(title)}</b><div>${describe(card)}</div><em>«${esc(quote)}»</em>`;
  return `<article class="portrait ${kind}">
   <div class="art" style="background-image:${pic(card)}">
    ${badge}<div class="caption"><strong>${esc(name)}</strong>${caption}</div>
   </div>
   <div class="paper">${paper}</div>
 </article>`;
}
