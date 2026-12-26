const materials=(()=>{
 const settings={
  metal:['Trace metallic',0,100,1,100,'%'],baseMetal:['Backing metallic',0,100,1,0,'%'],
  rough:['Trace roughness',0,100,1,28,'%'],baseRough:['Backing roughness',0,100,1,68,'%'],
  height:['Relief height',0,100,1,85,'%'],edge:['Edge softness',0,12,.25,1,' px'],
  normal:['Normal strength',0,10,.1,2,'×'],bump:['Bump contrast',0,150,1,90,'%'],
  displace:['Displacement',0,100,1,65,'%'],occlusion:['AO strength',0,150,1,80,'%'],
  radius:['AO radius',1,64,1,8,' px']
 }
 const descriptions={
  BaseColor:'sRGB • Unlit palette for metallic / roughness shaders.',
  Metallic:'Linear • White is metal. Black is dielectric.',
  Roughness:'Linear • White scatters reflections. Black is smooth.',
  Glossiness:'Linear • Exact inverse of roughness. White is polished.',
  Diffuse:'sRGB • Diffuse reflectance for specular / gloss shaders. Pure metals contribute no diffuse light.',
  Specular:'sRGB • Colored metal reflections and 4% linear dielectric reflectance.',
  Height:'16-bit linear • Relative surface elevation. White is higher.',
  Bump:'16-bit linear • Grayscale relief with adjustable contrast around midgray.',
  Displacement:'16-bit linear • Backing is neutral gray (0.5). White raises the surface and black cuts into it.',
  NormalGL:'Linear RGB • Tangent space, +Y green. Use a Normal Map node.',
  NormalDX:'Linear RGB • Tangent space, −Y green. Inverse green of NormalGL.',
  AO:'Linear • Local occlusion estimated from the contour height field. White is unoccluded.',
  ORM:'Linear RGB • Red = occlusion, green = roughness, blue = metallic.',
  Mask:'Linear • White isolates traces. Use for material blending or cutout opacity.'
 }
 const names=Object.keys(descriptions)
 const labels=['Base color','Metallic','Roughness','Glossiness','Diffuse','Specular','Height','Bump','Displacement','Normal +Y','Normal −Y','Ambient occlusion','Packed ORM','Trace mask']
 const defaults=()=>({...Object.fromEntries(Object.entries(settings).map(([k,v])=>[k,v[4]])),engraved:false})
 const current=()=>({...defaults(),...s.material})
 const valid=v=>v&&typeof v==='object'&&!Array.isArray(v)&&typeof v.engraved==='boolean'&&Object.entries(settings).every(([k,[,lo,hi]])=>Number.isFinite(v[k])&&v[k]>=lo&&v[k]<=hi)
 function maskSVG(svg){
  return svg.replace(/<rect [^>]+>/g,r=>r.replace(/fill="[^"]+"/,'fill="#000000"')).replace(/<path [^>]+>/g,r=>r.replace(/#[0-9a-f]{6}/ig,r.includes('data-field=')?'#000000':'#ffffff'))
 }
 let draft,source,cache,worker,token=0,timeout,previewId='NormalGL',busy=false
 const api=bakeEngine()
 function chooseSource(){
  const motif=$('targetMap').value==='motif'&&selected()
  if(motif){
   const {i,q,seam}=motif
   source={W:100,H:100,svg:single(i,q,s.weight,repeatOf(motif)).replace('</title>','</title>'+rect(0,0,100,100,q[1])),wrap:seam==='Original'?'':seam,label:dies[i].name+'-'+repeatOf(motif)}
  }else source={W:art.W,H:art.H,svg:art.svg,wrap:'',label:filename()}
  cache=null;token++;updateDimensions();preview()
 }
 function dimensions(size){
  const scale=size/Math.max(source.W,source.H)
  return {W:Math.max(1,Math.round(source.W*scale)),H:Math.max(1,Math.round(source.H*scale))}
 }
 function updateDimensions(){
  const {W,H}=dimensions(+$('mapSize').value)
  $('mapDims').textContent=W+' × '+H+' px'+(Math.max(W,H)>4096?' · high memory use':'')
 }
 async function raster(size){
  const {W,H}=dimensions(size)
  const svg=source.svg.replace('width="'+source.W+'" height="'+source.H+'"','width="'+W+'" height="'+H+'"')
  const wrap=source.wrap
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H
  const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
  async function draw(text){
   const img=new Image()
   img.src=URL.createObjectURL(new Blob([text],{type:'image/svg+xml'}))
   try{await img.decode();ctx.drawImage(img,0,0,W,H)}
   finally{URL.revokeObjectURL(img.src)}
  }
  await draw(maskSVG(svg))
  const mask=new Uint8Array(W*H)
  for(let y=0;y<H;y+=256){
   const row=ctx.getImageData(0,y,W,Math.min(256,H-y)).data
   for(let j=0;j<row.length;j+=4)mask[y*W+(j>>2)]=row[j]
  }
  await draw(svg)
  const paint=ctx.getImageData(0,0,W,H).data
  canvas.width=canvas.height=1
  return {W,H,paint,mask,wrap}
 }
 function preview(){
  clearTimeout(timeout)
  $('mapDescription').textContent=descriptions[previewId]
  $('singleMap').textContent='Save '+labels[names.indexOf(previewId)]+' PNG'
  for(const b of $('mapChoices').children)b.classList.toggle('active',b.dataset.name===previewId)
  const rev=token
  timeout=setTimeout(async()=>{
   try{
    const data=await (cache??=raster(640))
    if(rev!==token)return
    const name=previewId,{W,H}=data,c=$('mapImage')
    c.width=W;c.height=H
    const ctx=c.getContext('2d'),im=ctx.createImageData(W,H)
    const pixels=api.prepare({...data,cfg:draft},[name]).rows(name,0,H,true)
    const rgb=api.rgb.includes(name)
    for(let i=0;i<W*H;i++){
     im.data[4*i]=pixels[rgb?3*i:i]
     im.data[4*i+1]=pixels[rgb?3*i+1:i]
     im.data[4*i+2]=pixels[rgb?3*i+2:i]
     im.data[4*i+3]=255
    }
    ctx.putImageData(im,0,0)
   }catch(err){$('mapStatus').textContent='Preview failed. '+err.message}
  },45)
 }
 function populate(){
  for(const k of Object.keys(settings)){
   $('mat_'+k).value=draft[k];$('out_'+k).textContent=draft[k]+settings[k][5]
  }
  $('engrave').checked=draft.engraved
 }
 function saveSettings(){
  const next=structuredClone(draft)
  if(JSON.stringify(current())!==JSON.stringify(next))change(()=>{s.material=next})
 }
 function setBusy(value,msg){
  busy=value;$('mapStatus').textContent=msg
  $('mapControls').disabled=value;$('stopMap').hidden=!value
  for(const id of ['singleMap','zipMaps','doneMap','exitMap'])$(id).disabled=value
  if(!value){worker?.terminate();worker=null}
 }
 function stop(){token++;setBusy(false,'Export canceled.')}
 async function bake(pack){
  if(busy)return
  saveSettings()
  const rev=++token
  const maps=pack?names:[previewId],prefix=source.label
  setBusy(true,'Rasterizing the vector artwork…')
  try{
   const data=await raster(+$('mapSize').value)
   if(rev!==token)return
   const code='const api=('+bakeEngine.toString()+')();onmessage=e=>api.run(e.data).catch(err=>postMessage({error:err.message}))'
   const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
   try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
   worker.onerror=e=>setBusy(false,'Export failed. Try a smaller size. '+e.message)
   worker.onmessage=async e=>{
    if(rev!==token)return
    const {status,error,blob}=e.data
    if(status)$('mapStatus').textContent=status
    if(error)setBusy(false,'Export failed. '+error)
    if(blob){
     $('stopMap').hidden=true
     $('mapStatus').textContent='Choose where to save…'
     const result=await download(prefix+(pack?'_PBR.zip':'_'+previewId+'.png'),blob)
     if(rev===token)setBusy(false,result)
    }
   }
   const notes=['INLAY / '+prefix,data.W+' × '+data.H+' pixels','',
    'Use BaseColor, Metallic and Roughness OR Diffuse, Specular and Glossiness.',
    'Read color maps as sRGB and everything else as non-color data.',
    'Choose one normal convention. Use height or bump as alternatives to normals to avoid doubling relief.',
    'For real displacement use a subdivided mesh and midlevel 0.5. Set physical scale for your model.',
    'AO is a local height-field estimate. Mask is trace coverage, not the alpha of the solid backing.',
    'The source is flat artwork. Material values are artistic settings, not physical measurements.',
    '',...names.map(n=>n+' — '+descriptions[n]),'',
    'Photo-derived circuit traces. Source credits follow.',
    'https://so-much-stuff.com/pdp8/flipchip/flipchip.php',
    source.svg.match(/<desc>([\s\S]*?)<\/desc>/)?.[1]||''].join('\n')
   worker.postMessage({...data,cfg:draft,maps,prefix,notes,pack},[data.mask.buffer,data.paint.buffer])
  }catch(err){setBusy(false,'Export failed. Try a smaller size. '+err.message)}
 }
 function init(){
  const dialog=$('maps')
  for(const [k,[label,min,max,step]] of Object.entries(settings)){
   const group=['metal','baseMetal','rough','baseRough'].includes(k)?'finishFields':'reliefFields'
   $(group).insertAdjacentHTML('beforeend','<label>'+label+'<output id="out_'+k+'"></output><input id="mat_'+k+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'"></label>')
   $('mat_'+k).oninput=e=>{draft[k]=+e.target.value;$('out_'+k).textContent=draft[k]+settings[k][5];preview()}
  }
  names.forEach((name,i)=>{
   const b=document.createElement('button');b.dataset.name=name;b.textContent=labels[i]
   b.onclick=()=>{previewId=name;preview()}
   $('mapChoices').append(b)
  })
  $('openMaps').onclick=()=>{
   draft=current();populate();$('mapStatus').textContent=''
   $('targetMap').options[1].disabled=!selected()
   $('targetMap').value='panel'
   dialog.showModal();chooseSource()
  }
  $('targetMap').onchange=chooseSource
  $('mapSize').onchange=updateDimensions
  $('engrave').onchange=e=>{draft.engraved=e.target.checked;preview()}
  $('resetMap').onclick=()=>{draft=defaults();populate();preview()}
  $('exitMap').onclick=()=>dialog.close()
  $('doneMap').onclick=()=>{saveSettings();dialog.close()}
  dialog.oncancel=e=>{if(busy){e.preventDefault();stop()}}
  dialog.onclose=()=>{token++;clearTimeout(timeout);cache=null}
  $('singleMap').onclick=()=>bake(false)
  $('zipMaps').onclick=()=>bake(true)
  $('stopMap').onclick=stop
 }
 return {init,valid,current,maskSVG}
})()
