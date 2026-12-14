const fs=require('fs'),sharp=require('sharp');
const read=f=>fs.readFileSync(f,'utf8'),uri=(buf,t='image/webp')=>'url(data:'+t+';base64,'+buf.toString('base64')+')';
(async()=>{
let vars='',fonts='',licenses='';
const folder='node_modules/@fontsource-variable/onest/';
licenses=read(folder+'LICENSE');
const fontCss=read(folder+'index.css');
for (const part of ['latin','cyrillic','cyrillic-ext','latin-ext']) {
 const file='onest-'+part+'-wght-normal.woff2';
 const block=fontCss.match(/@font-face\s*\{[^}]+\}/g).find(rule=>rule.includes('/'+file));
 const embedded=uri(fs.readFileSync(folder+'files/'+file),'font/woff2');
 fonts+=block.replace('Onest Variable','Onest').replace('url(./files/'+file+')',embedded);
}
vars+='--wood:'+uri(fs.readFileSync('assets/wood.webp'))+';';

for(let i=0;i<24;i++){
let pic=await sharp(i<12?'assets/friends.png':'assets/collection.png').extract({left:Math.round(i%4*313.5)+3,top:Math.floor((i%12)/4)*418+3,width:307,height:411}).webp({quality:86}).toBuffer();vars+='--p'+i+':'+uri(pic)+';'}
for(let w=0;w<4;w++){
 const art=await sharp('assets/weather.png').extract({left:(w%2)*543+4,top:Math.floor(w/2)*724+4,width:535,height:716}).resize(445).webp({quality:86}).toBuffer();
 vars+='--weather'+w+':'+uri(art)+';'
}
for(const token of ['ruby','lost']){
 vars+='--'+token+':'+uri(fs.readFileSync('assets/'+token+'.webp'))+';'
}
const sources=['weather.js','logic.js','leaders.js','render2.js','play2.js','edit2.js','motion.js','table.jsx','useCardTrack.jsx','viewer.jsx','lobby.js','drag.js','settings.jsx'].map(read).join('\n');
const code=require('esbuild').buildSync({
 stdin:{contents:sources,loader:'jsx',sourcefile:'app.jsx',resolveDir:process.cwd()},
 bundle:true,jsx:'automatic',minify:true,write:false,platform:'browser',format:'iife',target:'es2022',
 define:{'process.env.NODE_ENV':'"production"'}
}).outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
for(const pkg of ['react','react-dom','scheduler'])licenses+='\n'+pkg+'\n'+read('node_modules/'+pkg+'/LICENSE');
const styles=["style.css","classic.css","layout.css","drag.css","weather.css","board.css","type.css","leaders.css","field.css","party.css","viewer.css","dock.css"].map(read).join('\n');
const css=require('esbuild').transformSync(styles,{loader:'css',minify:true,target:'chrome115'}).code;
const html=read('game.html').replace('/*STYLE*/',()=>fonts+':root{'+vars+'}'+css).replace('/*CODE*/',()=>code).replace('</html>','<!--\n'+licenses.replaceAll('--','—')+'\n--></html>');
fs.mkdirSync('docs',{recursive:true});fs.writeFileSync('docs/index.html',html)
})();
