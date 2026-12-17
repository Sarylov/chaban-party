import { createElement } from 'react';
import { createRoot } from 'react-dom/client';

import { $, $$, esc } from '../../browser/dom.js';
import { popup, closePopup, mountDialog } from './modal.js';
import { portrait, galleryCard } from '../cards/presentation.js';
import { isSpecial, rows, describe } from '../../game/catalog.js';
import { Face } from '../cards/Card.jsx';
import { library, saveList } from '../../browser/storage.js';
import { download, resizePhoto } from '../../browser/files.js';
import { collection as templates } from '../../game/roster.js';

function collection() {
  popup(
    'Мои карты · ' + library.length,
    `<div class="tools">
   <button class="outline" id="download">Скачать все карты</button>
   <button class="outline" id="upload">Загрузить все карты</button>
   <input id="import" type="file" accept=".json" hidden></div>
 <p>Выберите карту для своего друга. Имя, цитата и фото меняются отдельно от игровых характеристик. Здесь можно скачать или загрузить коллекцию.</p>
 <div class="gallery">${library.map(galleryCard).join('')}</div>
 <div class="tools">
   <button class="outline" id="startGame">К выбору колоды</button>
 </div>`,
    false,
    true,
  );
  $$('.galleryCard').forEach((b) => (b.onclick = () => editor(+b.dataset.id)));
  $('#startGame').onclick = () => {
    closePopup();
  };
  $('#download').onclick = () => download(library);
  $('#upload').onclick = () => $('#import').click();
  $('#import').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      if (file.size > 12000000) throw Error();
      const list = JSON.parse(await file.text());
      if (!Array.isArray(list) || !list.length || !list.every((c) => c?.name)) throw Error();
      if (
        confirm('Заменить всю коллекцию загруженной? Карт в файле — ' + list.length + '.') &&
        saveList(list)
      )
        collection();
    } catch {
      alert('Выберите JSON-файл колоды, сохранённый в игре.');
    }
    e.target.value = '';
  };
}

export function editor(id) {
  if (isSpecial(library[id])) {
    popup(
      'Особая карта',
      `<div class="single">${portrait(library[id])}</div>
     <div class="tools">
       <button id="weatherBack" class="outline">К коллекции</button>
     </div>`,
    );
    $('#weatherBack').onclick = collection;
    return;
  }
  const item = { ...library[id] };
  popup(
    'Изменить карту',
    `<div class="editor">
  <div>
  <div class="single" id="preview"></div>
  <div class="tools">
   <button id="photo" class="outline">Загрузить фото</button>
   <input id="image" type="file" accept="image/png,image/jpeg,image/webp" hidden>
   <button class="outline" id="shuffle">Другой портрет</button>
   <button class="outline" id="browseLibrary">Вся коллекция</button></div></div>
 <form>
   <label>Имя или прозвище<input id="nickname" required maxlength="22" value="${esc(item.name)}" placeholder="Например, Саныч"></label>
 <p>${rows[item.r]} · Сила ${item.n} · ${esc(item.title)}</p>
 <p>${esc(describe(item))}</p>
 <label>Цитата или описание<textarea id="quote" maxlength="110" rows="3" placeholder="Вставьте одну фразу из беседы">${esc(item.q)}</textarea></label>
 <div class="tools">
   <button class="gold" id="save">Сохранить</button>
   <button type="button" class="outline" id="back">Назад</button>
   <button type="button" class="outline" id="resetLook">Вернуть оригинал</button></div>
 <small>Коллекция хранится в браузере. В сетевой игре друг получает выбранные карты с фото и цитатами. Для переноса на другое устройство выберите «Вся коллекция» и скачайте карты.</small></form></div>`,
    false,
    true,
  );
  const preview = createRoot($('#preview'));
  mountDialog(() => preview.unmount());
  const update = () => {
    item.name = $('#nickname').value.trim();
    item.q = $('#quote').value.trim();
    const card = {
      ...item,
      name: item.name || 'Ваш друг',
      q: item.q || 'Фраза из беседы',
    };
    preview.render(createElement(Face, { card }));
  };
  $('form').oninput = update;
  $('#resetLook').onclick = () => {
    Object.assign(item, templates[id]);
    $('#nickname').value = item.name;
    $('#quote').value = item.q;
    update();
  };
  $('#shuffle').onclick = () => {
    item.photo = '';
    item.i = (item.i + 1) % 36;
    update();
  };
  $('#photo').onclick = () => $('#image').click();
  $('#image').onchange = async (ev) => {
    const f = ev.target.files[0];
    if (!f) return;
    const save = $('#save');
    save.disabled = true;
    try {
      const photo = await resizePhoto(f);
      if (save.isConnected) {
        item.photo = photo;
        update();
      }
    } catch {
      alert('Выберите фото JPG, PNG или WebP до 20 МБ.');
    } finally {
      save.disabled = false;
    }
  };
  $('#back').onclick = closePopup;
  $('#browseLibrary').onclick = collection;
  $('form').onsubmit = (e) => {
    e.preventDefault();
    update();
    const list = library.slice();
    list[id] = item;
    if (saveList(list)) {
      closePopup();
    }
  };
  update();
}
