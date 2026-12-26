const palettes={
 'Obsidian & gold':['#111616','#202a29','#d9b775','#f9e7b5','#63bcb0'],
 'Sterling':['#13151c','#252831','#c3c5c6','#fffbee','#929fb9'],
 'Oxidized copper':['#092629','#133b3d','#cf8757','#ffe0a3','#8fe6cd'],
 'Imperial red':['#210e14','#43191b','#dfa561','#fff0c1','#ed5140'],
 'Porcelain':['#eee8d6','#ded6bc','#203956','#376c85','#b04c2c'],
 'Height map':['#000000','#272727','#bbbbbb','#ffffff','#777777']
}
palettes['Silver on black']=['#000000','#030304','#dbdfe3','#ffffff','#b6bdc6']
const wrap=(body,w=100,h=w)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`
function random(seed){
 let n=2166136261
 for(const x of seed)n=Math.imul(n^x.codePointAt(0),16777619)
 return ()=>{n=(n+0x6D2B79F5)|0;let t=Math.imul(n^n>>>15,1|n);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296}
}
const rect=(x,y,w,h,f='none',s='none',b=1)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" stroke="${s}" stroke-width="${b}"/>`
const group=(t,b)=>`<g transform="${t}">${b}</g>`
const pools=schools.map((_,j)=>dies.flatMap((d,i)=>d.family===j?[i]:[]))
// Preserve family 5 and its shuffled order for existing seed files.
pools.splice(5,0,dies.flatMap((d,i)=>d.family<5?[i]:[]))
pools.push(dies.map((_,i)=>i))
function glyph(i,p,w){
 return group('scale(.25)',dies[i].paths.map((path,j)=>path?`<path fill-rule="evenodd" fill="${p[j+2]}" stroke="${p[j+2]}" stroke-linejoin="round" stroke-width="${w}" d="${path}"/>`:'').join(''))
}
function credit(ids){
 return '<desc>INLAY • Photographic circuit traces. Source or comparison page and [width,height,x,y,crop width,optional crop height] in pixels.\n'+Array.from(new Set(ids)).map(i=>(dies[i].credit||'So Much Stuff DEC archive')+' '+dies[i].src+' ['+dies[i].crop+']').join('\n')+'</desc>'
}

const modes=['Original','X','Y','XY']
function repeatTrace(use,mode,exact=true){
 if(!mode||mode==='Original')return use
 const x=mode.includes('X'),y=mode.includes('Y')
 // The original mask runs from 0 through 399. Align its last sample with the repeat edge.
 if(exact)use=group('scale('+(x?400/399:1)+' '+(y?400/399:1)+')',use)
 return group('translate('+(x?50:0)+' '+(y?50:0)+') scale('+(x?.5:1)+' '+(y?.5:1)+')',
  (x?[1,-1]:[1]).flatMap(h=>(y?[1,-1]:[1]).map(v=>group('scale('+h+' '+v+')',use))).join(''))
}
function single(i,p,w,mode='Original'){
 const raw=glyph(i,p,w)
 return wrap(credit([i])+'<title>'+dies[i].name+' '+mode+'</title>'+repeatTrace(raw,mode))
}
const foldOf=t=>t.fold??(t.four?'XY':'Original')
const repeatOf=t=>t.seam==='Original'?foldOf(t):t.seam
function tileFace(t,defs,weight){
 const {i,q,mx,my,turn,seam,four,back}=t
 const id='b'+i+'_'+q.slice(2).join('').replaceAll('#','')
 if(!defs.has(id))defs.set(id,'<g id="'+id+'">'+glyph(i,q,weight)+'</g>')
 const use='<use href="#'+id+'"/>'
 const mode=repeatOf(t)
 const rotated=turn%180!==0
 const tile=repeatTrace(use,rotated&&mode==='X'?'Y':rotated&&mode==='Y'?'X':mode,seam!=='Original')
 const inset=back&&seam==='Original'
 const scale=inset?.97:1
 const backing=!back?'':inset?rect(0,0,100,100,q[0])+rect(1,1,98,98,q[1]):rect(0,0,100,100,q[1])
 return backing+group(`translate(50 50) scale(${mx?-scale:scale} ${my?-scale:scale}) rotate(${turn}) translate(-50 -50)`,tile)
}
function compose(s){
 const {cols:C,rows:R,p,layout,seed,mix,weight,edits,family,mirror}=s
 const cx=(C-1)/2,cy=(R-1)/2,W=C*100,H=R*100,tiles={},defs=new Map()
 const sequence=[...pools[family]]
 const shuffle=random(seed+'|archive')
 for(let j=sequence.length-1;j>0;j--){
  const k=Math.floor(shuffle()*(j+1))
  ;[sequence[j],sequence[k]]=[sequence[k],sequence[j]]
 }
 let body=rect(0,0,W,H,p[0])
 for(let y=0;y<R;y++)for(let x=0;x<C;x++){
  const dx=x-cx,dy=y-cy,center=layout==='Reliquary'&&Math.abs(dx)<=1&&Math.abs(dy)<=1
  if(center&&(dx||dy))continue
  const key=x+'-'+y,e=edits[key]||{},mx=['Bilateral','Four-way'].includes(mirror)&&dx>0,my=['Vertical','Four-way'].includes(mirror)&&dy>0
  const u=mx?C-1-x:x,v=my?R-1-y:y
  const rim=!x||!y||x===C-1||y===R-1
  const band=layout==='Frieze'&&y%2===1||layout==='Tablets'&&x%2===1
  const edge=layout==='Reliquary'&&rim||layout==='Veneer'&&Math.abs(dx)===Math.abs(dy)
  const slot=edge?(rim?'edge':'diagonal'):band?(layout==='Tablets'?'column'+u:'row'+v):u+'-'+v
  const rng=random(seed+'|'+slot)
  const pool=pools[family!==5?family:edge?0:band?2:center?4:5]
  const i=e.i??(layout==='Archive'?sequence[(v*C+u)%sequence.length]:pool[Math.floor(rng()*pool.length)])
  const turn=e.turn??(edge?(x===0||x===C-1?0:90):Math.floor(rng()*4)*90)
  const q=p.map((c,j)=>e.colors?.[j]??c)
  const four=center||(!edge&&!band&&rng()*100<mix)
  const t=tiles[key]={i,q,turn,mx,my,four,fold:e.fold??(four?s.axes??"XY":"Original"),back:true,seam:e.seam||'Original',x:x*100+50,y:y*100+50,w:center?300:100}
  const inner=tileFace(t,defs,weight)
  body+=`<g data-key="${key}" transform="translate(${x*100-(center?100:0)} ${y*100-(center?100:0)}) scale(${center?3:1})"><title>${dies[i].name}</title>${inner}</g>`
 }
 const ids=Object.values(tiles).map(t=>t.i)
 return {svg:wrap(credit(ids)+'<defs>'+Array.from(defs.values()).join('')+'</defs>'+body,W,H),tiles,W,H}
}
const presets=[
 ['Egyptian registers','NILE','Frieze',4,'Bilateral',9,7,0,76],
 ['Aztec steps','SUN','Reliquary',1,'Four-way',9,9,2,90],
 ['Inca textile','WEAVE','Mosaic',5,'Four-way',11,9,3,100],
 ['Chinese seals','SEAL','Veneer',3,'Four-way',9,9,4,100],
 ['Japanese tablets','REED','Tablets',5,'Bilateral',7,9,1,38],
 ['DEC archive · 150','ARCHIVE','Archive',5,'Free',15,11,0,0],
 ['Round circuits · 21','RINGS','Archive',6,'Free',7,5,1,0],
 ['All 171 boards','FULL','Archive',7,'Free',17,11,1,0]
]
function preset(j){
 const [,seed,layout,family,mirror,cols,rows,pal,mix]=presets[j]
 return {edition:'Backprint-1',seed,layout,family,mirror,cols,rows,p:[...Object.values(palettes)[pal]],weight:0,mix,edits:{}}
}
