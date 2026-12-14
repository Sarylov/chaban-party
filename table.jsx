import {createRoot} from 'react-dom/client';
import {createPortal, flushSync} from 'react-dom';

const lobbyRoot=createRoot($('#lobby'));
const tableRoot=createRoot($('#board'));

function Icon({id}){
 return <svg aria-hidden="true"><use href={'#'+id}/></svg>
}
const Face=memo(function CardFace({card:c}){
 const weather=isWeather(c);
 return <div className={'fullcard'+(weather?' forecast w'+c.weather:'')}>
  <div className="picture" style={{backgroundImage:pic(c)}}>
   <div className="seal">
    <b>{weather?<Icon id={c.symbol}/>:c.n}</b>
    <i><Icon id={weather?(icons[c.weather]||'change'):icons[c.r]}/></i>
    {!weather&&<em><Icon id={skillIcons[c.a]}/></em>}
    <span>✦</span>
   </div>
  </div>
  <div className="quote"><b>{c.name}</b><span>{weather?c.q:'«'+c.q+'»'}</span></div>
 </div>
});
function CardPool({reserve,items}){
 const ids=items.map((_,i)=>i).filter(i=>!!items[i].reserve===reserve);
 return <div className={'pool '+(reserve?'reserve':'picked')}>
  <h2>{reserve?'Коллекция карт':'Карты в колоде'}</h2>
  <div className="gridCards" id={reserve?'bank':'activeDeck'}>
   {!ids.length&&<div className="empty">{reserve?'Вы добавили все карты в колоду.':'Нажимайте на карты слева, чтобы добавить их в колоду.'}</div>}
   {ids.map(i=>{
    const c=items[i],weather=isWeather(c);
    return <div className="tile" key={i}>
     <button data-toggle={i} data-weather={c.weather} onClick={()=>moveCard(i)}
      title={c.name+' · '+(weather?c.description:c.title+' — '+describe(c))}
      aria-label={c.name+(reserve?' в колоду':' в коллекцию')}>
      <Face card={c}/>
     </button>
     {!weather&&<button data-edit={i} title="Изменить карту" aria-label={'Изменить карту '+c.name} onClick={()=>editor(i)}><Icon id="quill"/></button>}
    </div>
   })}
  </div>
 </div>
}
function Lobby({items,boss}){
 const deck=items.filter(c=>!c.reserve),count=deck.length;
 const stats=[['Карт в колоде',count,'cards'],...rows.map((n,r)=>[n,deck.filter(c=>c.r===r).length,icons[r]]),
  ['Погода',deck.filter(isWeather).length,'cloud'],['Общая сила',deck.reduce((v,c)=>v+c.n,0),'star']];
 return <>
  <div className="lobbyTop"><h1><Icon id="cards"/>Чабан Пати</h1></div>
  <CardPool reserve items={items}/>
  <div className="focuscol">
   <button id="boss" onClick={()=>chooseLeader()} title={'Выбрать лидера · '+boss.description} aria-label={'Выбрать лидера · '+boss.name}>
    <b className="leaderLabel">Лидер</b><span className="leaderArt" style={{backgroundImage:'var(--p'+boss.portrait+')'}}/>
    <span>{boss.name} ▾</span><small>{boss.skill}</small>
   </button>
   <div className="statbox">{stats.map(([n,v,k])=><div key={n}>{n}<b><Icon id={k}/>{v}</b></div>)}</div>
   <button id="go" disabled={count<12} onClick={launch}>{count<12?'Нужно ещё '+(12-count):'Начать игру'}</button>
  </div>
  <CardPool reserve={false} items={items}/>
  <div className="hint"><button id="about" onClick={showRules}>Правила</button><button id="guide" onClick={showDeckGuide}>Как собрать колоду</button></div>
 </>
}
function Station({side:s,info}){
 const position=s===actor?'bottom':'topside',c=captains[s],remaining=2-wins[1-s],count=hands[s].length;
 const status=[passed[s]?'Пас':'',info.bonus?'Бонус +'+info.bonus:''].filter(Boolean).join(' · ');
 return <div className={'station '+position} role="group" aria-label={name(s)}>
  <button className={'leader '+position+(command[s]?' spent':'')} data-leader={s} onClick={()=>commander(s)}
   title={name(s)+' · '+c.name+' · '+c.description+(command[s]?' Уже применено.':'')} aria-label={'Лидер · '+name(s)}>
   <span style={{backgroundImage:'var(--p'+c.portrait+')'}}/><b>{command[s]?'✓':'♛'}</b>
  </button>
  <span className="playerName">{name(s)}</span>
  <strong className="total" title={'Сумма очков · '+name(s)} aria-label={name(s)+', очков '+info.sum}>{info.sum}</strong>
  <div className="stats">
   <button className="handCount" data-pile={s} title={'Карт в руке — '+count+'. Открыть колоду и отбой'}
    aria-label={name(s)+', карт в руке '+count+'. Открыть колоду и отбой'} onClick={()=>inspectDeck(s)}>
    <Icon id="cards"/>{count}
   </button>
   <span className="gems" role="img" aria-label={'Осталось рубинов — '+remaining} title={'Осталось рубинов — '+remaining}>
    {[0,1].map(i=><i key={i} className={i<remaining?'ruby':'lost'}/>)}
   </span>
  </div>
  {status&&<small className="teamNote">{status}</small>}
 </div>
}
const MiniCard=memo(function MiniCard({id,card:c,chosen,side=-1,value}){
 const hand=side===-1,n=value??c.n,weather=isWeather(c);
 const kind=hand?'handcard'+(chosen?' chosen':''):'unit';
 function press(e){
  e.stopPropagation();
  if(!hand)return popup('Карта на столе','<div class="single">'+portrait(c)+'</div><p style="text-align:center">Сила в этом раунде — '+n+'</p>');
  if(selected===id||e.nativeEvent.pointerType==='touch'||matchMedia('(hover: none)').matches)return zoom(id);
  tone(580);selectCard(id);showHint(e.currentTarget)
 }
 return <button className={'small '+kind+(weather?' weatherCard w'+c.weather:' r'+c.r)}
   data-id={id} data-side={side} data-weather={c.weather} onClick={press}
   onPointerEnter={e=>{if(hand&&e.pointerType==='mouse')showHint(e.currentTarget)}}
   onPointerLeave={hideHint} onFocus={e=>{if(hand&&e.currentTarget.matches(':focus-visible'))showHint(e.currentTarget)}} onBlur={hideHint}
   aria-label={c.name+(weather?' · Погода':' '+n+' '+rows[c.r]+' · '+c.title)}
   title={hand?undefined:c.name+' · '+rows[c.r]+' · '+c.title} style={{backgroundImage:pic(c)}}>
   {weather?<b className="weatherBadge"><Icon id={c.symbol}/></b>:<>
    <b className={'power '+(n>c.n?'green':n<c.n?'red':'')}>{n}</b>
    <i><Icon id={icons[c.r]}/></i><em className="ability" aria-hidden="true"><Icon id={skillIcons[c.a]}/></em>
   </>}
   <span>{c.name}</span>
 </button>
});
function Lane({r,side:s,info,active}){
 const ok=active&&acceptsCard(cards[selected],s,r),frost=climate.has(r),buff=boost[s]===r;
 return <div data-side={s} data-row={r} className={'lane r'+r+(ok?' target':'')+(frost?' frost':'')+(buff?' boost':'')}
  data-target={ok?'1':undefined} title={ok?'Сыграть выбранную карту':undefined} onClick={ok?()=>act(selected):undefined}>
  <div className="laneName" title={rows[r]+(buff?' · Поддержка лидера':'')}>
   <Icon id={icons[r]}/><span>{rows[r]}</span>{buff&&<b className="multiplier">×2</b>}
  </div>
  <div className="played">
   {frost&&<span className="weatherMark" title={forecasts[r].name}><Icon id={forecasts[r].symbol}/></span>}
   {info.g[r].map(i=><MiniCard key={i} id={i} card={cards[i]} side={s} value={info.values[i]}/>)}
  </div>
  <b className={'laneScore'+(info.totals[r]>=100?' triple':'')}>{info.totals[r]}</b>
 </div>
}
function Team({side,info,active,top}){
 return <div className={'team team'+side}>

  <div className="lanes">{(top?[2,1,0]:[0,1,2]).map(r=><Lane key={r} r={r} side={side} info={info} active={active}/>)}</div>
 </div>
}
function Table({scores}){
 const botTurn=!local&&turn===1,active=!ended&&!botTurn&&!cover;
 const label=ended?'Конец раунда':local?'Ходит '+name(turn).toLowerCase():botTurn?'Ход трактирщика':'Ваш ход';
 return <>
  <Team top side={1-actor} info={scores[1-actor]} active={active}/>
  <Team side={actor} info={scores[actor]} active={active}/>
  {createPortal(<>
   <Station side={1-actor} info={scores[1-actor]}/>
   <Station side={actor} info={scores[actor]}/>
   <section id="hand" aria-label={local?'Карты игрока '+(actor+1):'Ваша рука'}>
    {!cover&&hands[actor].map(id=><MiniCard key={id} id={id} card={cards[id]} chosen={selected===id}/>)}
   </section>
  </>,$('#matchDock'))}
  {createPortal(<div className="belt">
   <button id="historyBtn" title="История ходов" onClick={historyView}><Icon id="history"/><span>Ходы</span></button>
   <div className="state" aria-live="polite"><span id="round">Раунд {['I','II','III'][round-1]}</span><Icon id="star"/><span>{label}</span></div>
   <button id="pass" disabled={!active} onClick={()=>act(null)}>Пас</button>
  </div>,$('#controls'))}
 </>
}
