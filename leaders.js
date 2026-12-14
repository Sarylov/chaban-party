// Порядок первых трёх лидеров сохранён для ранее выбранных портретов.
const leaders=[
 {portrait:2,name:'Староста',skill:'Все на сбор',row:0,description:'Удваивает силу вашего ближнего ряда до конца раунда.'},
 {portrait:4,name:'Провидица',skill:'Просвет',clear:true,description:'Снимает всю непогоду с обеих сторон поля.'},
 {portrait:10,name:'Кузнец',skill:'Двойная закалка',row:2,description:'Удваивает силу ваших осадных карт до конца раунда.'},
 {portrait:6,name:'Следопыт',skill:'Зоркий глаз',row:1,description:'Удваивает силу ваших стрелков до конца раунда.'},
 {portrait:0,name:'Сказитель',skill:'Ещё один гость',passive:true,description:'В начале партии вы получаете 11 карт вместо 10.'}
];
const botLeader=3;
let secondLeader=botLeader, captains, drawPiles;
const startingCount=s=>captains[s].passive?11:10;
const swapLimit=s=>Math.min(2,drawPiles[s].length);
const available=s=>!command[s]&&!captains[s].passive&&(!captains[s].clear||climate.size>0);
const portraitOf=c=>'<span class="leaderArt" style="background-image:var(--p'+c.portrait+')"></span>';
function chooseLeader(side=0){
 const chosen=side?secondLeader:leaderIndex;
 const tabs=mode?'<div class="leaderTabs">'+[0,1].map(s=>'<button data-seat="'+s+'" aria-pressed="'+(s===side)+'">Игрок '+(s+1)+' · '+leaders[s?secondLeader:leaderIndex].name+'</button>').join('')+'</div>':'';
 const options=leaders.map((c,i)=>'<button data-captain="'+i+'" aria-pressed="'+(i===chosen)+'">'+portraitOf(c)+'<span><b>'+c.name+'</b><small>'+(c.passive?'Пассивно':'Раз за партию')+'</small><span>'+c.description+'</span></span></button>').join('');
 popup('Выбор лидера',tabs+'<div class="leaderList">'+options+'</div>'+(mode?'<div class="tools"><button id="readyLeaders" class="gold">Готово</button></div>':''));
 $('#modal').className='leaderPicker';
 $$('[data-seat]').forEach(btn=>btn.onclick=()=>chooseLeader(+btn.dataset.seat));
 if(mode)$('#readyLeaders').onclick=closePopup;
 $$('[data-captain]').forEach(btn=>btn.onclick=()=>{
  if(side)secondLeader=+btn.dataset.captain;else leaderIndex=+btn.dataset.captain;
  if(mode)chooseLeader(side);else closePopup()
 })
}
function commander(s){
 const c=captains[s],own=s===actor,can=own&&!cover&&!ended&&!passed[s]&&turn===s&&available(s);
 const state=c.passive?'Пассивное умение сработало при раздаче.':command[s]?'Умение уже использовано в этой партии.':!own?'Соперник ещё может применить умение.':c.clear&&!climate.size?'Сейчас на поле нет непогоды.':turn!==s?'Дождитесь своего хода.':'Займёт ход. Карты останутся в руке.';
 popup('Лидер · '+name(s),'<div class="leaderDetail">'+portraitOf(c)+'<h3>'+c.name+' · '+c.skill+'</h3><p>'+c.description+'</p><p>'+state+'</p>'+(can?'<button id="activateLeader" class="gold">'+(c.clear?'Снять непогоду':'Усилить ряд ×2')+'</button>':'')+'</div>');
 if(can)$('#activateLeader').onclick=()=>{closePopup();act('leader')}
}
