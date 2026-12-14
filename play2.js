let grave,command;
function inspectDeck(s){
 const pile=grave[s];
 const note='<p>В колоде осталось карт — '+(drawPiles[s].length)+' из '+cards.length+'.</p><h3>Отбой · '+pile.length+'</h3>';
 const list=pile.length?'<div class="gallery">'+pile.map(i=>small(cards[i],i,'galleryCard')).join('')+'</div>':'<p>Здесь появятся карты из завершённых раундов.</p>';
 popup('Колода · '+name(s),note+list,false,!!pile.length);
 $$('.galleryCard').forEach(button=>button.onclick=()=>{
   popup('Отбой · '+name(s),'<div class="single">'+portrait(cards[button.dataset.id])+'</div><div class="tools"><button id="backPile" class="outline">К колоде</button></div>');
   $('#backPile').onclick=()=>inspectDeck(s)
 })
}
document.addEventListener('keydown',e=>{
 if(choosing||!$('#settingsMenu').hidden||$('#modal').open||cover||ended||e.altKey||e.ctrlKey||e.metaKey||e.repeat||turn!==actor||e.target.matches('input,textarea,select'))return;
 const list=hands[actor];
 if(!list.length)return;
 if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();selectCard(list[(list.indexOf(selected)+(e.key==='ArrowRight'?1:-1)+list.length)%list.length]);showHint($('.handcard.chosen'))}
 if(e.code==='KeyZ'&&selected!=null)zoom(selected);
 if(e.key==='Enter'&&selected!=null&&!e.target.closest('button')){e.preventDefault();act(selected)}
});
let boost;

