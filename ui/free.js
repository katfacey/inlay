// Freehand stores layers back to front. The position anchors the first repeat.
const fields={
 pageFields:{W:['Width',50,5000],H:['Height',50,5000],snap:['Snap · 0 off',0,500]},
 transform:{x:['Center X',-1000000,1000000],y:['Center Y',-1000000,1000000],w:['Width',1,5000],h:['Height',1,5000],angle:['Angle °',-360,360],alpha:['Opacity %',0,100]},
 array:{nx:['Across',1,24],ny:['Down',1,24],gx:['Gap X',-5000,5000],gy:['Gap Y',-5000,5000]}
}
const layer=()=>key==null?undefined:s.free?.items[Number(key)]
const index=()=>Number(key)
const movePoint=(o,x,y)=>{
 const a=o.angle*Math.PI/180
 return {x:o.x+x*Math.cos(a)-y*Math.sin(a),y:o.y+x*Math.sin(a)+y*Math.cos(a)}
}
function fresh(i,x,y){
 return {i,x,y,space:'canvas',w:100,h:100,mx:false,my:false,four:false,turn:0,angle:0,alpha:100,back:false,seam:'Original',nx:1,ny:1,gx:0,gy:0,hidden:false,locked:false,colors:{}}
}
function manual(blank){
 room.show(false)
 const items=[]
 let next=null
 if(!blank)for(const [id,t] of Object.entries(art.tiles)){
  if(id===key)next=String(items.length)
  const {i,x,y,w,turn,mx,my,four,seam}=t
  items.push({...fresh(i,x,y),w,h:w,turn,mx,my,four,fold:foldOf(t),seam,back:true,colors:{...s.edits[id]?.colors}})
 }
 change(()=>{delete s.draft;s.free={W:art.W,H:art.H,items,snap:0};key=next})
 $('controls').parentElement.scrollTop=0
}
let editingPath=false
const placeTransform=o=>`translate(${o.x} ${o.y}) rotate(${frame(o).angle})`
function freeArt(s){
 const {W,H,items}=s.free,tiles={},defs=new Map(),ids=[]
 let body=rect(0,0,W,H,s.p[0])
 items.forEach((o,k)=>{
  const q=s.p.map((c,j)=>o.colors[j]??c)
  tiles[k]={...o,q}
  if(o.hidden)return
  ids.push(o.i)
  if(!curved(o)||!o.bend){
   const face=tileFace(tiles[k],defs,s.weight)
   defs.set('cell'+k,`<g id="cell${k}">${face}</g>`)
  }
  let copies=''
  for(const cell of layoutCells(o)){
   const {x,y,angle}=cell.center
   copies+=cell.bent?bentFace(tiles[k],cell,s.weight):
    `<use href="#cell${k}" transform="translate(${x} ${y}) rotate(${angle}) scale(${o.w/100} ${o.h/100}) translate(-50 -50)"/>`
  }
  body+=`<g data-key="${k}" transform="${placeTransform(o)}" opacity="${o.alpha/100}"><title>${dies[o.i].name}</title>${copies}</g>`
 })
 return {W,H,tiles,svg:wrap(credit(ids)+'<defs>'+Array.from(defs.values()).join('')+'</defs>'+body,W,H)}
}
function selectionBox(o,unit){
 if(curved(o)&&editingPath&&!o.locked)return curveHandles(o,unit)
 const [x,y,w,h]=bounds(o),cx=x+w/2,cy=y+h/2
 let box=`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#d4d6da" stroke-width="${unit}" pointer-events="none"/>`
 if(o.locked)return box
 const hit=Math.min(matchMedia('(pointer:coarse)').matches?16:10,Math.min(w,h)/unit*.22)
 for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
  if(!dx&&!dy)continue
  const dir=Math.round((Math.atan2(dy,dx)*180/Math.PI+frame(o).angle)/45)
  const cursor=['ew','nwse','ns','nesw'][(dir%4+4)%4]
  box+=`<g data-grip="${dx},${dy}" transform="translate(${cx+dx*w/2} ${cy+dy*h/2}) scale(${unit})" style="cursor:${cursor}-resize">
   <title>${dx&&dy?'Scale proportionally':'Resize'} · Ctrl for 15% steps</title>
   <circle r="${hit}" fill="transparent"/><circle r="${Math.min(4.7,hit)}" fill="#fafafa" stroke="#55585d" stroke-width="1.5"/></g>`
 }
 return box+`<g transform="translate(${cx} ${y}) scale(${unit})">
  <path d="M0 -5V-26" stroke="#d4d6da" pointer-events="none"/>
  <g data-grip="rotate" transform="translate(0 -35)">
   <title>Rotate · Ctrl for 15° steps</title>
   <circle r="16" fill="transparent"/><circle r="11" fill="#343639" stroke="#ddd"/>
   <path d="M6 0A6 6 0 1 0 1 6M2 -3L6 1 9 -3" stroke="#fff" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  </g></g>`
}
function rotationGuide(o,unit){
 const [x,y,w,h]=bounds(o),radius=Math.min(85,Math.max(24,Math.min(w,h)/unit*.37))
 let ticks=''
 for(let i=0;i<360;i+=15)ticks+=`<path transform="rotate(${i})" d="M0 ${-radius}v${i%45?4:8}"/>`
 return `<g pointer-events="none" transform="translate(${x+w/2} ${y+h/2}) rotate(${-frame(o).angle}) scale(${unit})">
 <circle r="${radius+2}" fill="#15181dcc" stroke="#ddd"/><g stroke="white">${ticks}</g>
 <path d="M0 ${-radius+9}v-15" transform="rotate(${o.angle})" stroke="#ffca75" stroke-width="3"/>
 <text text-anchor="middle" y="4" fill="white" font-size="12">${+o.angle.toFixed(1)}°</text></g>`
}
function decorate(){
 const root=$('canvas').firstElementChild
 root.querySelector('#selection')?.remove()
 if(!s.free)return
 for(const el of root.querySelectorAll('[data-key]')){
  const o=s.free.items[el.dataset.key]
  if(o.locked){el.style.pointerEvents='none';continue}
  if(!el.querySelector('.hit')){
   const boxes=layoutCells(o).map(cell=>`<path class="hit" d="${poly(cell.outline())}" fill="transparent"/>`).join('')
   el.insertAdjacentHTML('afterbegin',boxes)
  }
 }
 const o=layer()
 if(!o||o.hidden)return
 const unit=art.W/$('canvas').getBoundingClientRect().width
 root.insertAdjacentHTML('beforeend',`<g id="selection" transform="${placeTransform(o)}">${selectionBox(o,unit)}</g>`)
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
  $('space').value=o.space||'local'
  $('pathPanel').hidden=!curved(o)
  $('bend').checked=!!o.bend
  $('editPath').setAttribute('aria-pressed',editingPath)
  $('editPath').textContent=editingPath?'Done editing path':'Edit path'
  $('pathNodes').hidden=!editingPath
  if(curved(o)&&editingPath){
   $('removeNode').disabled=o.curve.length<=6
   $('nodeCount').textContent='Point '+(activeNode(o)+1)+' of '+(o.curve.length/6+1)
  }
  $('pathTip').textContent=editingPath?'Tap the teal line to add a point. Drag teal points or gold handles. Alt separates handles. Ctrl snaps to 15 units.':'Across follows the path. Down adds parallel rows. Width scales the path and Height sets strip thickness.'
  $('f_gx').disabled=curved(o)&&!o.bend
  $('f_x').parentElement.firstChild.textContent=curved(o)?'Path start X':'Center X'
  $('f_y').parentElement.firstChild.textContent=curved(o)?'Path start Y':'Center Y'
  $('f_w').parentElement.firstChild.textContent=curved(o)&&o.bend?'Path scale':'Width'
  $('f_h').parentElement.firstChild.textContent=curved(o)&&o.bend?'Thickness':'Height'
  $('f_gx').title=curved(o)&&!o.bend?'Rigid centers are evenly spaced along the curve.':''
  $('back').checked=o.back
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
 $('space').onchange=()=>change(()=>{
  const o=layer()
  o.space=$('space').value
  editingPath=curved(o)
  if(editingPath){
   if(room.active)room.show(false)
   if(!o.curve)presetCurve(o,'right')
   o.bend??=true
  }
 })
 for(const [id,action] of Object.entries({
  extendStart:o=>extendNode(o,true),extendEnd:o=>extendNode(o,false),
  insertNode:o=>insertNode(o,Math.min(activeNode(o),o.curve.length/6-1),.5),
  removeNode
 }))$(id).onclick=()=>{
  if(room.active)room.show(false)
  change(()=>action(layer()))
 }
 $('pathPreset').onchange=()=>{
  const name=$('pathPreset').value
  if(!name)return
  $('pathPreset').value=''
  change(()=>presetCurve(layer(),name))
 }
 $('bend').onchange=()=>change(()=>layer().bend=$('bend').checked)
 $('editPath').onclick=()=>{
  if(room.active)room.show(false)
  editingPath=!editingPath;inspect()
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
  const o=layer(),[x,y,w,h]=bounds(o),a=movePoint(frame(o),x+w/2,y+h/2)
  o.x+=s.free.W/2-a.x;o.y+=s.free.H/2-a.y
 })
 $('empty').onclick=()=>change(()=>{s.free.items=[];key=null})
 $('layers').onchange=e=>{key=e.target.value;inspect()}
 $('seam').onchange=e=>change(()=>edit().seam=e.target.value)
 for(const [id,f] of Object.entries({flipX:'mx',flipY:'my',hide:'hidden',lock:'locked',back:'back'}))$(id).onclick=()=>change(()=>layer()[f]=!layer()[f])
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
  for(const cell of layoutCells(o))a.push(separateCell(o,cell))
  editingPath=false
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
  const segment=e.target.dataset.segment
  if(segment!==undefined){
   const o=layer(),j=Number(segment),t=nearestT(o,j,point(e))
   change(()=>insertNode(o,j,t))
   return
  }
  const grip=e.target.closest('[data-grip]')?.dataset.grip
  const id=grip?key:e.target.closest('[data-key]')?.dataset.key
  if(id==null){key=null;inspect();return}
  key=id
  const o=layer()
  if(o.locked){inspect();return}
  if(grip?.startsWith('path')){
   const i=Number(grip.slice(4))
   pathSelection.set(o,Math.floor((i+4)/6))
  }
  const [x,y,w,h]=bounds(o)
  drag={id:e.pointerId,key,grip,p:point(e),unit:art.W/canvas.getBoundingClientRect().width,
   center:movePoint(frame(o),x+w/2,y+h/2),orig:structuredClone(o),before:structuredClone(s)}
  canvas.setPointerCapture(e.pointerId);inspect()
 }
 function transformAt(p,ctrl){
  if(!drag||key!==drag.key||!layer())return
  const {orig:a,grip,unit,center}=drag,o=layer()
  const dx=p.x-drag.p.x,dy=p.y-drag.p.y
  if(!drag.moved&&Math.hypot(dx,dy)<2*unit)return
  drag.moved=true
  drag.last=p
  if(!grip){
   const move=(v,d)=>ctrl?v+15*Math.round(d/15):snap(v+d)
   o.x=move(a.x,dx);o.y=move(a.y,dy)
  }else if(grip.startsWith('path')){
   const i=Number(grip.slice(4)),theta=a.angle*deg
   const mx=ctrl?15*Math.round(dx/15):dx,my=ctrl?15*Math.round(dy/15):dy
   const u=(mx*Math.cos(theta)+my*Math.sin(theta))/a.w
   const v=(my*Math.cos(theta)-mx*Math.sin(theta))/a.w
   moveNode(o,a,i,u,v,drag.alt)
   art=freeArt(s);canvas.innerHTML=art.svg;decorate()
  }else if(grip==='rotate'){
   const angle=q=>Math.atan2(q.y-center.y,q.x-center.x)
   const delta=((angle(p)-angle(drag.p))*180/Math.PI+540)%360-180
   const step=ctrl?15:.1
   o.angle=Math.round((a.angle+delta)/step)*step%360
   const [x,y,w,h]=bounds(a)
   if(canvasGrid(o)){
    art=freeArt(s);canvas.innerHTML=art.svg
   }else{
    const pivot=movePoint({...a,angle:o.angle},x+w/2,y+h/2)
    o.x=a.x+center.x-pivot.x;o.y=a.y+center.y-pivot.y
   }
   decorate()
   $('selection').insertAdjacentHTML('beforeend',rotationGuide(o,unit))
  }else{
   const [sx,sy]=grip.split(',').map(Number)
   const [x,y,w,h]=bounds(a),theta=frame(a).angle*Math.PI/180
   const u=dx*Math.cos(theta)+dy*Math.sin(theta),v=dy*Math.cos(theta)-dx*Math.sin(theta)
   // Project onto the dragged diagonal or edge normal, fixing the opposite handle.
   const base=sx?a.w:a.h
   let factor=1+(sx*w*u+sy*h*v)/((sx*w)**2+(sy*h)**2)
   if(ctrl)factor=1+.15*Math.round((factor-1)/.15)
   else if(s.free.snap)factor=snap(base*factor)/base
   const sizes=[...(sx?[a.w]:[]),...(sy?[a.h]:[])]
   const max=Math.max(...sizes,sx&&a.nx>1?Math.abs(a.gx):0,sy&&a.ny>1?Math.abs(a.gy):0)
   factor=Math.min(5000/max,Math.max(1/Math.min(...sizes),factor))
   const fx=sx?factor:1,fy=sy?factor:1
   o.w=a.w*fx;o.h=a.h*fy
   if(a.nx>1)o.gx=a.gx*fx
   if(a.ny>1)o.gy=a.gy*fy
   const [l,t,r,b]=bounds(o)
   Object.assign(o,movePoint(frame(a),x-l+(1-sx)*(w-r)/2,y-t+(1-sy)*(h-b)/2))
   art=freeArt(s);canvas.innerHTML=art.svg;decorate()
  }
  for(const el of canvas.querySelectorAll('[data-key="'+key+'"],#selection'))el.setAttribute('transform',placeTransform(o))
  for(const k of ['x','y','w','h','angle','gx','gy'])$('f_'+k).value=+o[k].toFixed(2)
 }
 canvas.onpointermove=e=>{
  if(drag?.id===e.pointerId){drag.alt=e.altKey;transformAt(point(e),e.ctrlKey)}
 }
 window.addEventListener('keyup',e=>{
  if(e.key==='Control'&&drag?.last)transformAt(drag.last,e.ctrlKey)
 })
 function finishDrag(cancel){
  const d=drag;drag=null
  if(canvas.hasPointerCapture(d.id))canvas.releasePointerCapture(d.id)
  if(!d.moved)return
  if(cancel){s=d.before;key=d.key}
  else remember(d.before,d.key)
  draw()
 }
 canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=e=>{
  if(drag?.id===e.pointerId)finishDrag(e.type==='pointercancel')
 }
 window.addEventListener('keydown',e=>{
  if(drag){
   if(e.key==='Escape')finishDrag(true)
   else if(e.key==='Control'&&drag.last)transformAt(drag.last,true)
   return
  }
  if($('maps').open||$('info').open||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return
  if(room.active)return
  if((e.ctrlKey||e.metaKey)&&!e.key.startsWith('Arrow')){
   if(e.key.toLowerCase()==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click()}
   if(e.key.toLowerCase()==='d'&&layer()){e.preventDefault();$('duplicate').click()}
   return
  }
  const o=layer()
  if(!o||o.locked)return
  if(curved(o)&&editingPath){
   if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();$('removeNode').click();return}
   if(e.key.toLowerCase()==='e'&&!e.repeat){e.preventDefault();$(activeNode(o)===0?'extendStart':'extendEnd').click();return}
  }
  if(e.key==='Delete')$('remove').click()
  const delta={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key]
  if(delta){e.preventDefault();change(()=>{o.x+=delta[0]*(e.ctrlKey?15:e.shiftKey?10:1);o.y+=delta[1]*(e.ctrlKey?15:e.shiftKey?10:1)})}
 })
}
function validFree(f){
 if(!f||!Array.isArray(f.items)||f.items.length>2000)return false
 const valid=(o,list)=>Object.entries(list).every(([k,[,min,max]])=>Number.isFinite(o[k])&&o[k]>=min&&o[k]<=max)
 return valid(f,fields.pageFields)&&f.items.every(o=>o&&validSpace(o)&&valid(o,fields.transform)&&valid(o,fields.array)&&Number.isInteger(o.nx)&&Number.isInteger(o.ny)&&Number.isInteger(o.i)&&dies[o.i]&&modes.includes(o.seam)&&(o.fold===undefined||modes.includes(o.fold))&&[0,90,180,270].includes(o.turn)&&['mx','my','back','four','hidden','locked'].every(k=>typeof o[k]==='boolean')&&o.colors&&typeof o.colors==='object'&&!Array.isArray(o.colors)&&Object.entries(o.colors).every(([j,c])=>/^[0-4]$/.test(j)&&color(c)))&&copiesCount(f.items)<=12000
}
