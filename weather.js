// Погода занимает место в руке и применяется к обеим сторонам.
const forecasts=[
 ['Мороз','snow','Ближний бой','Базовая сила бойцов ближнего боя у обоих игроков становится равна 1.','Ближний бой обеих сторон'],
 ['Мгла','mist','Стрелки','Базовая сила стрелков у обоих игроков становится равна 1.','Стрелки обеих сторон'],
 ['Ливень','rain','Осада','Базовая сила осадных карт у обоих игроков становится равна 1.','Осада обеих сторон'],
 ['Ясное небо','sun','Все ряды','Снимает все погодные эффекты с обеих сторон стола.','Снимает всю непогоду']
].map(([name,symbol,title,description,q],weather)=>({weather,name,symbol,title,description,q,n:0,reserve:false}));
const isWeather=c=>Number.isInteger(c?.weather);
const describe=c=>isWeather(c)?c.description:powers[c.a][1];
const cardIcon=c=>icon(isWeather(c)?c.symbol:icons[c.r]);
const climate=new Map();
function clearWeather(){
 for(const {owner,id} of climate.values())grave[owner].push(id);
 climate.clear()
}
function playWeather(owner,id){
 const r=cards[id].weather;
 if(r===3)clearWeather();
 if(r===3||climate.has(r))grave[owner].push(id);
 else climate.set(r,{owner,id})
}
function weatherScore(c){
 const effects=new Set(climate.keys());
 if(c.weather===3)effects.clear();else effects.add(c.weather);
 return evaluate(field,effects)
}
function weatherCard(c){
 return '<div class="fullcard forecast w'+c.weather+'"><div class="picture" style="background-image:'+pic(c)+'"><div class="seal"><b>'+cardIcon(c)+'</b><i>'+icon(icons[c.weather]||'change')+'</i><span>✦</span></div></div><div class="quote"><b>'+c.name+'</b><span>'+c.q+'</span></div></div>'
}
// Одна проверка для выбора мышью, касания и перетаскивания.
function acceptsCard(card,side,row){
 if(!card)return false;
 return isWeather(card)?card.weather===3||card.weather===row:side===actor&&card.r===row
}
