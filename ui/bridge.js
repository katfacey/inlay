// The editor is packaged locally. No HTTP listener or remote content is needed.
const nativeIO=(()=>{
 const send=window.InlayAndroid?msg=>window.InlayAndroid.send(msg):window.ipc?msg=>window.ipc.postMessage(msg):null
 let queue=Promise.resolve(),id=0
 const responses=new Map()
 window.inlayFeedback=(key,ok,txt)=>{
  const pending=responses.get(key)
  if(pending){responses.delete(key);ok?pending.resolve():pending.reject(new Error(txt))}
  if(txt)notice(txt)
 }
 let timer
 function notice(text){
  const el=document.getElementById('nativeStatus')
  if(!el)return
  el.textContent=text;el.hidden=false
  clearTimeout(timer);timer=setTimeout(()=>el.hidden=true,5500)
 }
 function command(msg){
  return new Promise((resolve,reject)=>{
   const key=++id
   responses.set(key,{resolve,reject})
   send(key+' '+msg)
   setTimeout(()=>{if(responses.delete(key))reject(new Error('Save timed out'))},60000)
  })
 }
 async function save(name,blob){
  await command('start '+name)
  for(let offset=0;offset<blob.size;offset+=196608){
   const bytes=new Uint8Array(await blob.slice(offset,offset+196608).arrayBuffer())
   let text=''
   for(let j=0;j<bytes.length;j+=8192)text+=String.fromCharCode(...bytes.subarray(j,j+8192))
   await command('chunk '+btoa(text))
  }
  await command('finish')
 }
 if(send)document.addEventListener('click',e=>{
  const a=e.target.closest('a[href]')
  if(a&&a.href.startsWith('https://')){e.preventDefault();send('0 link '+a.href)}
 })
 window.inlaySmoke=async()=>{
  try{
   if(dies.length!==150||!art.svg.includes('<path')||!validate(s))throw Error('editor state')
   if(typeof CompressionStream==='undefined')throw Error('CompressionStream')
   const file=await materialsSmoke()
   await save('Smoke.png',file)
   send('0 passed')
  }catch(e){send('0 failed '+String(e))}
 }
 async function materialsSmoke(){
  const code='const api=('+bakeEngine.toString()+')();onmessage=e=>api.run(e.data)'
  const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
  const worker=new Worker(url)
  try{return await new Promise((resolve,reject)=>{
   worker.onmessage=e=>{if(e.data.blob)resolve(e.data.blob)}
   worker.onerror=()=>reject(Error('Bake worker failed'))
   worker.postMessage({W:2,H:2,paint:new Uint8Array(16),mask:new Uint8Array([0,255,255,0]),maps:['Height'],wrap:'',cfg:materials.current()})
  })}finally{worker.terminate();URL.revokeObjectURL(url)}
 }
 return {enabled:!!send,save(name,blob){queue=queue.then(()=>save(name,blob)).catch(err=>notice(err.message))}}
})()
