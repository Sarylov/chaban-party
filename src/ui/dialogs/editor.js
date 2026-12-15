import { createElement } from 'react';
import { createRoot } from 'react-dom/client';

import { $, $$, esc } from '../../browser/dom.js';
import { popup, closePopup, mountDialog } from './modal.js';
import { portrait, icon, galleryCard } from '../cards/presentation.js';
import { isWeather, rows, powers, originals } from '../../game/catalog.js';
import { Face } from '../cards/Card.jsx';
import { library, saveList } from '../../browser/storage.js';
import { download, resizePhoto } from '../../browser/files.js';
import { validate, suggest } from '../../game/collection.js';

function collection() {
  popup(
    'Мои карты · ' + library.length,
    `<div class="tools">
   <button id="add" class="gold">+ Добавить друга</button>
   <button class="outline" id="download">Скачать все карты</button>
   <button class="outline" id="upload">Загрузить все карты</button>
   <input id="import" type="file" accept=".json" hidden></div>
 <p>Нажмите на друга, чтобы изменить карту. Погодные карты можно посмотреть и добавить в колоду на экране выбора. В этом окне можно скачать или загрузить всю коллекцию с фотографиями и цитатами.</p>
 <div class="gallery">${library.map(galleryCard).join('')}</div>
 <div class="tools">
   <button class="outline" id="startGame">К выбору колоды</button>
 </div>`,
    false,
    true,
  );
  $$('.galleryCard').forEach((b) => (b.onclick = () => editor(+b.dataset.id)));
  $('#add').onclick = () => editor(library.length);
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
      const list = validate(JSON.parse(await file.text()));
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
  if (isWeather(library[id])) {
    popup(
      'Карта погоды',
      `<div class="single">${portrait(library[id])}</div>
     <div class="tools">
       <button id="weatherBack" class="outline">К коллекции</button>
     </div>`,
    );
    $('#weatherBack').onclick = collection;
    return;
  }
  const fresh = id === library.length,
    item = fresh ? { ...originals[id % 24], name: '', q: '', reserve: false } : { ...library[id] };
  const opts = (arr, s) =>
    arr
      .map(
        (v, i) =>
          '<option value="' + i + '" ' + (i === s ? 'selected' : '') + '>' + v + '</option>',
      )
      .join('');
  popup(
    fresh ? 'Новый друг' : 'Изменить карту',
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
 <div class="pair">
   <label>Ряд<select id="row">${opts(rows, item.r)}</select></label>
   <label>Сила<input required type="number" min="1" max="10" id="strength" value="${item.n}"></label></div>
 <label>Цитата или описание<textarea id="quote" maxlength="110" rows="3" placeholder="Вставьте одну фразу из беседы">${esc(item.q)}</textarea></label>
 <button type="button" class="link" id="suggest">${icon('quill')}Подобрать эффект по словам</button>
 <label>Эффект<select id="skill">${opts(
   powers.map((p) => p[0]),
   item.a,
 )}</select></label>
 <div id="description"></div>
   <label>Название способности<input required id="title" maxlength="32" value="${esc(item.title)}"></label>
 <div class="tools">
   <button class="gold" id="save">Сохранить</button>
   <button type="button" class="outline" id="back">Назад</button>${!fresh && library.length > 12 ? '<button type="button" class="outline" id="remove">Удалить</button>' : ''}</div>
 <small>Коллекция хранится в браузере. В сетевой игре друг получает выбранные карты с фото и цитатами. Для переноса на другое устройство выберите «Вся коллекция» и скачайте карты.</small></form></div>`,
    false,
    true,
  );
  const preview = createRoot($('#preview'));
  mountDialog(() => preview.unmount());
  const update = () => {
    item.name = $('#nickname').value.trim();
    item.q = $('#quote').value.trim();
    item.title = $('#title').value.trim();
    item.r = +$('#row').value;
    item.a = +$('#skill').value;
    item.n = +$('#strength').value;
    $('#description').textContent = powers[item.a][1];
    const card = {
      ...item,
      name: item.name || 'Ваш друг',
      q: item.q || 'Фраза из беседы',
      n: Math.min(10, Math.max(1, item.n)),
    };
    preview.render(createElement(Face, { card }));
  };
  $('form').oninput = update;
  $('#skill').onchange = () => {
    $('#title').value = powers[+$('#skill').value][0];
    update();
  };
  $('#suggest').onclick = () => {
    if (!item.q) return $('#quote').focus();
    $('#skill').value = suggest(item.q);
    $('#skill').onchange();
  };
  $('#shuffle').onclick = () => {
    item.photo = '';
    item.i = (item.i + 1) % 24;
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
  if ($('#remove'))
    $('#remove').onclick = () => {
      if (confirm('Удалить эту карту?') && saveList(library.filter((c, i) => i !== id)))
        collection();
    };
  $('form').onsubmit = (e) => {
    e.preventDefault();
    update();
    let list = library.slice();
    list[id] = item;
    if (saveList(list)) {
      closePopup();
    }
  };
  update();
}
