// Convert only head polygons and their fitted accessories from makehuman-data 0.0.2.
// No package scripts or external code execute. Source notices are in Face-assets.md.
const fs=require('node:fs'),cp=require('node:child_process')
const dir='package/public/data/',out=process.argv[2]||'../Films/strike/players.glb'
const data=n=>JSON.parse(fs.readFileSync(dir+n+'.json'))
const m=data('models/human_full_size'),order=Object.keys(require('./package/src/json/targets/target-list.json').targets).sort()
const bin=fs.readFileSync(dir+'targets/targets.bin'),diff=new Int16Array(bin.buffer,bin.byteOffset,bin.length/2)
const gl={asset:{version:'2.0',generator:'Strike / fitted head meshes',copyright:'Human base, eyes, brows and hair by MakeHuman.org. See Face-assets.md.'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[]}],materials:[],textures:[],images:[],buffers:[],bufferViews:[],accessors:[]}
let chunks=[],length=0
function bank(b) {
  let id=gl.bufferViews.length
  gl.bufferViews.push({buffer:0,byteOffset:length,byteLength:b.length})
  let f=(4-b.length%4)%4
  chunks.push(b,Buffer.alloc(f))
  length+=b.length+f
  return id
}
function accessor(array,n,isIndex=false){
 let idx=gl.accessors.length,a=isIndex?new Uint32Array(array):new Float32Array(array)
 let item={bufferView:bank(Buffer.from(a.buffer)),componentType:isIndex?5125:5126,count:array.length/n,type:['','SCALAR','VEC2','VEC3'][n]}
 if(n===3){let cols=[0,1,2].map(k=>array.filter((v,i)=>i%3===k));item.min=cols.map(c=>Math.min(...c));item.max=cols.map(c=>Math.max(...c))}
 gl.accessors.push(item)
 return idx
}
function crop(tex,uv,part,indices) {
 const dims=cp.execFileSync('ffprobe',['-v','error','-show_entries','stream=width,height','-of','csv=p=0',tex],{encoding:'utf8'}).trim().split(',').map(Number)
 const [w,h]=dims
 let u=uv.filter((_,i)=>i%2===0),v=uv.filter((_,i)=>i%2===1)
 let x=Math.max(0,Math.floor(w*Math.min(...u))-2),y=Math.max(0,Math.floor(h*Math.min(...v))-2)
 let width=Math.min(w,Math.ceil(w*Math.max(...u))+2)-x,height=Math.min(h,Math.ceil(h*Math.max(...v))+2)-y
 console.log(part,'crop',[x,y,width,height],w,h)
 uv.forEach((q,i)=>uv[i]=i%2?(h*q-y)/height:(w*q-x)/width)
 if(part.startsWith("face")){
   // Store just the head UV islands, with a small guard band for filtering.
   const raw=cp.execFileSync('ffmpeg',['-v','error','-i',tex,'-vf','format=rgba,crop='+[width,height,x,y].join(':'),'-frames:v','1','-f','rawvideo','-'],{maxBuffer:2e7})
   const masked=Buffer.alloc(raw.length)
   for(let j=0;j<indices.length;j+=3){
     const face=indices.slice(j,j+3),px=face.map(i=>uv[2*i]*width),py=face.map(i=>uv[2*i+1]*height)
     const x0=Math.max(0,Math.floor(Math.min(...px))-4),x1=Math.min(width,Math.ceil(Math.max(...px))+4)
     for(let row=Math.max(0,Math.floor(Math.min(...py))-4);row<Math.min(height,Math.ceil(Math.max(...py))+4);row++){
       raw.copy(masked,4*(row*width+x0),4*(row*width+x0),4*(row*width+x1))
     }
   }
   return cp.execFileSync('ffmpeg',['-v','error','-f','rawvideo','-s',width+'x'+height,'-pix_fmt','rgba','-i','-','-frames:v','1','-f','image2pipe','-vcodec','png','-'],{input:masked,maxBuffer:1e7})
 }
 return cp.execFileSync('ffmpeg',['-v','error','-i',tex,'-vf','format=rgba,crop='+[width,height,x,y].join(':')+',scale=w=min(768\\,iw):h=-1','-frames:v','1','-f','image2pipe','-vcodec','png','-'],{maxBuffer:1e7})
}
function geometry(model,xyz,tex,role,id,eye,zc){
 const pos=[],uv=[],index=[],vmap=new Map,split=[],norms=new Map
 const at=(i,k)=>xyz[i*3+k]
 let min=10,max=-10
 function vertex(i,t){
  const key=i+'/'+t
  if(vmap.has(key))return vmap.get(key)
  const k=pos.length/3
  let x=at(i,0),y=at(i,1)-eye,z=at(i,2)-zc
  min=Math.min(min,y);max=Math.max(max,y)
  const scale=Math.max(0,Math.min(1,(-y-1.01)/0.525))
  // Fit the real neck into the jersey collar.
  z-=scale*0.53
  if(['face','blink','focus'].includes(role)&&scale>0){ x*=1-0.232*scale; z*=1-0.265*scale }
  if(['face','blink','focus'].includes(role)&&y<0)x*=1+0.079*Math.exp(-((y+0.85)**2)/0.08)
  if(role==='brow'||role==='furrow'){y=0.12+(y-0.123)*0.867+0.025;z+=0.013}
  const tilt=(id===1?-0.029:0.012)*y
  pos.push(-x*0.102,(y-0.004)*0.104,(-z+tilt)*0.101)
  if(role==='eyes'){
    // Opaque rendering needs the iris at the very front, including the corneal cap.
    const center=[0.0311,0.0324,0.032][id]*Math.sign(-x)
    uv.push(0.292+16.9*(-x*0.102-center),0.71-16.9*((y-0.004)*0.104+0.00235))
  }else uv.push(model.uvs[0][t*2],1-model.uvs[0][t*2+1])
  vmap.set(key,k);split.push(i)
  if(!norms.has(i))norms.set(i,[0,0,0])
  return k
 }
 function triangle(a,b,c) {
  index.push(a,b,c)
  const ab=[0,1,2].map(i=>pos[b*3+i]-pos[a*3+i]),ac=[0,1,2].map(i=>pos[c*3+i]-pos[a*3+i])
  const t=[0,1,2].map(i=>ab[(i+1)%3]*ac[(i+2)%3]-ab[(i+2)%3]*ac[(i+1)%3])
  for(let k of [a,b,c])for(let j=0;j<3;j++)norms.get(split[k])[j]+=t[j]
 }
 const a=model.faces
 for(let p=0;p<a.length;){
  const type=a[p++],n=(type&1)?4:3
  if(type!==11&&type!==10) throw Error('Unexpected face code '+type)
  const ids=a.slice(p,p+n);p+=n
  const mat=a[p++],uvs=a.slice(p,p+n);p+=n
  if(['face','blink','focus'].includes(role)&&(mat!==0||ids.some(i=>at(i,1)<eye-1.8||Math.abs(at(i,0))>1.18)))continue
  const f=ids.map((j,i)=>vertex(j,uvs[i]))
  triangle(...f)
  if(n===4)triangle(f[0],f[2],f[3])
 }
 let normals=split.flatMap(i=>{let n=norms.get(i),l=Math.hypot(...n);return l>1e-10?n.map(x=>x/l):[0,0,-1]})
 const shape=role==='focus'||role==='blink'||role==='furrow'
 let texture=shape?null:crop(tex,uv,role+id,index),t=gl.textures.length
 if(!shape){
 gl.images.push({bufferView:bank(texture),mimeType:'image/png'});gl.textures.push({source:t})
 let tint=role==='face'?[1,1,1,1]:role==='eyes'?[0.719,0.751,0.802,1]:[0.56,0.52,0.46,1]
 gl.materials.push({name:role+id,pbrMetallicRoughness:{baseColorTexture:{index:t},metallicFactor:0,baseColorFactor:tint,roughnessFactor:role==='eyes'?0.318:role==='face'?0.637:0.886},...(['hair','brow'].includes(role)?{alphaMode:'MASK',alphaCutoff:0.145,doubleSided:true}:{})})
 }
 gl.meshes[0].primitives.push({attributes:{POSITION:accessor(pos,3),NORMAL:accessor(normals,3),TEXCOORD_0:accessor(uv,2)},indices:accessor(index,1,true),material:shape?id*4+(role==='furrow'?2:0):t})
 console.log('triangles',index.length/3,'vertical span',min.toFixed(2),max.toFixed(2))
}
for(let id=0;id<3;id++){
 const vertices=m.vertices.slice()
 function add(path,weight){
   const offset=order.indexOf('data/targets/'+path+'.target')*vertices.length
   if(offset<0) throw Error(path)
   for(let i=0;i<vertices.length;i++)vertices[i]+=diff[offset+i]*weight*0.001
 }
 const ethnic=['african','caucasian','asian'][id]
 const mix=[[0.88,0.12,0],[0,0.94,0.06],[0.05,0.23,0.72]][id]
 for(let j=0;j<3;j++)add('macrodetails/'+['african','caucasian','asian'][j]+'-male-young',mix[j])
 add('macrodetails/universal-male-young-maxmuscle-averageweight',0.55)
 for(let side of ['left','right']){
  add('expression/units/'+ethnic+'/eyebrows-'+side+'-down',id===1?0.517:0.15)
  add('expression/units/'+ethnic+'/eye-'+side+'-slit',-0.013)
  add('expression/units/'+ethnic+'/eye-'+side+'-opened-up',0.373)
 }
 add('expression/units/'+ethnic+'/mouth-open',id===0?0.187:0.047)
 add('expression/units/'+ethnic+'/mouth-compression',0.164)
 const eye=vertices.slice(14598*3,14662*3).filter((_,j)=>j%3===1).reduce((a,b)=>a+b)/64
 const zc=0.578
 const skin='skins/young_'+ethnic+'_male/young_'+ethnic+'_male'
 geometry(m,vertices,dir+skin.slice(0,skin.lastIndexOf('/')+1)+data(skin).mapDiffuse,'face',id,eye,zc)
 const rest=vertices.slice()
 const emotion=(code,amount)=>add('expression/units/'+ethnic+'/'+code,amount)
 for(const side of ['left','right']){
  emotion('eye-'+side+'-slit',id===0?0.054:-0.3)
  emotion('eyebrows-'+side+(id===0?'-down':'-up'),id===0?0.699:0.886)
  emotion('eyebrows-'+side+'-inner-up',id===0?-0.21:0.643)
  emotion('nose-'+side+'-dilatation',0.39)
 }
 emotion('mouth-open',id===0?-0.129:0.425)
 emotion('mouth-compression',id===0?0.247:-0.174)
 emotion('mouth-retraction',id===0?0.131:0.373)
 emotion('mouth-depression',id===0?0.101:0.18)
 emotion('neck-platysma',0.266)
 let action=vertices.slice()
 geometry(m,vertices,null,'focus',id,eye,zc)
 const brows=data('proxies/eyebrows/eyebrow006/eyebrow006')
 function fitted(model){return model.ref_vIdxs.flatMap((ids,k)=>[0,1,2].map(j=>model.offsets[k][j]+ids.reduce((s,q,h)=>s+vertices[q*3+j]*model.weights[k][h],0)))}
 geometry(brows,fitted(brows),null,'furrow',id,eye,zc)
 for(let j=0;j<vertices.length;j++)vertices[j]=rest[j]
 for(const side of ['left','right']){emotion('eye-'+side+'-opened-up',-0.373);emotion('eye-'+side+'-closure',1)}
 geometry(m,vertices,null,'blink',id,eye,zc)
 for(let j=0;j<vertices.length;j++)vertices[j]=rest[j]
 const proxies=[['eyes','eyes/HighPolyEyes',['brown','brownlight','brown'][id]+'_eye.png'],['brow','eyebrows/eyebrow006'],['hair','hair/'+['short01','short02','short04'][id]]]
 for(let [part,path,map] of proxies){
   let root='proxies/'+path+'/',model=data(root+path.split('/')[1])
   let xyz=model.ref_vIdxs.flatMap((ids,k)=>[0,1,2].map(j=>model.offsets[k][j]+ids.reduce((s,q,h)=>s+vertices[q*3+j]*model.weights[k][h],0)))
   geometry(model,xyz,dir+root+(map?'textures/'+map:model.materials[0].mapDiffuse),part,id,eye,zc)
 }
}
gl.buffers=[{byteLength:length}]
const content=Buffer.from(JSON.stringify(gl)),json=Buffer.concat([content,Buffer.alloc((4-content.length%4)%4,32)])
const ints=a=>Buffer.from(new Uint32Array(a).buffer)
let file=Buffer.concat([ints([0x46546c67,2,28+json.length+length,json.length,0x4e4f534a]),json,ints([length,0x004e4942]),...chunks])
fs.writeFileSync(out,file)
console.log(out,file.length)
