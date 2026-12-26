// All array geometry is in the selection frame. Legacy files use local axes.
const curved=o=>o.space==='curve'
const canvasGrid=o=>o.space==='canvas'&&o.nx*o.ny>1
const frame=o=>canvasGrid(o)?{...o,angle:0}:o
const deg=Math.PI/180
const shapes={
 right:[.552285,0,1,.447715,1,1],
 left:[.552285,0,1,-.447715,1,-1],
 arch:[0,-1.33333,2,-1.33333,2,0],
 wave:[1,-1.4,2,1.4,3,0],
 line:[1,0,2,0,3,0]
}
function presetCurve(o,name){
 const size=Math.max(1.15,o.nx/(name==='right'||name==='left'?1.57:3))
 o.curve=shapes[name].map(v=>v*size)
 o.offset=0
 pathSelection.delete(o)
}
// Each segment stores two controls and its end, relative to the first anchor.
function cubic(o,j,t){
 const p=o.curve,k=j*6,u=1-t
 const x=j?p[k-2]:0,y=j?p[k-1]:0
 const a=p[k],b=p[k+1],c=p[k+2],d=p[k+3],e=p[k+4],f=p[k+5]
 return {x:(u*u*u*x+3*u*u*t*a+3*u*t*t*c+t*t*t*e)*o.w,
  y:(u*u*u*y+3*u*u*t*b+3*u*t*t*d+t*t*t*f)*o.w,
  dx:3*(u*u*(a-x)+2*u*t*(c-a)+t*t*(e-c))*o.w,
  dy:3*(u*u*(b-y)+2*u*t*(d-b)+t*t*(f-d))*o.w}
}
// Reparameterize any interval exactly, including the endpoint tangents.
function portion(o,j,from,to,ox=0,oy=0){
 const a=cubic(o,j,from),b=cubic(o,j,to),k=(to-from)/3
 return [a.x+k*a.dx-ox,a.y+k*a.dy-oy,b.x-k*b.dx-ox,b.y-k*b.dy-oy,b.x-ox,b.y-oy].map(v=>v/o.w)
}
function curvePath(o){
 const count=o.curve.length/6
 function at(t){
  const j=Math.min(count-1,Math.floor(t))
  return cubic(o,j,t-j)
 }
 // Invert arc length so a short control arm doesn't bunch up the copies.
 const lengths=[0],n=256*count
 let prev=at(0)
 for(let i=1;i<=n;i++){
  const p=at(i/256)
  lengths.push(lengths[i-1]+Math.hypot(p.x-prev.x,p.y-prev.y))
  prev=p
 }
 const length=lengths[n]
 function sample(s){
  let lo=0,hi=n
  while(hi-lo>1){
   const mid=(lo+hi)>>1
   if(lengths[mid]<s)lo=mid
   else hi=mid
  }
  const t=Math.min(count,Math.max(0,(lo+(s-lengths[lo])/(lengths[hi]-lengths[lo]||1))/256))
  const p=at(t)
  let m=Math.hypot(p.dx,p.dy)
  if(m<1e-8){
   const l=at(Math.max(0,t-.001)),r=at(Math.min(count,t+.001))
   p.dx=r.x-l.x;p.dy=r.y-l.y;m=Math.hypot(p.dx,p.dy)||1
  }
  return {...p,t,cos:p.dx/m,sin:p.dy/m}
 }
 return {length,sample}
}
function layoutCells(o){
 const cells=[],path=curved(o)?curvePath(o):null
 const gap=path&&o.bend&&o.nx>1?Math.min(path.length*.98/(o.nx-1),Math.max(-path.length*.98,o.gx)):0
 const span=path?(path.length-gap*(o.nx-1))/o.nx:o.w
 for(let j=0;j<o.ny;j++)for(let i=0;i<o.nx;i++){
  const y=j*(o.h+o.gy)+(path?(o.offset||0)*o.h:0)
  const start=i*(span+gap)
  const mid=path?.sample(start+span/2)
  const angle=path?Math.atan2(mid.sin,mid.cos)/deg:canvasGrid(o)?o.angle:0
  const center={x:mid?mid.x-y*mid.sin:start,y:mid?mid.y+y*mid.cos:y,angle}
  const bent=path&&o.bend
  function map(u,v){
   if(!bent)return movePoint(center,(u-.5)*o.w,(v-.5)*o.h)
   const p=path.sample(start+span*u),off=y+(v-.5)*o.h
   return {x:p.x-off*p.sin,y:p.y+off*p.cos}
  }
  function outline(inset=0){
   const a=[],steps=bent?48:1
   for(let k=0;k<=steps;k++)a.push(map(inset+(1-2*inset)*k/steps,inset))
   for(let k=steps;k>=0;k--)a.push(map(inset+(1-2*inset)*k/steps,1-inset))
   return a
  }
  cells.push({center,map,outline,bent,start,span,path,y})
 }
 return cells
}
function bounds(o){
 let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity
 for(const cell of layoutCells(o))for(const {x,y} of cell.outline()){
  l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
 }
 return [l,t,Math.max(1,r-l),Math.max(1,b-t)]
}
function containsCopy(o,X,Y){
 const a=-frame(o).angle*deg,dx=X-o.x,dy=Y-o.y
 const x=dx*Math.cos(a)-dy*Math.sin(a),y=dx*Math.sin(a)+dy*Math.cos(a)
 return layoutCells(o).some(cell=>{
  const pts=cell.outline()
  let inside=false
  for(let i=0,j=pts.length-1;i<pts.length;j=i++){
   const p=pts[i],q=pts[j]
   if((p.y>y)!==(q.y>y)&&x<(q.x-p.x)*(y-p.y)/(q.y-p.y)+p.x)inside=!inside
  }
  return inside
 })
}
const ptString=p=>+p.x.toFixed(3)+' '+(+p.y.toFixed(3))
const poly=pts=>'M'+pts.map(ptString).join(' ')+'Z'
function separateCell(o,cell){
 const result={...structuredClone(o),nx:1,ny:1,gx:0,gy:0}
 if(!cell.bent){
  Object.assign(result,movePoint(frame(o),cell.center.x,cell.center.y))
  result.space='canvas'
  result.angle=(frame(o).angle+cell.center.angle)%360
  delete result.curve;delete result.offset;delete result.bend
 }else{
  const a=cell.path.sample(cell.start),b=cell.path.sample(cell.start+cell.span)
  Object.assign(result,movePoint(o,a.x,a.y))
  result.curve=[]
  for(let j=Math.floor(a.t);j<b.t;j++){
   result.curve.push(...portion(o,j,Math.max(0,a.t-j),Math.min(1,b.t-j),a.x,a.y))
  }
  if(!result.curve.length)result.curve=[0,0,0,0,0,0]
  result.offset=cell.y/o.h
 }
 return result
}

// The photo traces are closed M...Z polygons. Subdivide long segments before
// projecting them so straight traces follow the curve even between vertices.
const contours=new Map()
function traceContours(i){
 if(!contours.has(i))contours.set(i,dies[i].paths.map(d=>d.split('Z').filter(Boolean).map(p=>p.slice(1).trim().split(/\s+/).map(Number))))
 return contours.get(i)
}
function bentFace(o,cell,weight){
 const inset=o.back&&o.seam==='Original'
 const scale=inset?.97:1
 const repeat=repeatOf(o),odd=o.turn%180!==0
 const rx=repeat.includes(odd?'Y':'X'),ry=repeat.includes(odd?'X':'Y')
 const denom=x=>x&&o.seam!=='Original'?399:400
 const stroke=+(weight*Math.sqrt(cell.span*o.h)/400).toFixed(4)
 let svg=''
 const field=(d,color)=>`<path data-field="1" fill="${color}" d="${d}"/>`
 if(o.back){
  svg+=field(poly(cell.outline()),o.q[inset?0:1])
  if(inset)svg+=field(poly(cell.outline(.01)),o.q[1])
 }
 for(const sx of rx?[1,-1]:[1])for(const sy of ry?[1,-1]:[1]){
  function uv(a,b){
   let x=a/denom(rx),y=b/denom(ry)
   x=rx?sx*x/2:x-.5;y=ry?sy*y/2:y-.5
   if(o.turn===90)[x,y]=[-y,x]
   if(o.turn===180)[x,y]=[-x,-y]
   if(o.turn===270)[x,y]=[y,-x]
   return [.5+x*scale*(o.mx?-1:1),.5+y*scale*(o.my?-1:1)]
  }
  traceContours(o.i).forEach((paths,j)=>{
   let d=''
   for(const pts of paths){
    let [u,v]=uv(pts[pts.length-2],pts[pts.length-1])
    d+='M'+ptString(cell.map(u,v))
    for(let k=0;k<pts.length;k+=2){
     const [x,y]=uv(pts[k],pts[k+1])
     const n=Math.max(1,Math.ceil(Math.abs(x-u)*48))
     for(let m=1;m<=n;m++)d+=' '+ptString(cell.map(u+(x-u)*m/n,v+(y-v)*m/n))
     u=x;v=y
    }
    d+='Z'
   }
   if(d)svg+=`<path fill-rule="evenodd" fill="${o.q[j+2]}" stroke="${o.q[j+2]}" stroke-linejoin="round" stroke-width="${stroke}" d="${d}"/>`
  })
 }
 return svg
}
const pathSelection=new WeakMap()
function activeNode(o){
 const n=pathSelection.get(o)
 return n!==undefined&&n<=o.curve.length/6?n:o.curve.length/6
}
function nearestT(o,j,q){
 function distance(t){
  const p=cubic(o,j,t),world=movePoint(o,p.x,p.y)
  return (world.x-q.x)**2+(world.y-q.y)**2
 }
 let best=0,min=Infinity
 for(let i=0;i<=64;i++){
  const d=distance(i/64)
  if(d<min){best=i/64;min=d}
 }
 let l=Math.max(.001,best-1/64),r=Math.min(.999,best+1/64)
 for(let i=0;i<24;i++){
  const a=(2*l+r)/3,b=(l+2*r)/3
  if(distance(a)<distance(b))r=b
  else l=a
 }
 return (l+r)/2
}
function insertNode(o,j,t){
 const parts=[...portion(o,j,0,t),...portion(o,j,t,1)]
 o.curve.splice(j*6,6,...parts)
 pathSelection.set(o,j+1)
}
function rebase(o,x,y){
 Object.assign(o,movePoint(o,x*o.w,y*o.w))
 for(let i=0;i<o.curve.length;i+=2){o.curve[i]-=x;o.curve[i+1]-=y}
}
function extendNode(o,start){
 const c=o.curve,path=curvePath(o)
 const p=path.sample(start?0:path.length)
 const x=p.cos||(!p.sin?1:0),y=p.sin
 // Continue one path-scale unit along the outward tangent.
 if(start){
  c.unshift(-2*x/3,-2*y/3,-x/3,-y/3,0,0)
  rebase(o,-x,-y)
 }else{
  const a=c.at(-2),b=c.at(-1)
  for(const k of [1/3,2/3,1])c.push(a+k*x,b+k*y)
 }
 pathSelection.set(o,start?0:c.length/6)
}
function removeNode(o){
 const c=o.curve,j=activeNode(o),k=j*6
 if(c.length<=6)return
 if(!j){
  const [,,,,x,y]=c.splice(0,6)
  rebase(o,x,y)
 }else if(k===c.length)c.splice(k-6,6)
 else{
  // Undo an unmodified split using the adjacent tangent lengths.
  const a=Math.hypot(c[k-2]-c[k-4],c[k-1]-c[k-3])
  const b=Math.hypot(c[k]-c[k-2],c[k+1]-c[k-1])
  const t=a&&b?a/(a+b):.5
  const start=cubic(o,j-1,0),end=cubic(o,j,1)
  c.splice(k-6,12,(start.x+start.dx/(3*t))/o.w,(start.y+start.dy/(3*t))/o.w,
   (end.x-end.dx/(3*(1-t)))/o.w,(end.y-end.dy/(3*(1-t)))/o.w,end.x/o.w,end.y/o.w)
 }
 pathSelection.set(o,Math.min(j,c.length/6))
}
function moveNode(o,a,i,u,v,alt){
 const c=o.curve=a.curve.slice()
 if(i===-2){
  rebase(o,u,v)
  c[0]+=u;c[1]+=v
  return
 }
 c[i]+=u;c[i+1]+=v
 if(i%6===4){
  for(const k of [i-2,i+2])if(k<c.length){c[k]+=u;c[k+1]+=v}
 }else if(!alt){
  const anchor=i%6===0?i-2:i+2,other=2*anchor-i
  if(other<0||other>=c.length)return
  const x=c[anchor]-c[i],y=c[anchor+1]-c[i+1],len=Math.hypot(x,y)
  if(!len)return
  const ratio=Math.hypot(c[other]-c[anchor],c[other+1]-c[anchor+1])/len
  c[other]=c[anchor]+ratio*x;c[other+1]=c[anchor+1]+ratio*y
 }
}
function curveHandles(o,unit){
 const node=(id,x,y,anchor)=>{
  const selected=anchor&&(id+2)/6===activeNode(o)
  return `<g data-grip="path${id}" style="cursor:move" transform="translate(${x} ${y}) scale(${unit})"><circle r="11" fill="transparent"/><circle r="${anchor?6:5}" fill="${anchor?'#72f6e0':'#ffce80'}" stroke="${selected?'white':'#16181a'}" stroke-width="${selected?2.5:1.5}"/></g>`
 }
 let x=0,y=0,lines='',arcs='',controls='',anchors=node(-2,0,0,true)
 for(let i=0;i<o.curve.length;i+=6){
  const [a,b,c,d,e,f]=o.curve.slice(i,i+6).map(v=>v*o.w)
  lines+=`M${x} ${y}L${a} ${b}M${e} ${f}L${c} ${d}`
  const path=`M${x} ${y}C${a} ${b} ${c} ${d} ${e} ${f}`
  arcs+=`<path stroke="#72f6e0" stroke-width="${2*unit}" d="${path}"/><path data-segment="${i/6}" stroke="transparent" stroke-width="${16*unit}" pointer-events="stroke" style="cursor:copy" d="${path}"><title>Insert point</title></path>`
  controls+=node(i,a,b,false)+node(i+2,c,d,false)
  anchors+=node(i+4,e,f,true)
  x=e;y=f
 }
 return `<g fill="none" pointer-events="none"><path stroke="#ffce80" stroke-width="${1.5*unit}" stroke-dasharray="${4*unit} ${3*unit}" d="${lines}"/>${arcs}</g>`+controls+anchors
}
function validSpace(o){
 return (o.space===undefined||['canvas','local','curve'].includes(o.space))&&
  (o.bend===undefined||typeof o.bend==='boolean')&&
  (o.offset===undefined||Number.isFinite(o.offset)&&Math.abs(o.offset)<=1e6)&&
  ((!curved(o)&&o.curve===undefined)||(Array.isArray(o.curve)&&o.curve.length>=6&&o.curve.length%6===0&&o.curve.every(v=>Number.isFinite(v)&&Math.abs(v)<=10000)))
}
