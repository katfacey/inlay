const $=id=>document.getElementById(id)
const defaults=()=>({edition:'Backprint-1',seed:'DEC-68',layout:'Reliquary',family:5,mirror:'Four-way',cols:9,rows:7,weight:0,mix:58,p:[...palettes['Silver on black']],edits:{}})
let s=defaults(),art,key,zoom=1,historyStack=[],redoStack=[]
const selectOptions={layout:['Reliquary','Tablets','Frieze','Mosaic','Veneer','Archive'],mirror:['Four-way','Bilateral','Vertical','Free'],family:[...schools.slice(0,5),'Mixed DEC',schools[5],'Mixed · all boards'],filter:['All motifs · 171',...schools],palette:[...Object.keys(palettes),'Custom']}
for(const [id,list] of Object.entries(selectOptions))list.forEach((x,j)=>$(id).add(new Option(x,id==='family'?j:x)))
const ranges={cols:['Columns',5,17,2],rows:['Rows',5,17,2],mix:['Repeated tiles %',0,100,1],weight:['Trace expansion',0,5,.5]}
for(let [id,[label,min,max,step]] of Object.entries(ranges))$('ranges').insertAdjacentHTML('beforeend',`<label for="${id}">${label}<output id="${id}Out"></output></label><input id="${id}" type="range" min="${min}" max="${max}" step="${step}">`)
const selected=()=>art.tiles[key]
const edit=()=>s.free?layer():(s.edits[key]??={})
function remember(snapshot,k){
 redoStack=[]
 historyStack.push([snapshot,k])
 if(historyStack.length>100)historyStack.shift()
}
function change(fn){
 remember(structuredClone(s),key)
 fn();draw()
}
function fit(){
 const scale=Math.min(($('viewport').clientWidth-44)/art.W,($('viewport').clientHeight-(s.free?108:44))/art.H)
 $('canvas').style.width=Math.max(50,scale*art.W*zoom)+'px'
 if(!room.active)$('zoom').textContent=Math.round(zoom*100)+'%'
}
presets.forEach(([name],j)=>$('preset').add(new Option(name,j)))
$('preset').onchange=()=>{if($('preset').value!=='')change(()=>{const silver=$('palette').value==='Silver on black';s={...preset(+$('preset').value),draft:s.draft,material:s.material};if(silver)s.p=[...palettes['Silver on black']];key=null;zoom=1;$('preset').value=''})}
new ResizeObserver(()=>{fit();if(s.free)decorate()}).observe($('viewport'))
for(let id of ['global','local']){
 ;['Base','Field','Metal','Light','Inlay'].forEach((name,j)=>{
 let label=document.createElement('label'),input=document.createElement('input')
 input.type='color';input.id=id+j;label.append(input,name);$(id).append(label)
 input.onchange=()=>change(()=>{if(id==='global')s.p[j]=input.value;else (edit().colors??={})[j]=input.value})
 })
}
let lastLibrary=''
function inspect(){
 syncControls()
 document.querySelector('.selected')?.classList.remove('selected')
 if(!s.free)document.querySelector('[data-key="'+key+'"]').classList.add('selected')
 const {i,q,seam}=selected()||{i:-1,q:s.p}
 if(i!==-1){
 $('seam').value=seam
 $('foldRow').hidden=seam!=='Original'
 for(const axis of ['X','Y']){
  $('fold'+axis).checked=foldOf(selected()).includes(axis)
  $('fold'+axis).disabled=!!layer()?.locked
 }
 $('name').textContent=dies[i].name
 $('source').textContent=schools[dies[i].family]
 $('crop').src='data:image/jpeg;base64,'+dies[i].photo
 $('original').href=dies[i].src
 $('preview').style.background=q[0];$('preview').innerHTML=single(i,q,s.weight,repeatOf(selected()))
 q.forEach((c,j)=>$('local'+j).value=c)
 }
 const stamp=[q.join(''),s.weight,$('search').value,$('filter').selectedIndex,!!s.free].join('|')
 if(lastLibrary===stamp){
  for(const b of $('library').children)b.classList.toggle('active',+b.dataset.id===i)
  return
 }
 lastLibrary=stamp
 $('library').replaceChildren()
 dies.forEach((d,j)=>{
 if(!d.name.toUpperCase().includes($('search').value.trim().toUpperCase()))return
 if($('filter').selectedIndex&&$('filter').selectedIndex!==d.family+1)return
 const btn=document.createElement('button')
 btn.title=d.name;btn.setAttribute('aria-label',d.name);btn.style.background=q[0]
 btn.innerHTML=single(j,q,s.weight)
 if(i===j)btn.className='active'
 btn.dataset.id=j
 btn.draggable=!!s.free
 btn.ondragstart=e=>e.dataTransfer.setData('application/x-inlay',String(j))
 btn.onclick=()=>s.free?addBoard(j):change(()=>Object.assign(edit(),{i:j,turn:0}))
 $('library').append(btn)
 })
}
$('axes').onchange=()=>change(()=>s.axes=$('axes').value)
for(const axis of ['X','Y'])$('fold'+axis).onchange=()=>change(()=>{
 edit().fold=['X','Y'].filter(a=>$('fold'+a).checked).join('')||'Original'
})
function draw(){
 $('axes').value=s.axes??'XY'
 for(const id of ['seed','layout','family','mirror',...Object.keys(ranges)]){
 if($(id).value!==String(s[id]))$(id).value=s[id]
 if(ranges[id])$(id+'Out').textContent=s[id]
 }
 $('palette').value=Object.keys(palettes).find(k=>String(palettes[k])===String(s.p))||'Custom'
 s.p.forEach((c,j)=>$('global'+j).value=c)
 art=s.free?freeArt(s):compose(s)
 $('notice').textContent=new Set(Object.values(art.tiles).filter(t=>!t.hidden).map(t=>t.i)).size+' distinct boards in this panel'
 $('canvas').innerHTML=art.svg
 if(!art.tiles[key])key=s.free?(s.free.items.length?String(s.free.items.length-1):null):(s.cols-1)/2+'-'+(s.rows-1)/2
 $('dims').textContent=art.W+' × '+art.H+' SVG'
 $('count').textContent=s.free?s.free.items.length+' layers / '+copiesCount(s.free.items)+' instances':Object.keys(art.tiles).length+' tiles / '+Object.keys(s.edits).length+' edits'
 $('rough').value=materials.current().rough
 fit();inspect();room.update()
}
for(let id of ['seed','layout','family','mirror',...Object.keys(ranges)])$(id).oninput=()=>change(()=>{
 s[id]=ranges[id]||id==='family'?Number($(id).value):$(id).value
 if(['layout','rows','cols'].includes(id))key=null
})
$('palette').onchange=()=>{if(palettes[$('palette').value])change(()=>s.p=[...palettes[$('palette').value]])}
$('search').oninput=inspect
$('about').onclick=()=>{
 const used=new Set(Object.values(art.tiles).filter(t=>!t.hidden).map(t=>t.i))
 $('links').replaceChildren(...dies.map((d,i)=>{
 const a=document.createElement('a');a.href=d.src;a.target='_blank';a.rel='noopener';a.textContent=d.name+(d.credit?' · '+d.credit:'')
 if(used.has(i))a.className='used'
 return a
 }))
 $('info').showModal()
}
$('close').onclick=()=>$('info').close()
$('roll').onclick=()=>change(()=>s.seed=crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase())
$('canvas').onclick=ev=>{if(s.free)return;const t=ev.target.closest('[data-key]');if(t){key=t.dataset.key;inspect()}}
$('filter').onchange=inspect
$('turn').onclick=()=>change(()=>edit().turn=(selected().turn+90)%360)
$('revert').onclick=()=>change(()=>{if(s.free)layer().colors={};else delete s.edits[key]})
$('clear').onclick=()=>change(()=>s.edits={})
function restore(from,to){
 if(from.length){to.push([s,key]);[s,key]=from.pop();draw()}
}
$('undo').onclick=()=>restore(historyStack,redoStack)
$('redo').onclick=()=>restore(redoStack,historyStack)
$('reset').onclick=()=>change(()=>{s={...defaults(),draft:s.draft};$('search').value='';key=null;zoom=1;$('filter').selectedIndex=0})
for(let id of ['fit','minus','plus'])$(id).onclick=()=>{
 if(room.active)return room.control(id)
 zoom=id==='fit'?1:Math.max(.5,Math.min(6,zoom*(id==='plus'?1.25:.8)))
 fit();if(s.free)decorate();let v=$('viewport');v.scrollTo((v.scrollWidth-v.clientWidth)/2,(v.scrollHeight-v.clientHeight)/2)
}
async function download(name,data,type){
 name=name.replace(/[^a-zA-Z0-9_.-]/g,'_')
 const blob=type?new Blob([data],{type}):data
 if(nativeIO.enabled)return nativeIO.save(name,blob)
 if(window.showSaveFilePicker&&navigator.userActivation?.isActive){
  const ext=name.split('.').pop()
  const mime={json:'application/json',svg:'image/svg+xml',png:'image/png',zip:'application/zip'}[ext]
  try{
   const handle=await window.showSaveFilePicker({suggestedName:name,types:[{accept:{[mime]:['.'+ext]}}]})
   const stream=await handle.createWritable()
   await stream.write(blob)
   await stream.close()
   nativeIO.notice('File saved.')
   return 'File saved.'
  }catch(err){
   if(err.name==='AbortError')return 'Save canceled.'
   if(err.name!=='SecurityError'){
    nativeIO.notice('Could not save the selected file.')
    return 'Save failed.'
   }
  }
 }
 const a=document.createElement('a')
 a.download=name;a.href=URL.createObjectURL(blob)
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 return 'Download started.'
}
const filename=()=> 'Inlay-'+s.seed.replace(/[^a-z0-9_-]/gi,'_')
$('svg').onclick=()=>download(filename()+'.svg',art.svg,'image/svg+xml')
$('cut').onclick=()=>{let {i,q,seam}=selected();download(dies[i].name+'-'+repeatOf(selected())+'.svg',single(i,q,s.weight,repeatOf(selected())),'image/svg+xml')}
window.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){
  e.preventDefault()
  if(!e.repeat&&!document.querySelector('dialog[open]'))$('save').click()
 }
})
$('save').onclick=()=>download(filename()+'.json',JSON.stringify(s,null,2),'application/json')
$('open').onclick=()=>$('file').click()
const color=c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)
function validate(t){
 if(t.edition!=='Backprint-1'||typeof t.seed!=='string'||t.seed.length>100||!selectOptions.layout.includes(t.layout)||!selectOptions.mirror.includes(t.mirror)||!Number.isInteger(t.family)||t.family<0||t.family>=pools.length||('axes' in t&&!modes.slice(1).includes(t.axes)))return false
 for(let [k,[,min,max,step]] of Object.entries(ranges))if(!Number.isFinite(t[k])||t[k]<min||t[k]>max||(t[k]-min)%step)return false
 if(!Array.isArray(t.p)||t.p.length!==5||!t.p.every(color)||!t.edits||typeof t.edits!=='object'||Array.isArray(t.edits))return false
 for(let [k,e] of Object.entries(t.edits)){
 if(!/^\d{1,2}-\d{1,2}$/.test(k)||!e||typeof e!=='object'||Array.isArray(e))return false
 if('i' in e&&(!Number.isInteger(e.i)||!dies[e.i]))return false
 if('fold' in e&&!modes.includes(e.fold))return false
  if('seam' in e&&!modes.includes(e.seam))return false
 if('turn' in e&&![0,90,180,270].includes(e.turn))return false
 if('colors' in e&&(!e.colors||typeof e.colors!=='object'||Array.isArray(e.colors)||Object.entries(e.colors).some(([j,c])=>!/^\d$/.test(j)||+j>4||!color(c))))return false
 }
 if(t.material!==undefined&&!materials.valid(t.material))return false
 if(t.draft!==undefined){
  const d=t.draft
  if(!d||!validFree(d.scene)||!Array.isArray(d.p)||d.p.length!==5||!d.p.every(color)||!Number.isFinite(d.weight)||d.weight<0||d.weight>5)return false
 }
 return !('free' in t)||validFree(t.free)
}
$('file').onchange=async ev=>{
 const f=ev.target.files[0];if(!f)return
 ev.target.value=''
 try{if(f.size>4000000)throw Error();const t=JSON.parse(await f.text());if(!validate(t))throw Error();change(()=>{s=t;key=null})}
 catch{alert('Choose a Backprint project JSON. Earlier INLAY projects use a different motif library.')}
}
$('png').onclick=async()=>{
 const image=new Image(),c=document.createElement('canvas'),name=filename(),scale=Number($('size').value)/Math.max(art.W,art.H)
 c.width=Math.round(art.W*scale);c.height=Math.round(art.H*scale)
 image.src=URL.createObjectURL(new Blob([art.svg.replace('width="'+art.W+'" height="'+art.H+'"','width="'+c.width+'" height="'+c.height+'"')],{type:'image/svg+xml'}))
 $('png').disabled=true
 try{await image.decode();c.getContext('2d').drawImage(image,0,0,c.width,c.height)
 const blob=await new Promise(resolve=>c.toBlob(resolve));if(!blob)throw Error();download(name+'.png',blob)}
 catch{alert('PNG failed. Try a smaller size.')}
 finally{URL.revokeObjectURL(image.src);$('png').disabled=false}
}
initFree()
materials.init()
room.init()
draw()
