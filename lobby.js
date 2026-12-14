const clans=[['Свой круг','У костра','Соберите друзей во всех трёх рядах и получите 4 очка.'],['Ночной дозор','Сова','Получите 3 очка, если в ряду стрелков есть хотя бы двое друзей.'],['Гости таверны','Хозяин','Получите 2 очка за каждый ряд с двумя или более друзьями.']];
let faction=0,mode=false,leaderIndex=0,matchFaction=0,choosing=true,redraw,focusCard=0;

const deckList=()=>library.filter(c=>!c.reserve);
try{const opt=JSON.parse(localStorage.getItem('table-v2'));if(opt&&clans[opt.f]&&leaders[opt.l]){faction=opt.f;leaderIndex=opt.l;if(leaders[opt.second])secondLeader=opt.second}}catch{}
function reserveBonus(g){return matchFaction===0?(g.every(a=>a.length)?4:0):matchFaction===1?(g[1].length>=2?3:0):2*g.filter(a=>a.length>=2).length}
function gameCard(c){
 if(isWeather(c))return weatherCard(c);
 return '<div class="fullcard"><div class="picture" style="background-image:'+pic(c)+'"><div class="seal"><b>'+c.n+'</b><i>'+icon(icons[c.r])+'</i><em>'+skillIcon(c)+'</em><span>✦</span></div></div><div class="quote"><b>'+esc(c.name)+'</b><span>«'+esc(c.q)+'»</span></div></div>'
}
function moveCard(i){
 const list=library.slice();
 list[i]={...list[i],reserve:!list[i].reserve};
 if(persistList(list)){const old=deckRects();tone(352);configure();arrangeDeck(old,i)}
}
let lastSettings;
function configure(){
 $('#lobby').dataset.f=faction;
 flushSync(()=>lobbyRoot.render(<Lobby items={library} boss={leaders[leaderIndex]}/>));
 const next=JSON.stringify({f:faction,l:leaderIndex,second:secondLeader});
 if(next!==lastSettings)try{localStorage.setItem('table-v2',next);lastSettings=next}catch{}
}
function showDeckGuide(){popup('Как собрать колоду','<p>Перетащите карту в соседнюю колонку или нажмите на неё. На телефоне проведите по карте вбок. Вертикальный свайп прокручивает список. Для партии выберите хотя бы 12 карт. Погода занимает место в колоде и в руке. Добавляйте или убирайте её так же, как друзей. Вы получите 10 карт, со Сказителем — 11. Для двух замен в колоде должно остаться хотя бы две карты.</p><p>Нажмите на перо в углу карты, чтобы изменить её. В редакторе можно перейти ко всей коллекции, добавить друга и сохранить копию карт. Нажмите на портрет лидера, чтобы выбрать умение.</p>');}
function enterLobby(){
 hideHint();clearTimeout(timer);choosing=true;closePopup();flushSync(()=>tableRoot.render(null));document.body.classList.add('preparing');$('main').inert=true;$('header').inert=true;$('#lobby').hidden=false;configure()
}
function launch(){
 if(deckList().length<12)return;
 choosing=false;document.body.classList.remove('preparing');$('#lobby').hidden=true;flushSync(()=>lobbyRoot.render(null));$('main').inert=false;$('header').inert=false;
 document.documentElement.style.setProperty('--cloth',['#234d91','#633d85','#892031'][faction]);matchFaction=faction;start(mode)
}
$('#modal').addEventListener('close',()=>{if(choosing)configure()});
enterLobby();
