const room=(()=>{
 const vertex=`#version 300 es
 void main(){
 vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(p*2.-1.,0.,1.);
 }`
 const fragment=`#version 300 es
 precision highp float;
 uniform sampler2D paint,metal;
 uniform vec2 resolution,halfSize,pan,texel;
 uniform vec4 surface;
 uniform float traceMetal;
 uniform float distanceToPanel,zoomFactor,lightAngle,rough;
 uniform vec3 axisX,axisY,axisZ;
 out vec4 pixel;

 // Analytic strip lights and softboxes, visible only in the polished surfaces.
 vec3 studio(vec3 r,vec3 p,float blur){
  r=normalize(r+.42*p);
  float c=cos(lightAngle),s=sin(lightAngle);
  vec2 q=mat2(c,s,-s,c)*r.xy;
  float a=q.x*.89+q.y*.45;
  float b=q.y*.95-q.x*.31;
  float soft=.025+blur*.23;
  float key=1.-smoothstep(.07,.07+soft,abs(a+.36));
  float side=1.-smoothstep(.024,.024+soft*.65,abs(a-.48));
  float top=1.-smoothstep(.12,.12+soft,abs(b-.59));
  float wall=.33+.27*smoothstep(-.9,.53,b)+.14*sin(7.*a+2.*b);
  return vec3(.94,.97,1.)*wall+
    (1.-blur*.51)*(key*vec3(.87,.89,.92)+side*vec3(.72,.70,.65)+top*vec3(.56,.58,.61))+
    vec3(.16)*exp(-14.*abs(a-.16));
 }
 vec3 panel(vec3 o,vec3 d,vec3 ddx,vec3 ddy,float bounce,out float hit){
  vec3 dim=vec3(halfSize,.031);
  vec3 inv=1./(d+vec3(1e-8));
  vec3 ta=(-dim-o)*inv,tb=(dim-o)*inv;
  vec3 nearT=min(ta,tb),farT=max(ta,tb);
  float t=max(max(nearT.x,nearT.y),nearT.z);
  hit=step(.0001,t)*step(t,min(min(farT.x,farT.y),farT.z));
  if(hit==0.)return vec3(0.);
  vec3 pos=o+t*d;
  vec3 core=dim-vec3(min(.006,min(halfSize.x,halfSize.y)*.1));
  vec3 normal=normalize(pos-clamp(pos,-core,core));
  float grazing=pow(1.-abs(dot(d,normal)),3.);
  vec3 refl=studio(reflect(d,normal),pos,rough);
  if(nearT.z!=t||pos.z<0.){
   float rim=abs(normal.z)<.998? .25:.048;
   return refl*(rim+grazing*.21)+vec3(.017,.019,.023);
  }
  vec2 factor=vec2(.5,-.5)/halfSize;
  vec2 uv=.5+pos.xy*factor;
  vec2 dx=t*(ddx.xy-d.xy*ddx.z/d.z)*factor;
  vec2 dy=t*(ddy.xy-d.xy*ddy.z/d.z)*factor;
  float lod=log2(max(1.,max(length(dx/texel),length(dy/texel))))+bounce*2.;
  vec3 col=textureLod(paint,uv,lod).rgb;
  float m=textureLod(metal,uv,lod).r;
  float surfaceLod=max(lod,log2(max(1.,surface.w*2.)));
  vec2 delta=texel*exp2(surfaceLod);
  float sx=textureLod(metal,uv+vec2(delta.x,0.),surfaceLod).r-textureLod(metal,uv-vec2(delta.x,0.),surfaceLod).r;
  float sy=textureLod(metal,uv+vec2(0.,delta.y),surfaceLod).r-textureLod(metal,uv-vec2(0.,delta.y),surfaceLod).r;
  vec3 n=normalize(normal+vec3(-sx,sy,0.)*(.38-.18*rough)*surface.z);
  vec3 shine=studio(reflect(d,n),pos,rough);
  vec3 baseRefl=studio(reflect(d,normal),pos,surface.y);
  vec3 dark=col*.78+baseRefl*(.028+.10*grazing);
  dark=mix(dark,col*(.26+baseRefl*.94)+baseRefl*.065,surface.x);
  vec3 silver=col*(.26+shine*.94)+shine*(.065+.18*grazing);
  vec3 finish=mix(dark,silver,m*traceMetal);
  return mix(finish,refl*.56,smoothstep(.005,.16,1.-normal.z));
 }
 void main(){
  vec2 v=(2.*gl_FragCoord.xy-resolution)/resolution.y-pan;
  vec3 o=axisZ*distanceToPanel;
  vec3 d=normalize(-axisZ+(axisX*v.x+axisY*v.y)*(.345/zoomFactor));
  vec3 dx=dFdx(d),dy=dFdy(d);
  float hit;
  vec3 color=panel(o,d,dx,dy,0.,hit);
  if(hit==0.){
   color=vec3(.004,.005,.007)+vec3(.023,.026,.032)*exp(-1.5*dot(v,v));
   float floorY=-halfSize.y-.042;
   if(d.y<-.0001&&o.y>floorY){
    float dist=(floorY-o.y)/d.y;
    vec3 f=o+d*dist;
    float pool=exp(-.67*dot(f.xz,f.xz));
    float shade=exp(-8.*max(0.,abs(f.x)-halfSize.x)-20.*abs(f.z));
    color+=vec3(.074,.077,.084)*pool*(1.-.94*shade);
    float reflected;
    vec3 mirror=panel(vec3(o.x,2.*floorY-o.y,o.z),d*vec3(1,-1,1),dx*vec3(1,-1,1),dy*vec3(1,-1,1),1.,reflected);
    color+=mirror*reflected*.27*exp(-3.3*abs(f.z));
   }
  }
  pixel=vec4(color,1.);
 }`
 let gl,program,canvas,uniform={},textures=[],enabled=false,ready=false,scheduled=0,serial=0,dirty=true
 let startPoint=null
 let yaw=-.29,pitch=.135,scale=1,px=0,py=0,hw=1,hh=1,tw=1,th=1
 const pointers=new Map()
 function shader(type,source){
  const sh=gl.createShader(type)
  gl.shaderSource(sh,source);gl.compileShader(sh)
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
  return sh
 }
 function setup(){
  gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true})
  if(!gl)throw Error('WebGL 2 unavailable')
  program=gl.createProgram()
  gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex))
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment))
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  for(const id of 'paint metal resolution halfSize pan texel surface traceMetal distanceToPanel zoomFactor lightAngle rough axisX axisY axisZ'.split(' '))uniform[id]=gl.getUniformLocation(program,id)
  textures=[gl.createTexture(),gl.createTexture()]
  gl.uniform1i(uniform.paint,0);gl.uniform1i(uniform.metal,1)
 }
 function eyeDistance(aspect){return Math.max(1.15,Math.max(hh,hw/aspect)*3.66+.08)}
 function pick(e){
  if(!ready||dirty)return
  const b=canvas.getBoundingClientRect()
  const x=(2*(e.clientX-b.left)/b.height-b.width/b.height-px)*.345/scale
  const y=(1-2*(e.clientY-b.top)/b.height-py)*.345/scale
  const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch)
  const dist=eyeDistance(canvas.width/canvas.height),z=cp*cy
  const dz=-z-x*sy-y*sp*cy
  if(dist*z<=.031||dz>=0)return
  const t=(.031-dist*z)/dz
  const u=.5+((dist-t)*cp*sy+t*(x*cy-y*sp*sy))/(2*hw)
  const v=.5-((dist-t)*sp+t*y*cp)/(2*hh)
  if(u<0||u>=1||v<0||v>=1)return
  const X=art.W*u,Y=art.H*v
  for(const [k,o] of Object.entries(art.tiles).reverse()){
   if(o.hidden||o.locked)continue
   if(s.free){
    const a=o.angle*Math.PI/180
    const tx=(X-o.x)*Math.cos(a)+(Y-o.y)*Math.sin(a)
    const ty=(Y-o.y)*Math.cos(a)-(X-o.x)*Math.sin(a)
    const inside=(p,w,n,g)=>{for(let i=0;i<n;i++)if(Math.abs(p-i*(w+g))<=w/2)return true;return false}
    if(!inside(tx,o.w,o.nx,o.gx)||!inside(ty,o.h,o.ny,o.gy))continue
   }else if(Math.abs(X-o.x)>o.w/2||Math.abs(Y-o.y)>o.w/2)continue
   key=k;inspect()
   $('hint').textContent=dies[o.i].name+' selected · Edit 2D for placement'
   break
  }
 }
 function render(){
  scheduled=0
  if(!enabled||!ready)return
  const ratio=Math.min(2,window.devicePixelRatio||1)
  const w=Math.max(1,Math.round(canvas.clientWidth*ratio)),h=Math.max(1,Math.round(canvas.clientHeight*ratio))
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  gl.viewport(0,0,w,h)
  const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch)
  gl.uniform3f(uniform.axisX,cy,0,-sy)
  gl.uniform3f(uniform.axisY,-sp*sy,cp,-sp*cy)
  gl.uniform3f(uniform.axisZ,cp*sy,sp,cp*cy)
  gl.uniform2f(uniform.resolution,w,h)
  gl.uniform2f(uniform.halfSize,hw,hh)
  gl.uniform2f(uniform.texel,1/tw,1/th)
  gl.uniform2f(uniform.pan,px,py)
  gl.uniform1f(uniform.lightAngle,+$('light').value*Math.PI/180)
  const mat=materials.current()
  gl.uniform4f(uniform.surface,mat.baseMetal/100,mat.baseRough/100,(mat.engraved?-1:1)*mat.normal*mat.height/170,mat.edge)
  gl.uniform1f(uniform.traceMetal,mat.metal/100)
  gl.uniform1f(uniform.rough,+$('rough').value/100)
  gl.uniform1f(uniform.distanceToPanel,eyeDistance(w/h))
  gl.uniform1f(uniform.zoomFactor,scale)
  gl.drawArrays(gl.TRIANGLES,0,3)
  $('zoom').textContent=Math.round(100*scale)+'%'
 }
 function request(){if(!scheduled&&enabled)scheduled=requestAnimationFrame(render)}
 function fail(err){
  console.error(err);enabled=false;document.body.classList.remove('inRoom')
  $('view3').disabled=true;$('view3').textContent='3D unavailable';$('view3').title=err.message
  $('view2').classList.add('active');$('view3').classList.remove('active');if(art)fit()
 }
 async function upload(token){
  const {W,H,svg}=art
  const size=Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE)),long=Math.max(W,H)
  const w=Math.max(1,Math.round(size*W/long)),h=Math.max(1,Math.round(size*H/long))
  const source=svg.replace('width="'+W+'" height="'+H+'"','width="'+w+'" height="'+h+'"')
  const mask=materials.maskSVG(source)
  const urls=[source,mask].map(raw=>URL.createObjectURL(new Blob([raw],{type:'image/svg+xml'})))
  try{
   const images=await Promise.all(urls.map(async url=>{const image=new Image();image.src=url;await image.decode();return image}))
   if(token!==serial||!enabled)return
   // Rasterize at explicit resolution before uploading to WebGL.
   const buffer=document.createElement('canvas');buffer.width=w;buffer.height=h
   const ctx=buffer.getContext('2d',{alpha:false})
   images.forEach((img,i)=>{
    ctx.drawImage(img,0,0,w,h)
    gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,textures[i])
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,buffer)
    gl.generateMipmap(gl.TEXTURE_2D)
   })
   hw=W/long;hh=H/long;tw=w;th=h;ready=true;dirty=false
   $('loading').hidden=true;$('photo').disabled=false
   render()
  }catch(e){if(token===serial)fail(e)}
  finally{urls.forEach(u=>URL.revokeObjectURL(u))}
 }
 let timer
 function update(){
  dirty=true;serial++;clearTimeout(timer)
  $('hint').textContent='Drag to orbit · Right drag to pan · Scroll to zoom'
  if(!enabled)return
  $('loading').hidden=false;$('photo').disabled=true
  timer=setTimeout(()=>upload(serial),ready?100:0)
 }
 function show(on){
  enabled=on&&!$('view3').disabled
  document.body.classList.toggle('inRoom',enabled)
  $('view3').classList.toggle('active',enabled);$('view2').classList.toggle('active',!enabled)
  if(!enabled){serial++;clearTimeout(timer);if(art){fit();if(s.free)decorate()}}
  else if(art&&dirty)update()
  else request()
 }
 function magnify(f,x=0,y=0){
  const next=Math.min(16,Math.max(.15,scale*f))
  px=x+(px-x)*next/scale;py=y+(py-y)*next/scale;scale=next
  request()
 }
 function control(id){
  if(id==='fit'||id==='front'){
   pitch=id==='fit'?.135:0;yaw=id==='fit'?-.29:0;px=py=0;scale=1;request()
  }else magnify(id==='plus'?1.25:.8)
 }
 function init(){
  canvas=$('glass')
  $('full').onclick=async()=>{if(document.fullscreenElement)await document.exitFullscreen();else await $('stage').requestFullscreen()}
  $('view2').onclick=()=>show(false);$('view3').onclick=()=>show(true)
  try{setup()}catch(e){fail(e);return}
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onpointerdown=e=>{
   if(pointers.size>=2)return
   startPoint=!pointers.size&&e.button===0&&!e.shiftKey?e:null
   canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e)
  }
  canvas.onpointerup=e=>{
   if(startPoint?.pointerId===e.pointerId)pick(e)
   startPoint=null;pointers.delete(e.pointerId)
  }
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{pointers.delete(e.pointerId);startPoint=null}
  canvas.onpointermove=e=>{
   const prev=pointers.get(e.pointerId)
   if(!prev)return
   if(startPoint){
    if(Math.hypot(startPoint.clientX-e.clientX,startPoint.clientY-e.clientY)<4)return
    startPoint=null
   }
   $('hint').textContent='Drag to orbit · Right drag to pan · Scroll to zoom'
   const x=e.clientX-prev.clientX,y=e.clientY-prev.clientY,h=canvas.clientHeight
   pointers.set(e.pointerId,e)
   if(pointers.size===2){
    const other=[...pointers.values()].find(p=>p.pointerId!==e.pointerId)
    const distance=p=>Math.hypot(p.clientX-other.clientX,p.clientY-other.clientY)
    magnify(distance(e)/Math.max(1,distance(prev)));px+=x/h;py-=y/h
   }else if((e.buttons&6)||e.shiftKey){px+=2*x/h;py-=2*y/h}
   else{yaw-=x*.008;pitch=Math.min(1.563,Math.max(-1.563,pitch+y*.008))}
   request()
  }
  canvas.addEventListener('wheel',e=>{
   e.preventDefault();const b=canvas.getBoundingClientRect()
   magnify(Math.exp(-Math.sign(e.deltaY)*Math.min(.32,Math.abs(e.deltaY)*(e.deltaMode?.05:.0016))),2*(e.clientX-b.left-b.width/2)/b.height,1-2*(e.clientY-b.top)/b.height)
  },{passive:false})
  canvas.ondblclick=()=>control('fit')
  $('front').onclick=()=>control('front')
  $('rough').oninput=$('light').oninput=request
  $('rough').onchange=()=>{remember(structuredClone(s),key);s.material={...materials.current(),rough:+$('rough').value};syncControls();request()}
  $('photo').onclick=()=>{render();canvas.toBlob(b=>{if(b)download(filename()+'-room.png',b)})}
  new ResizeObserver(request).observe(canvas)
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();ready=false;dirty=true;$('loading').hidden=false})
  canvas.addEventListener('webglcontextrestored',()=>{setup();update()})
  show(true)
 }
 return {init,show,update,control,get active(){return enabled}}
})()
