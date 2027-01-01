// Carnegie Mellon Graphics Lab run, take 09_01. Read the original BVH in joint order.
const fs=require('node:fs')
const [header,data]=fs.readFileSync(__dirname+'/09_01.bvh','utf8').replace(/\r/g,'').split('MOTION')
const nodes=[],stack=[]
for (let line of header.trim().split('\n')){
 let [op,...a]=line.trim().split(/\s+/)
 if(['ROOT','JOINT','End'].includes(op)){
  const n={name:op==='End'?stack.at(-1).name+'End':a[0],parent:stack.at(-1),channels:[]}
  nodes.push(n);stack.push(n)
 }
 if(op==='OFFSET')stack.at(-1).offset=a.map(Number)
 if(op==='CHANNELS')stack.at(-1).channels=a.slice(1)
 if(op==='}')stack.pop()
}
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,f)=>a.map(x=>x*f),norm=a=>Math.hypot(...a),unit=a=>mul(a,1/norm(a)),mix=(a,b,t)=>add(mul(a,1-t),mul(b,t)),mid=(a,b)=>mix(a,b,.5)
const mat=(m,v)=>m.map(r=>r.reduce((x,y,i)=>x+y*v[i],0))
const mm=(m,n)=>m.map(row=>row.map((_,i)=>row.reduce((s,v,j)=>s+v*n[j][i],0)))
const basis=[[1,0,0],[0,1,0],[0,0,1]]
function rotate(j,ang){
 let c=Math.cos(ang),s=Math.sin(ang)
 if(j==='X')return [[1,0,0],[0,c,-s],[0,s,c]]
 if(j==='Y')return [[c,0,s],[0,1,0],[-s,0,c]]
 return [[c,-s,0],[s,c,0],[0,0,1]]
}
const raw=data.trim().split('\n').slice(2).map(line=>{
 const f=line.trim().split(/\s+/).map(Number),p={}
 let i=0
 for (const n of nodes){
   const parent=n.parent?.rot||basis
   n.pos=add(n.parent?.pos||[0,0,0],mat(parent,n.offset))
   n.rot=parent
   for (const c of n.channels){
     const x=f[i++]
     if(c.endsWith('position'))n.pos['XYZ'.indexOf(c[0])]+=x
     else n.rot=mm(n.rot,rotate(c[0],x*Math.PI/180))
   }
   p[n.name]=mul([-n.pos[0],n.pos[1],-n.pos[2]],.060)
 }
 if(f.length!==i)throw Error('BVH channel count')
 p.center=mid(p.LeftUpLeg,p.RightUpLeg)
 return p
})
const round=a=>a.map(v=>Math.round(v*100)/100).join(' ')
module.exports={raw,add,sub,mul,mix,mid,norm,unit,mat,mm,rotate}
if(require.main===module){
 let first=raw[12],p=first.center
 console.log(nodes.slice(0,23).map(n=>[n.name,round(sub(first[n.name],p))].join(' ')).join('\n'))
 for(let i=1;i<149;i+=3){
  let r=raw[i];let foot=s=>round([r[s+'Foot'][1],r[s+'Foot'][2]-r.center[2],r[s+'ToeBaseEnd'][1]])
  console.log(i, round([r.center[1],r.center[2]]),'L',foot('Left'),'R',foot('Right'))
 }
}
