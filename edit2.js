function validate(list){
 if(!Array.isArray(list)||list.length<12||list.length>64)throw Error('Нужно не менее 12 карт.');
 const seen=new Set();
 const checked=list.map(item=>{
 if(isWeather(item)){
  if(!forecasts[item.weather]||seen.has(item.weather))throw Error('Проверьте карты погоды.');
  seen.add(item.weather);
  return {...forecasts[item.weather],reserve:!!item.reserve}
 }
 const {name,n,r,a,q,i,title,photo,reserve}=item;
 if(![name,title,q,photo].every(v=>typeof v==='string')||!name.trim()||!title.trim()||name.length>22||title.length>32||q.length>110||![n,r,a,i].every(Number.isInteger)||n<1||n>10||!rows[r]||!powers[a]||!originals[i]||photo.length>220000||photo&&!/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(photo))throw Error('Не удалось прочитать карту.');
 return {name,n,r,a,q,i,title,photo,reserve:!!reserve}
 })
 if(checked.length-seen.size>60)throw Error('Можно добавить не более 60 друзей.');
 return checked
}
function completeCollection(list,legacy=false){
 const active=legacy&&!list.some(isWeather);
 return [...forecasts.map(c=>list.find(x=>x.weather===c.weather)||{...c,reserve:!active}),...list.filter(c=>!isWeather(c))]
}
try{const saved=localStorage.getItem(key);if(saved)library=completeCollection(validate(JSON.parse(saved)),true)}catch{}
function saveList(list){
 try{list=validate(list)}catch(e){alert(e.message);return false}
 return persistList(completeCollection(list))
}
function persistList(list){
 library=list;
 try{localStorage.setItem(key,JSON.stringify(library))}catch{alert('Браузер не смог сохранить колоду. Скачайте её, чтобы не потерять изменения.')}
 return true
}
function download(deck){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(deck)],{type:'application/json'}));a.download='Чабан Пати — колода.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
function collection(){
 popup('Мои карты · '+library.length,`<div class="tools"><button id="add" class="gold">+ Добавить друга</button><button class="outline" id="download">Скачать все карты</button><button class="outline" id="upload">Загрузить все карты</button><input id="import" type="file" accept=".json" hidden></div>
 <p>Нажмите на друга, чтобы изменить карту. Погодные карты можно посмотреть и добавить в колоду на экране выбора. В этом окне можно скачать или загрузить всю коллекцию с фотографиями и цитатами.</p>
 <div class="gallery">`+library.map((c,i)=>small(c,i,'galleryCard')).join('')+'</div><div class="tools"><button class="outline" id="startGame">К выбору колоды</button></div>',false,true);
 $$('.galleryCard').forEach(b=>b.onclick=()=>editor(+b.dataset.id));
 $('#add').onclick=()=>editor(library.length);$('#startGame').onclick=()=>{closePopup();configure()};
 $('#download').onclick=()=>download(library);$('#upload').onclick=()=>$('#import').click();
 $('#import').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{if(file.size>12000000)throw Error();const list=validate(JSON.parse(await file.text()));
 if(confirm('Заменить всю коллекцию загруженной? Карт в файле — '+list.length+'.')&&saveList(list))collection()
 }catch{alert('Выберите JSON-файл колоды, сохранённый в игре.')}e.target.value=''
 }
}
function suggest(q){
 if(/голосов|короч|двух слов|слушай|сейчас расскажу/i.test(q)||q.length>85)return 1;
 if(/выхож|опозд|минут|еду|в пути|почти|уже тут/i.test(q))return 2;
 if(/спит|спать|ноч|утр|поздно/i.test(q))return 7;
 if(/кто|собира|го |давайте|встреч|созвон/i.test(q))return 3;
 if(/молчу|чита|тихо|тишин/i.test(q))return 4;
 if(/ответ|сам ты|мем|зато|а вот/i.test(q))return 5;
 if(/телефон|связ|интернет|офлайн/i.test(q))return 6;return 0
}
async function resizePhoto(file){
 if(!['image/jpeg','image/webp','image/png'].includes(file.type)||file.size>20000000)throw Error();
 const img=await createImageBitmap(file),can=document.createElement('canvas');can.width=360;can.height=480;
 const scale=Math.max(can.width/img.width,can.height/img.height),w=img.width*scale,h=img.height*scale;
 can.getContext('2d').drawImage(img,(360-w)/2,(480-h)/2,w,h);img.close();return can.toDataURL('image/jpeg',.84)
}
function editor(id){
 if(isWeather(library[id])){
   popup('Карта погоды','<div class="single">'+portrait(library[id])+'</div><div class="tools"><button id="weatherBack" class="outline">К коллекции</button></div>');
   $('#weatherBack').onclick=collection;return
 }
 const fresh=id===library.length,item=fresh?{...originals[id%24],name:'',q:'',reserve:false}:{...library[id]};
 const opts=(arr,s)=>arr.map((v,i)=>'<option value="'+i+'" '+(i===s?'selected':'')+'>'+v+'</option>').join('');
 popup(fresh?'Новый друг':'Изменить карту',`<div class="editor"><div><div class="single" id="preview"></div><div class="tools"><button id="photo" class="outline">Загрузить фото</button><input id="image" type="file" accept="image/png,image/jpeg,image/webp" hidden><button class="outline" id="shuffle">Другой портрет</button><button class="outline" id="browseLibrary">Вся коллекция</button></div></div>
 <form><label>Имя или прозвище<input id="nickname" required maxlength="22" value="${esc(item.name)}" placeholder="Например, Саныч"></label>
 <div class="pair"><label>Ряд<select id="row">${opts(rows,item.r)}</select></label><label>Сила<input required type="number" min="1" max="10" id="strength" value="${item.n}"></label></div>
 <label>Цитата или описание<textarea id="quote" maxlength="110" rows="3" placeholder="Вставьте одну фразу из беседы">${esc(item.q)}</textarea></label>
 <button type="button" class="link" id="suggest">${icon('quill')}Подобрать эффект по словам</button>
 <label>Эффект<select id="skill">${opts(powers.map(p=>p[0]),item.a)}</select></label>
 <div id="description"></div><label>Название способности<input required id="title" maxlength="32" value="${esc(item.title)}"></label>
 <div class="tools"><button class="gold" id="save">Сохранить</button><button type="button" class="outline" id="back">Назад</button>${!fresh&&library.length>12?'<button type="button" class="outline" id="remove">Удалить</button>':''}</div>
 <small>Фото и текст остаются в вашем браузере. Для переноса на другое устройство выберите «Вся коллекция» и скачайте карты.</small></form></div>`,false,true);
 const update=()=>{
 item.name=$('#nickname').value.trim();item.q=$('#quote').value.trim();item.title=$('#title').value.trim();item.r=+$('#row').value;item.a=+$('#skill').value;item.n=+$('#strength').value;
 $('#description').textContent=powers[item.a][1];$('#preview').innerHTML=gameCard({...item,name:item.name||'Ваш друг',q:item.q||'Фраза из беседы',n:Math.min(10,Math.max(1,item.n))})
 };
 $('form').oninput=update;$('#skill').onchange=()=>{$('#title').value=powers[+$('#skill').value][0];update()};
 $('#suggest').onclick=()=>{if(!item.q)return $('#quote').focus();$('#skill').value=suggest(item.q);$('#skill').onchange()};
 $('#shuffle').onclick=()=>{item.photo='';item.i=(item.i+1)%24;update()};
 $('#photo').onclick=()=>$('#image').click();
 $('#image').onchange=async ev=>{const f=ev.target.files[0];if(!f)return;const save=$('#save');save.disabled=true;
 try{const photo=await resizePhoto(f);if(save.isConnected){item.photo=photo;update()}}catch{alert('Выберите фото JPG, PNG или WebP до 20 МБ.')}finally{save.disabled=false}};
 $('#back').onclick=closePopup;
 $('#browseLibrary').onclick=collection;
 if($('#remove'))$('#remove').onclick=()=>{if(confirm('Удалить эту карту?')&&saveList(library.filter((c,i)=>i!==id)))collection()};
 $('form').onsubmit=e=>{e.preventDefault();update();let list=library.slice();list[id]=item;if(saveList(list)){closePopup();configure();const target=document.querySelector('[data-edit="'+id+'"]');target?.scrollIntoView({block:'nearest'});}};
 update()
}

function zoom(id){carousel(id,false)}
