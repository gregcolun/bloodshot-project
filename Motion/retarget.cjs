// Fit CMU 09_01 to the virtual pitch. One natural right-to-right interval.
// Source data courtesy of the Carnegie Mellon Graphics Lab, NSF EIA-0196217.
// Author-time extraction only. Sampled at 20 points per step with a matched loop seam.
const {raw,sub,mix,mid,unit,mat,rotate}=require('./pose.cjs')
const fs=require('node:fs')
function measure(f){
 const pose=raw[f]
 const hip=pose.center
 const shoulder=mid(pose.LeftArm,pose.RightArm)
 const roll=(pose.RightArm[1]-pose.LeftArm[1])/.373
 const y=Math.atan2(pose.LeftArm[2]-pose.RightArm[2],.372)
 const h=Math.atan2(pose.LeftUpLeg[2]-pose.RightUpLeg[2],.189)
 const ax=Math.atan2(shoulder[2]-hip[2],shoulder[1]-hip[1])
 const u=[]
 for(const s of ['Right','Left']){
   const a=pose[s+'Arm'],e=pose[s+'ForeArm'],w=pose[s+'Hand'],toe=pose[s+'ToeBaseEnd'],ankle=pose[s+'Foot']
   const tilt=Math.atan2(toe[1]-ankle[1],ankle[2]-toe[2])+.34
   const local=v=>mat(rotate('X',.185),mat(rotate('Y',-y*.9),unit(v)))
   u.push({foot:[ankle[0]-hip[0],ankle[1],ankle[2]-hip[2]],angle:tilt,arm:local(sub(e,a)),wrist:local(sub(w,e))})
 }
 return [[hip[0]-.023,hip[1],h],[ax,y,roll],u[0].foot,u[1].foot,[u[0].angle,u[1].angle,0],u[0].arm,u[1].arm,u[0].wrist,u[1].wrist]
}
const lerp=(x,y,t)=>x.map((p,i)=>mix(p,y[i],t))
const sample=f=>lerp(measure(Math.floor(f)),measure(Math.floor(f)+1),f%1)
const cycle=Array.from({length:40},(_,i)=>{
 const f=36+88*i/40
 let t=Math.max(0,Math.min(1,(f-92)/24))
 return f<92?sample(f):lerp(sample(f),sample(f-88),t*t*(3-2*t))
})
const fmt=point=>'v('+point.map(x=>x.toFixed(5)).join(',')+')'
let output='namespace bloodshot.strike\n\n/// Runner from CMU Graphics Lab 09_01. See Motion.md for retargeting and sources.\n'
for(let i=0;i<9;i++){
 output+='priv fn channel'+i+'(a:u64,b:u64,u:f32) -> bloodshot.V3 {\n    let lut=[\n'
 output+=cycle.map(p=>'        '+fmt(p[i])).join(',\n')
 output+='\n    ]\n    lut[a].lerp(lut[b],u)\n}\n'
}
output+='priv fn gait(k:f32,slot:u64) -> bloodshot.V3 {\n    let phase=(k-2.0*std.f32.floor(k*0.5))*20.0\n    let a=std.f32.floor(phase).to_u64()%40\n    let b=(a+1)%40\n    let u=phase-std.f32.floor(phase)\n'
for(let i=0;i<8;i++)output+='    if slot=='+i+' {return channel'+i+'(a,b,u)}\n'
output+='    channel8(a,b,u)\n}\n'
fs.writeFileSync(process.argv[2]||'capture.blood',output)
console.log('ranges',cycle[0].map((_,i)=>[0,1,2].map(j=>{let x=cycle.map(p=>p[i][j]);return [Math.min(...x),Math.max(...x)].map(k=>k.toFixed(2)).join('..')})))
console.log('right',cycle.filter((p,i)=>i%4===0).map(p=>fmt(p[2])+' '+p[4][0].toFixed(2)))
