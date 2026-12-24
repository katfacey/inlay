// This function runs in a dedicated worker for exports and locally for the small preview.
function bakeEngine(){
 const clamp=x=>Math.min(1,Math.max(0,x))
 const u8=x=>Math.round(clamp(x)*255)
 const linear=Array.from({length:256},(_,i)=>i<=10?i/3294.6:((i/255+.055)/1.055)**2.4)
 const srgb=Array.from({length:4097},(_,i)=>u8(i<13?12.92*i/4096:1.055*(i/4096)**(1/2.4)-.055))
 const deep=['Height','Bump','Displacement']
 const rgb=['BaseColor','Diffuse','Specular','NormalGL','NormalDX','ORM']
 // Fractional box filter. Each pass copies just one scanline.
 function smooth(field,W,H,r,wrap){
  if(r<=0)return
  const line=new Float32Array(Math.max(W,H))
  const k=Math.floor(r),frac=r-k
  for(let pass=0;pass<2;pass++)for(let dir=0;dir<2;dir++){
   const len=dir?H:W,count=dir?W:H,step=dir?W:1
   const cycle=wrap.includes(dir?'Y':'X')
   const pos=x=>cycle?((x%len)+len)%len:Math.min(len-1,Math.max(0,x))
   for(let i=0;i<count;i++){
    const offset=dir?i:i*W
    for(let j=0;j<len;j++)line[j]=field[offset+j*step]
    let sum=0
    for(let j=-k;j<=k;j++)sum+=line[pos(j)]
    for(let j=0;j<len;j++){
     field[offset+j*step]=(sum+frac*(line[pos(j-k-1)]+line[pos(j+k+1)]))/(2*r+1)
     sum+=line[pos(j+k+1)]-line[pos(j-k)]
    }
   }
  }
 }
 function prepare({W,H,mask,paint,cfg:c,wrap},maps){
  const scale=Math.max(W,H)/2048,sign=c.engraved?-1:1,amp=c.height/100
  const h=Float32Array.from(mask,v=>v/255)
  smooth(h,W,H,c.edge*scale,wrap)
  const idx=(x,y)=>{
   if(x<0||x>=W)x=wrap.includes('X')?((x%W)+W)%W:Math.max(0,Math.min(W-1,x))
   if(y<0||y>=H)y=wrap.includes('Y')?((y%H)+H)%H:Math.max(0,Math.min(H-1,y))
   return y*W+x
  }
  let ao
  if(maps.includes('AO')||maps.includes('ORM')){
   ao=new Uint8Array(W*H)
   const radii=[...new Set([.2,.5,1].map(k=>Math.max(1,Math.round(c.radius*scale*k))))]
   const offsets=[]
   for(const r of radii)for(let j=0;j<8;j++){
    const a=j*Math.PI/4
    offsets.push([Math.round(r*Math.cos(a)),Math.round(r*Math.sin(a))])
   }
   const factor=c.occlusion/100*amp*2/offsets.length
   for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i++){
    let sum=0
    for(let j=0;j<offsets.length;j++){
     const d=offsets[j]
     sum+=Math.max(0,sign*(h[idx(x+d[0],y+d[1])]-h[i]))
    }
    ao[i]=u8(1-sum*factor)
   }
  }
  function rows(name,first,end,preview=false){
   const channels=rgb.includes(name)?3:1,wide=deep.includes(name)&&!preview
   const stride=W*(wide?2:channels)+(preview?0:1)
   const data=new Uint8Array(stride*(end-first))
   let k=0
   for(let y=first;y<end;y++){
    if(!preview)data[k++]=0
    for(let x=0,i=y*W;x<W;x++,i++){
     const m=mask[i]/255,metal=(c.baseMetal+(c.metal-c.baseMetal)*m)/100
     const rough=(c.baseRough+(c.rough-c.baseRough)*m)/100
     let value=0
     switch(name){
      case 'BaseColor':case 'Diffuse':case 'Specular':
       for(let j=0;j<3;j++){
        const v=paint[4*i+j]
        data[k++]=name==='BaseColor'?v:srgb[Math.round(4096*(name==='Diffuse'?linear[v]*(1-metal):.04*(1-metal)+linear[v]*metal))]
       }
       continue
      case 'ORM':data[k++]=ao[i];data[k++]=u8(rough);data[k++]=u8(metal);continue
      case 'AO':data[k++]=ao[i];continue
      case 'Metallic':data[k++]=u8(metal);continue
      case 'Roughness':data[k++]=u8(rough);continue
      case 'Glossiness':data[k++]=255-u8(rough);continue
      case 'Mask':data[k++]=mask[i];continue
      case 'Height':value=amp*(sign>0?h[i]:1-h[i]);break
      case 'Bump':value=.5+sign*amp*(h[i]-.5)*c.bump/100;break
      case 'Displacement':value=.5+sign*.5*amp*h[i]*c.displace/100;break
      case 'NormalGL':case 'NormalDX':{
       const f=sign*amp*scale*c.normal*.5
       const a=(h[idx(x-1,y)]-h[idx(x+1,y)])*f
       const b=(h[idx(x,y+1)]-h[idx(x,y-1)])*f
       const r=.5/Math.sqrt(a*a+b*b+1)
       data[k++]=u8(.5+a*r)
       const green=u8(.5+b*r)
       data[k++]=name==='NormalGL'?green:255-green
       data[k++]=u8(.5+r)
       continue
      }
     }
     if(wide){
      const v=Math.round(65535*clamp(value))
      data[k++]=v>>>8;data[k++]=v&255
     }else data[k++]=u8(value)
    }
   }
   return data
  }
  return {rows}
 }
 const bytes=s=>new TextEncoder().encode(s)
 const table=Uint32Array.from({length:256},(_,k)=>{
  for(let i=0;i<8;i++)k=k&1?0xedb88320^(k>>>1):k>>>1
  return k
 })
 function crc(parts){
  let c=-1
  for(const a of parts)for(let i=0;i<a.length;i++)c=table[(c^a[i])&255]^(c>>>8)
  return (c^-1)>>>0
 }
 const be=n=>new Uint8Array([n>>>24,n>>>16,n>>>8,n])
 const le=n=>be(n).reverse(),short=n=>new Uint8Array([n,n>>>8])
 function chunk(name,a){
  const b=bytes(name)
  return [be(a.length),b,a,be(crc([b,a]))]
 }
 async function png(name,W,H,bake){
  const stream=new CompressionStream('deflate')
  const encoded=new Response(stream.readable).arrayBuffer()
  const writer=stream.writable.getWriter()
  for(let y=0;y<H;y+=96)await writer.write(bake.rows(name,y,Math.min(H,y+96)))
  await writer.close()
  const h=new Uint8Array([...be(W),...be(H),deep.includes(name)?16:8,rgb.includes(name)?2:0,0,0,0])
  const parts=[new Uint8Array([137,80,78,71,13,10,26,10]),...chunk('IHDR',h)]
  if(['BaseColor','Diffuse','Specular'].includes(name))parts.push(...chunk('sRGB',new Uint8Array([0])))
  return [...parts,...chunk('IDAT',new Uint8Array(await encoded)),...chunk('IEND',new Uint8Array())]
 }
 function archive(){
  const local=[],central=[]
  let offset=0,n=0
  function add(name,parts){
   const file=bytes(name),size=parts.reduce((a,b)=>a+b.length,0)
   const common=[short(20),short(0),short(0),short(0),short(33),le(crc(parts)),le(size),le(size),short(file.length),short(0)]
   local.push(le(0x04034b50),...common,file,...parts)
   central.push(le(0x02014b50),short(20),...common,short(0),short(0),short(0),le(0),le(offset),file)
   offset+=30+file.length+size;n++
  }
  function finish(){
   const size=central.reduce((a,b)=>a+b.length,0)
   return new Blob([...local,...central,le(0x06054b50),short(0),short(0),short(n),short(n),le(size),le(offset),short(0)],{type:'application/zip'})
  }
  return {add,finish}
 }
 async function run(job){
  const {maps,W,H,prefix,pack,notes}=job
  postMessage({status:'Building surface relief…'})
  const bake=prepare(job,maps),zip=archive()
  for(const [j,name] of maps.entries()){
   postMessage({status:(j+1)+' / '+maps.length+'   '+name})
   const parts=await png(name,W,H,bake)
   if(!pack){postMessage({blob:new Blob(parts,{type:'image/png'})});return}
   zip.add(prefix+'_'+name+'.png',parts)
  }
  zip.add('README.txt',[bytes(notes)])
  zip.add('Material.json',[bytes(JSON.stringify({W,H,settings:job.cfg,maps},null,2))])
  postMessage({blob:zip.finish()})
 }
 return {prepare,rgb,run}
}
