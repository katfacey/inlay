// Freehand stores layers back to front. The position anchors the first repeat.
const fields={
 pageFields:{W:['Width',50,5000],H:['Height',50,5000],snap:['Snap · 0 off',0,500]},
 transform:{x:['Center X',-1000000,1000000],y:['Center Y',-1000000,1000000],w:['Width',1,5000],h:['Height',1,5000],angle:['Angle °',-360,360],alpha:['Opacity %',0,100]},
 array:{nx:['Across',1,24],ny:['Down',1,24],gx:['Gap X',-5000,5000],gy:['Gap Y',-5000,5000]}
}
const layer=()=>s.free?.items[Number(key)]
const index=()=>Number(key)
const movePoint=(o,x,y)=>{
 const a=o.angle*Math.PI/180
 return {x:o.x+x*Math.cos(a)-y*Math.sin(a),y:o.y+x*Math.sin(a)+y*Math.cos(a)}
}
function fresh(i,x,y){
 return {i,x,y,w:100,h:100,mx:false,my:false,four:false,turn:0,angle:0,alpha:100,back:false,seam:'Original',nx:1,ny:1,gx:0,gy:0,hidden:false,locked:false,colors:{}}
}
function manual(blank){
 room.show(false)
 const items=[]
 let next=null
 if(!blank)for(const [id,t] of Object.entries(art.tiles)){
  if(id===key)next=String(items.length)
  const {i,x,y,w,turn,mx,my,four,seam}=t
  items.push({...fresh(i,x,y),w,h:w,turn,mx,my,four,seam,back:true,colors:{...s.edits[id]?.colors}})
 }
 change(()=>{delete s.draft;s.free={W:art.W,H:art.H,items,snap:0};key=next})
 $('controls').parentElement.scrollTop=0
}
const placeTransform=o=>`translate(${o.x} ${o.y}) rotate(${o.angle})`
function bounds(o){
 const dx=(o.nx-1)*(o.w+o.gx),dy=(o.ny-1)*(o.h+o.gy)
 return [Math.min(dx,0)-o.w/2,Math.min(dy,0)-o.h/2,Math.abs(dx)+o.w,Math.abs(dy)+o.h]
}
function freeArt(s){
 const {W,H,items}=s.free,tiles={},defs=new Map(),ids=[]
 let body=rect(0,0,W,H,s.p[0])
 items.forEach((o,k)=>{
  const q=s.p.map((c,j)=>o.colors[j]??c)
  tiles[k]={...o,q}
  if(o.hidden)return
  ids.push(o.i)
  const face=tileFace(tiles[k],defs,s.weight)
  defs.set('cell'+k,`<g id="cell${k}">${face}</g>`)
  let copies=''
  for(let j=0;j<o.ny;j++)for(let i=0;i<o.nx;i++){
   copies+=`<use href="#cell${k}" transform="translate(${i*(o.w+o.gx)-o.w/2} ${j*(o.h+o.gy)-o.h/2}) scale(${o.w/100} ${o.h/100})"/>`
  }
  body+=`<g data-key="${k}" transform="${placeTransform(o)}" opacity="${o.alpha/100}"><title>${dies[o.i].name}</title>${copies}</g>`
 })
 return {W,H,tiles,svg:wrap(credit(ids)+'<defs>'+Array.from(defs.values()).join('')+'</defs>'+body,W,H)}
}
function decorate(){
 const root=$('canvas').firstElementChild
 root.querySelector('#selection')?.remove()
 if(!s.free)return
 for(const el of root.querySelectorAll('[data-key]')){
  const o=s.free.items[el.dataset.key]
  if(o.locked){el.style.pointerEvents='none';continue}
  if(!el.querySelector('rect')){
   let boxes=''
   for(let j=0;j<o.ny;j++)for(let i=0;i<o.nx;i++)boxes+=rect(i*(o.w+o.gx)-o.w/2,j*(o.h+o.gy)-o.h/2,o.w,o.h,'transparent')
   el.insertAdjacentHTML('afterbegin',boxes)
  }
 }
 const o=layer()
 if(!o||o.hidden)return
 const [x,y,w,h]=bounds(o),r=6*art.W/$('canvas').getBoundingClientRect().width
 root.insertAdjacentHTML('beforeend',`<g id="selection" transform="${placeTransform(o)}"><rect pointer-events="none" vector-effect="non-scaling-stroke" x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#84ffea" stroke-width="1.5"/>${o.locked?'':`<circle class="handle" cx="${x+w}" cy="${y+h}" r="${r}" fill="#84ffea" stroke="#111"/>`}</g>`)
}
function syncControls(){
 $('resume').hidden=!s.draft
 document.body.classList.toggle('manual',!!s.free)
 const o=layer()
 $('inspector').hidden=!!s.free&&!o
 $('redo').disabled=!redoStack.length
 $('undo').disabled=!historyStack.length
 for(const el of document.querySelectorAll('#local input,#turn,#revert,#seam'))el.disabled=!!o?.locked
 $('revert').textContent=s.free?'Reset color':'Reset tile'
 if(!s.free)return
 $('layers').replaceChildren(...s.free.items.map((v,i)=>new Option((i+1)+' · '+dies[v.i].name+(v.hidden?' · hidden':'')+(v.locked?' · locked':''),i)).reverse())
 $('layers').value=key??''
 $('props').hidden=!o
 $('swap').disabled=!o||o.locked
 if($('swap').disabled)$('swap').checked=false
 for(const [groupName,list] of Object.entries(fields)){
  const target=groupName==='pageFields'?s.free:o
  if(target)for(const f of Object.keys(list))$('f_'+f).value=+target[f].toFixed(3)
 }
 if(o){
  $('editable').disabled=o.locked
  $('back').checked=o.back
  $('quadRow').hidden=o.seam!=='Original'
  $('quad').checked=o.four
  $('flipX').classList.toggle('active',o.mx)
  $('flipY').classList.toggle('active',o.my)
  $('hide').textContent=o.hidden?'Show':'Hide'
  $('lock').textContent=o.locked?'Unlock':'Lock'
  $('lower').disabled=$('bottom').disabled=o.locked||index()===0
  $('raise').disabled=$('top').disabled=o.locked||index()===s.free.items.length-1
  $('split').disabled=o.nx*o.ny===1
 }
 decorate()
}
function snap(v){const n=s.free.snap;return n?Math.round(v/n)*n:Math.round(v*100)/100}
function point(e){
 const b=$('canvas').getBoundingClientRect()
 return {x:(e.clientX-b.left)*art.W/b.width,y:(e.clientY-b.top)*art.H/b.height}
}
function addBoard(i,pos){
 if(!s.free)return
 if(room.active)room.show(false)
 if(!pos&&$('swap').checked&&layer()&&!layer().locked)return change(()=>layer().i=i)
 if(s.free.items.length>=2000||copiesCount(s.free.items)>=12000)return alert('The panel has reached its layer or instance limit.')
 const {W,H}=s.free
 const {x,y}=pos||{x:W/2,y:H/2}
 const o=fresh(i,snap(x),snap(y))
 o.w=o.h=Math.min(100,W,H)
 change(()=>{key=String(s.free.items.length);s.free.items.push(o)})
}
function copiesCount(items){return items.reduce((n,o)=>n+o.nx*o.ny,0)}
function initFree(){
 for(const [g,list] of Object.entries(fields))for(const [f,[title,min,max]] of Object.entries(list)){
  $(g).insertAdjacentHTML('beforeend',`<label>${title}<input type="number" id="f_${f}" min="${min}" max="${max}" step="${f==='nx'||f==='ny'?1:'any'}"></label>`)
  $('f_'+f).onchange=e=>{
   if(!e.target.value||!e.target.checkValidity())return syncControls()
   const target=g==='pageFields'?s.free:layer(),v=+e.target.value
   if(['nx','ny'].includes(f)&&copiesCount(s.free.items)-target.nx*target.ny+v*target[f==='nx'?'ny':'nx']>12000){syncControls();return alert('Use at most 12,000 copies per panel.')}
   change(()=>target[f]=v)
  }
 }
 $('convert').onclick=()=>manual(false)
 $('blank').onclick=()=>manual(true)
 $('return').onclick=()=>change(()=>{
  s.draft={scene:s.free,p:s.p.slice(),weight:s.weight}
  delete s.free;key=null
 })
 $('resume').onclick=()=>change(()=>{
  room.show(false)
  s.free=s.draft.scene;s.p=s.draft.p;s.weight=s.draft.weight
  delete s.draft;key=null
 })
 $('centerArray').onclick=()=>change(()=>{
  const o=layer(),a=movePoint(o,(o.nx-1)*(o.w+o.gx)/2,(o.ny-1)*(o.h+o.gy)/2)
  o.x+=s.free.W/2-a.x;o.y+=s.free.H/2-a.y
 })
 $('empty').onclick=()=>change(()=>{s.free.items=[];key=null})
 $('layers').onchange=e=>{key=e.target.value;inspect()}
 $('seam').onchange=e=>change(()=>edit().seam=e.target.value)
 for(const [id,f] of Object.entries({flipX:'mx',flipY:'my',hide:'hidden',lock:'locked',back:'back',quad:'four'}))$(id).onclick=()=>change(()=>layer()[f]=!layer()[f])
 for(const id of ['raise','lower','top','bottom'])$(id).onclick=()=>change(()=>{
  const a=s.free.items,i=index(),j={raise:i+1,lower:i-1,top:a.length-1,bottom:0}[id]
  a.splice(j,0,...a.splice(i,1));key=String(j)
 })
 $('remove').onclick=()=>change(()=>{s.free.items.splice(index(),1);key=s.free.items.length?String(Math.min(index(),s.free.items.length-1)):null})
 $('duplicate').onclick=()=>{
  const o=structuredClone(layer())
  if(s.free.items.length>=2000||copiesCount(s.free.items)+o.nx*o.ny>12000)return alert('Layer or copy limit reached.')
  change(()=>{o.x+=15;o.y+=15;s.free.items.splice(index()+1,0,o);key=String(index()+1)})
 }
 $('split').onclick=()=>{
  const o=layer(),a=[]
  if(s.free.items.length+o.nx*o.ny-1>2000)return alert('Separate into at most 2000 layers.')
  for(let j=0;j<o.ny;j++)for(let i=0;i<o.nx;i++){
   a.push({...structuredClone(o),...movePoint(o,i*(o.w+o.gx),j*(o.h+o.gy)),nx:1,ny:1,gx:0,gy:0})
  }
  change(()=>s.free.items.splice(index(),1,...a))
 }
 const canvas=$('canvas')
 canvas.ondragover=e=>{if(s.free)e.preventDefault()}
 canvas.ondrop=e=>{
  e.preventDefault()
  const id=e.dataTransfer.getData('application/x-inlay')
  if(/^\d+$/.test(id)&&dies[+id])addBoard(+id,point(e))
 }
 let drag
 canvas.onpointerdown=e=>{
  if(!s.free||e.button!==0||drag)return
  const resize=e.target.classList.contains('handle')
  const id=resize?key:e.target.closest('[data-key]')?.dataset.key
  if(id==null){key=null;inspect();return}
  key=id
  const o=layer()
  if(o.locked)return
  drag={id:e.pointerId,resize,p:point(e),orig:structuredClone(o),before:structuredClone(s),moved:false}
  canvas.setPointerCapture(e.pointerId);inspect()
 }
 canvas.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id)return
  const o=layer(),a=drag.orig,p=point(e),dx=p.x-drag.p.x,dy=p.y-drag.p.y
  if(!drag.moved&&Math.hypot(dx,dy)<.3)return
  drag.moved=true
  if(drag.resize){
   const angle=a.angle*Math.PI/180
   const w=a.w+(dx*Math.cos(angle)+dy*Math.sin(angle))/(a.nx-.5)
   const h=a.h+(dy*Math.cos(angle)-dx*Math.sin(angle))/(a.ny-.5)
   o.w=Math.min(5000,Math.max(1,snap(w)))
   o.h=Math.min(5000,Math.max(1,snap(e.shiftKey?w*a.h/a.w:h)))
   art=freeArt(s);canvas.innerHTML=art.svg;decorate()
  }else{
   o.x=snap(a.x+dx);o.y=snap(a.y+dy)
   for(const el of canvas.querySelectorAll('[data-key="'+key+'"],#selection'))el.setAttribute('transform',placeTransform(o))
  }
  for(const k of ['x','y','w','h'])$('f_'+k).value=+o[k].toFixed(2)
 }
 canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=e=>{
  if(!drag||drag.id!==e.pointerId)return
  const d=drag;drag=null
  if(d.moved){remember(d.before,key);draw()}
 }
 window.addEventListener('keydown',e=>{
  if($('maps').open||room.active||drag||$('info').open||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return
  if(e.ctrlKey||e.metaKey){
   if(e.key.toLowerCase()==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click()}
   if(e.key.toLowerCase()==='d'&&layer()){e.preventDefault();$('duplicate').click()}
   return
  }
  const o=layer()
  if(!o||o.locked)return
  if(e.key==='Delete')$('remove').click()
  const delta={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key]
  if(delta){e.preventDefault();change(()=>{o.x+=delta[0]*(e.shiftKey?10:1);o.y+=delta[1]*(e.shiftKey?10:1)})}
 })
}
function validFree(f){
 if(!f||!Array.isArray(f.items)||f.items.length>2000)return false
 const valid=(o,list)=>Object.entries(list).every(([k,[,min,max]])=>Number.isFinite(o[k])&&o[k]>=min&&o[k]<=max)
 return valid(f,fields.pageFields)&&f.items.every(o=>o&&valid(o,fields.transform)&&valid(o,fields.array)&&Number.isInteger(o.nx)&&Number.isInteger(o.ny)&&Number.isInteger(o.i)&&dies[o.i]&&modes.includes(o.seam)&&[0,90,180,270].includes(o.turn)&&['mx','my','back','four','hidden','locked'].every(k=>typeof o[k]==='boolean')&&o.colors&&typeof o.colors==='object'&&!Array.isArray(o.colors)&&Object.entries(o.colors).every(([j,c])=>/^[0-4]$/.test(j)&&color(c)))&&copiesCount(f.items)<=12000
}
