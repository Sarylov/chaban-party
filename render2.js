const icon=k=>'<svg aria-hidden="true"><use href="#'+k+'"/></svg>',pic=c=>isWeather(c)?'var(--weather'+c.weather+')':c.photo?'url('+c.photo+')':'var(--p'+c.i+')';
const skillIcons=['friends','voice','arrive','plus','soloist','change','guard','night'];
const skillIcon=c=>isWeather(c)?cardIcon(c):icon(skillIcons[c.a]);
function small(c,id,kind='handcard',n=c.n,side=-1){
 if(isWeather(c))return '<button class="small '+kind+' weatherCard w'+c.weather+(kind==='handcard'&&id===selected?' chosen':'')+'" data-id="'+id+'" data-weather="'+c.weather+'" title="'+c.name+' · '+c.description+'" aria-label="'+c.name+' · Погода" style="background-image:'+pic(c)+'"><b class="weatherBadge">'+cardIcon(c)+'</b><span>'+c.name+'</span></button>'
 return '<button class="small '+kind+' r'+c.r+(kind==='handcard'&&id===selected?' chosen':'')+'" data-id="'+id+'" data-side="'+side+'" title="'+esc(c.name+' · '+rows[c.r]+' · '+c.title)+'" aria-label="'+esc(c.name)+' '+n+' '+rows[c.r]+' · '+esc(c.title)+'" style="background-image:'+pic(c)+'"><b class="power '+(n>c.n?'green':n<c.n?'red':'')+'">'+n+'</b><i>'+icon(icons[c.r])+'</i>'+(kind==='galleryCard'?'':'<em class="ability" aria-hidden="true">'+skillIcon(c)+'</em>')+'<span>'+esc(c.name)+'</span></button>'
}
function portrait(c){
 if(isWeather(c))return '<article class="portrait forecast w'+c.weather+'"><div class="art" style="background-image:'+pic(c)+'"><div class="caption"><strong>'+c.name+'</strong></div></div><div class="paper"><b>Погода</b>'+describe(c)+'</div></article>'
 return '<article class="portrait r'+c.r+'"><div class="art" style="background-image:'+pic(c)+'"><b class="power">'+c.n+'</b><div class="ribbon">'+icon(icons[c.r])+'</div><div class="caption"><strong>'+esc(c.name)+'</strong><span>'+icon(icons[c.r])+rows[c.r]+'</span></div></div><div class="paper"><b>'+esc(c.title)+'</b><div>'+powers[c.a][1]+'</div><em>«'+esc(c.q)+'»</em></div></article>'
}
function hideHint(){ $('#cardHint').hidden=true }
function showHint(btn){
 if(!btn||!btn.isConnected||cover||choosing||$('#modal').open||document.body.classList.contains('dragging'))return;
 const hint=$('#cardHint'),c=cards[btn.dataset.id];
 hint.innerHTML='<strong>'+esc(c.name)+'</strong> · '+(isWeather(c)?'Погода':rows[c.r])+'<b>'+skillIcon(c)+esc(c.title)+'</b>'+describe(c);
 hint.hidden=false;
 const rect=btn.getBoundingClientRect(), left=rect.left+rect.width/2-hint.offsetWidth/2;
 hint.style.left=Math.max(8,Math.min(innerWidth-hint.offsetWidth-8,left))+'px';
 hint.style.top=Math.max(6,rect.top-hint.offsetHeight-14)+'px'
}
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideHint()});
window.addEventListener('scroll',hideHint,true);
window.addEventListener('resize',hideHint);
// При смене выделения положение карт и счёт не меняются.
function selectCard(id){
 if(selected===id)return;
 selected=id;hideHint();
 flushSync(()=>tableRoot.render(<Table scores={boardScores}/>))
}
function render(scores=evaluate()){
 boardScores=scores;
 const previous=boardRects();
 hideHint();
 flushSync(()=>tableRoot.render(<Table scores={scores}/>));
 settleBoard(previous);
 if(cover){popup('Смена игрока','<div class="summary"><h2>'+name(turn)+'</h2><p>Передайте устройство следующему игроку.</p><button class="gold" id="reveal">Открыть руку</button></div>',true);
 $('#reveal').onclick=()=>{closePopup();cover=false;render();if(redraw[actor]){redraw[actor]=false;carousel(selected,true)}}}
}
let toastTimer;
function notify(s){clearTimeout(toastTimer);$('#notice').hidden=false;$('#notice').textContent=s;toastTimer=setTimeout(()=>$('#notice').hidden=true,3300)}
function closePopup(){$('#modal').close();closeViewerRoot()}
function popup(title,body,locked=false,wide=false){
 closeViewerRoot();hideHint();const m=$('#modal');m.className=wide?'wide':'';m.innerHTML='<div class="head"><h2>'+title+'</h2>'+(!locked?'<button id="close" aria-label="Закрыть">×</button>':'')+'</div><div class="content">'+body+'</div>';
 m.oncancel=e=>{if(locked)e.preventDefault()};m.onclick=e=>{if(!locked&&e.target===m)closePopup()};
 if(!locked)$('#close').onclick=closePopup;
 if(!m.open)m.showModal();m.scrollTop=0
}
function historyView(){
 popup('История ходов',log.length?log.map(([r,s,t,v])=>'<div class="entry"><small>'+r+'</small><span>'+s+'</span><b>'+esc(t)+'</b><span>'+v+'</span></div>').join(''):'Здесь появятся сыгранные карты и счёт после каждого хода.')
}
const showRules=()=>popup('Как играть',`<section class="help">
<h3>Выиграйте два раунда</h3>
<p>Соберите колоду из 12 или более карт. В начале партии вы получаете 10 карт, со Сказителем — 11. Число замен зависит от остатка колоды. Перед своим первым ходом можно заменить до двух карт на запасные. Листайте карты свайпом влево или вправо, колёсиком мыши или стрелками. На раздаче пробел или Enter заменяет выбранную карту. Esc завершает раздачу без дальнейших замен. Новых карт между раундами не будет.</p>
<h3>Разыграйте карту или спасуйте</h3>
<p>Перетащите карту из руки в подсвеченный ряд на своей половине стола. Чтобы отменить ход, отпустите её за пределами ряда или нажмите Esc. Можно также выбрать карту и нажать на подсвеченный ряд. На телефоне коснитесь карты и нажмите «Сыграть». Число на карте — её сила. Золотой значок показывает ряд, светлый — способность. Наведите курсор на карту или откройте её, чтобы узнать эффект. Эффекты действуют до конца раунда. Нажмите на карту на столе, чтобы узнать подробности. Для увеличения нажмите на выбранную карту ещё раз или используйте Z. Рядом с лидером видны сумма очков, число карт в руке и оставшиеся рубины. Нажмите на число карт, чтобы посмотреть колоду и отбой. Стрелками можно выбрать карту, Enter разыгрывает её.</p>
<h3>Карты погоды</h3><p>Погода приходит в руку при раздаче. Перетащите карту погоды на подсвеченный ряд любой стороны или выберите её и нажмите на этот ряд. «Мороз» действует на ближний бой, «Мгла» на стрелков, «Ливень» на осаду. Базовая сила карт в таком ряду у обоих игроков становится равна 1. Бонусы и штрафы применяются после этого.</p><p>Разные эффекты действуют одновременно. Повторный эффект не усиливается. «Ясное небо» можно положить на любой ряд, чтобы снять всю непогоду. В конце раунда погода сбрасывается.</p><h3>Лидер</h3><p>В колоде нажмите на портрет лидера, чтобы выбрать умение. Активное умение можно применить один раз за партию вместо карты из руки. Нажмите на своего лидера и подтвердите ход. Усиление ряда действует и на карты, которые попадут в него позже в этом раунде. Пассивное умение Сказителя срабатывает при раздаче. Нажмите на лидера соперника, чтобы проверить его умение.</p><h3>Все в сборе</h3>
<p>Бонус «${clans[faction][0]}». ${clans[faction][2]} Ряды расположены зеркально. Голосовое действует и на будущие карты, но не снижает силу ниже нуля.</p>
<h3>Когда пасовать</h3>
<p>Пас завершает ваши ходы до конца раунда. Соперник может продолжать. Когда оба спасуют или исчерпают доступные ходы, победит тот, у кого больше очков. Стол очищается, победитель ходит первым.</p>
<p>За поражение теряется рубин. При равенстве очков каждый теряет по рубину и получает по победе. Если у обоих две победы, партия завершается вничью.</p>
<h3>Свои карты</h3><p>Нажмите на перо в углу карты в коллекции или колоде. В редакторе выберите «Вся коллекция», чтобы добавить друга, загрузить карты или скачать копию коллекции.</p></section>`);



