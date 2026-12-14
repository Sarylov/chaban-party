const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rows=['Ближний бой','Стрелки','Осада'], icons=['swords','bow','tower'];
const powers=[
 ['Душа компании','Даёт +2 каждому другому другу в своём ряду.'],
 ['Голосовое на 7 минут','Ослабляет каждую карту в таком же ряду соперника на 2.'],
 ['Я уже выхожу','Получает +4, если приходит в уже занятый вами ряд.'],
 ['Сбор объявлен','Получает +2 за каждый другой занятый вами ряд.'],
 ['Игра в молчанку','Получает +3, пока в своём ряду нет других друзей.'],
 ['Ответка','Получает +2 за каждую карту соперника в таком же ряду.'],
 ['Вне зоны доступа','Не теряет силу от голосовых соперника.'],
 ['Ночная смена','Получает +4 во втором и третьем раундах.']
];
const originals=[
 ['Макс',5,2,0,'Я взял гитару. Кто помнит второй куплет?'],
 ['Лера',4,0,3,'Голосуем за субботу. Кто молчит, тот едет.'],
 ['Боря',5,1,1,'Короче, если в двух словах…'],
 ['Соня',4,1,2,'Открыла дверь. Пока только в комнату.'],
 ['Ника',4,0,7,'А кто ещё не спит?'],
 ['Саня',5,1,0,'Столик на четверых. Нас всего одиннадцать.'],
 ['Мэй',4,2,5,'Я этот мем ещё с прошлой зимы храню.'],
 ['Лёша',5,0,4,'Я всё прочитал. Обе тысячи сообщений.'],
 ['Рома',4,0,2,'Уже на месте. А вы в каком городе?'],
 ['Мира',4,2,3,'Созвон через пять минут. Да, с камерой.'],
 ['Дядя Лев',8,1,6,'Телефон сел. Лучший вечер за год.'],
 ['Ася',5,2,7,'Утро начинается с просмотра ночного чата.'],
 ['Даня',5,0,0,'Знаю три аккорда. Этого хватит до утра.'],
 ['Вика',6,1,1,'Сейчас всё объясню одним сообщением.'],
 ['Тимур',8,2,6,'Я в море. Пишите голубиной почтой.'],
 ['Аня',4,0,3,'Давайте хотя бы на общее фото соберёмся.'],
 ['Лина',4,1,7,'Рано спать, мы ещё вчера не обсудили.'],
 ['Коля',5,2,2,'Кто последний, тот заказывает пиццу.'],
 ['Женя',4,1,5,'Продолжаем разговор спустя три года.'],
 ['Федя',5,2,4,'Я нашёл первое сообщение этой беседы.'],
 ['Ваня',4,0,2,'Взял всё по списку. Список остался дома.'],
 ['Зара',4,2,3,'Я создала беседу для тех, кто не читает беседу.'],
 ['Валера',6,0,6,'У меня уведомления с мая выключены.'],
 ['Юля',4,1,7,'Вы тоже слышали этот звук в четыре утра?']
].map(([name,n,r,a,q],i)=>({name,n,r,a,q,i,reserve:i>=12,title:powers[a][0],photo:''}));
let library=[...forecasts,...originals], cards, hands, field, passed,wins,round,turn,local,selected,swaps,played,ended,timer,cover,lastMove,actor,log=[],results=[],sound=false,ctx;
let boardScores;
const key='svoikrug-v2', randomList=()=>Array.from(cards.keys()).map(i=>[i,Math.random()]).sort((a,b)=>a[1]-b[1]).map(p=>p[0]);
function evaluate(f=field,effects=climate){
 const group=f.map(side=>rows.map((_,r)=>side.filter(id=>cards[id].r===r)));
 return group.map((g,s)=>{
 const active=g.filter(t=>t.length).length, bonus=reserveBonus(g), values={};
 const totals=g.map((ids,r)=>{
 const opp=group[1-s][r];
 const supports=ids.filter(i=>cards[i].a===0).length,penalty=2*opp.filter(i=>cards[i].a===1).length;
 return ids.reduce((res,id,k)=>{
 const c=cards[id], extra=[0,0,k?4:0,(active-1)*2,ids.length===1?3:0,opp.length*2,0,round>1?4:0][c.a];
 values[id]=Math.max(0,(effects.has(r)?1:c.n)+extra+2*(supports-(c.a===0))-(c.a===6?0:penalty))*(boost[s]===r?2:1);
 return res+values[id]},0)});
 return {totals,bonus,values,sum:totals.reduce((a,b)=>a+b,bonus),g}
 })
}
function name(s){return local?'Игрок '+(s+1):s?'Трактирщик':'Вы'}
function start(mode=false){
 clearTimeout(timer);local=mode; cards=deckList().slice();
 captains=[leaders[leaderIndex],leaders[local?secondLeader:botLeader]];
 drawPiles=[randomList(),randomList()];
 hands=drawPiles.map((pile,s)=>pile.splice(0,startingCount(s)));
 wins=[0,0];swaps=[0,0];played=[false,false];round=1;turn=0;redraw=[true,true];climate.clear();command=captains.map(c=>!!c.passive);grave=[[],[]];log=[];results=[];begin()
}
function begin(){
 clearWeather();boost=[-1,-1];passed=hands.map(h=>!h.length);field=[[],[]];ended=false;lastMove=null;
 if(passed[turn])turn=1-turn;
 if(passed.every(Boolean))return finish();
 prepare(local)
}
function prepare(hide,scores){
 actor=local?turn:0;selected=hands[actor][0]??null;cover=hide;
 render(scores);
 if(!hide&&actor===turn&&redraw[actor]){redraw[actor]=false;carousel(selected,true)}
 if(!local&&turn===1)timer=setTimeout(bot,920)
}
function bot(){
 if($('#modal').open){timer=setTimeout(bot,500);return}
 const scores=boardScores,[p,b]=scores.map(e=>e.sum),diff=b-p;
 const gain=scores[1].totals[captains[1].row];
 if(available(1)&&gain>0&&!(passed[0]&&diff>0)&&
    (passed[0]&&diff+gain>0||!hands[1].length||round===3||diff<0&&field[1].length>=2))return act('leader');
 const options=hands[1].map(i=>{
 const [x,y]=isWeather(cards[i])?weatherScore(cards[i]):evaluate([field[0],[...field[1],i]]);
 return {i,gain:y.sum-x.sum-diff}}).filter(o=>!isWeather(cards[o.i])||o.gain>0).sort((a,b)=>a.gain-b.gain);
 const must=wins[0]===1,front=passed[0],max=options.at(-1)?.gain||0;
 if(!options.length||front&&diff>0||!must&&(diff>=10&&field[1].length>=2||diff< -max-7&&field[1].length>=2||front&&diff+max<=0&&options.length<=3)||!front&&diff>3&&options.length===1&&round===1)return act(null);
 const pick=front?options.find(o=>o.gain+diff>0)||options.at(-1):options[Math.max(0,options.length-1-(round===1?Math.floor(Math.random()*Math.min(4,options.length)):0))];
 act(pick.i)
}
function act(id){
 if(cover||ended||passed[turn])return;
 const s=turn,h=hands[s];
 const special=typeof id==="string";if(!special&&id!==null&&!h.includes(id))return;
 if(special&&(id!=='leader'||!available(s)))return;
 played[s]=true;
 let label;
 if(special){
 const c=captains[s];command[s]=true;
 if(c.clear)clearWeather();else boost[s]=c.row;
 label=c.name+' · '+(c.clear?'Снята непогода':rows[c.row]+' ×2');
 lastMove=null;tone(285)
 }
 else if(id===null){passed[s]=true;lastMove=null;tone(220)}
 else{if(isWeather(cards[id]))playWeather(s,id);else field[s].push(id);h.splice(h.indexOf(id),1);lastMove=[s,id];tone(s?330:440)}
 if(!h.length&&!available(s))passed[s]=true;
 const scores=evaluate(),points=scores.map(t=>t.sum);
 log.unshift([round,name(s),special?label:id===null?'Пас':cards[id].name,points.join(' ∶ ')]);
 if(passed.every(Boolean))return finish(scores);
 if(!passed[1-s])turn=1-s;
 prepare(local&&turn!==s,scores)
}
function scoreTable(){
return '<table class="results"><tr><th>Раунд</th><th>'+name(0)+'</th><th>'+name(1)+'</th></tr>'+results.map(([a,b],i)=>'<tr><td>'+(i+1)+'</td><td class="'+(a>=b?'best':'')+'">'+a+'</td><td class="'+(b>=a?'best':'')+'">'+b+'</td></tr>').join('')+'</table>'
}
function finish(scores=evaluate()){
 const [x,y]=scores.map(t=>t.sum);
 results.push([x,y]);if(x>=y)wins[0]++;if(y>=x)wins[1]++;
 ended=true;cover=false;selected=null;render(scores);
 const over=wins.some(w=>w>=2),win=over?Math.sign(wins[0]-wins[1]):Math.sign(x-y);
 const result=!win?'Ничья':local?name(win>0?0:1)+' побеждает':win>0?'Вы победили':'Победил трактирщик';
 const title=over?'Итог партии':'Раунд '+round+' завершён';
 popup(title,'<div class="summary"><h2>'+result+'</h2>'+scoreTable()+'<p>Победы в раундах &nbsp; '+wins.join(' ∶ ')+'</p>'+(!over&&x===y?'<p>Оба получают по победе.</p>':'')+'<button class="gold" id="next">'+(over?'Сыграть ещё':'Следующий раунд')+'</button><button id="backDeck" class="outline">К колоде</button></div>',true);$('#backDeck').onclick=enterLobby;
 $('#next').onclick=()=>{closePopup();if(over)start(local);else{grave.forEach((g,s)=>g.push(...field[s]));round++;turn=x===y?round%2:+(x<y);begin()}}
}
function swap(){
 if(!canSwap())return;
 const h=hands[actor],i=h.indexOf(selected);
 const pile=drawPiles[actor],replace=pile.shift();pile.push(h[i]);h[i]=replace;selected=replace;swaps[actor]++;tone(540);render(boardScores)
}
function canSwap(){return !ended&&!cover&&actor===turn&&selected!=null&&!played[actor]&&round===1&&swaps[actor]<swapLimit(actor)}
function tone(hz){
 if(!sound)return;
 try{ctx??=new AudioContext();ctx.resume();let t=ctx.currentTime;
 for(let f of [hz,hz*1.5]){let g=ctx.createGain(),o=ctx.createOscillator();o.frequency.value=f;g.gain.setValueAtTime(.055,t);g.gain.exponentialRampToValueAtTime(.0001,t+.55);o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+.6);t+=.06}}catch{}
}

