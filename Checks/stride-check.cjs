const fs=require('node:fs')
const {sin,cos,PI,min,max,abs,hypot}=Math
const smooth=(a,b,c)=>{let t=min(1,max(0,(a-b)/(c-b)));return t*t*(3-2*t)}
const x=k=>.42+.17*smooth(k,-.3,1.88)-.316*smooth(k,1.88,4.22)+.307*smooth(k,4.22,5.97)-1.247*smooth(k,5.97,8.98)+.567*smooth(k,8.98,12)
const z=k=>.91+1.137*(12-k)-.534*(1-smooth(k,4.6,8.4))-.386*(1-smooth(k,10.053,12))
const plant=(k,d)=>[x(k)+d*.066+(k===6?.166:k===7?-.114:0)+(k>=12?.03392:0),.094,z(k)-.261+(k>=12?.106:0)]
const angle=(k,d)=>.362*(smooth(k,5.44,6.056)-smooth(k,6.59,7.984))-.22*(smooth(k,8.74,9.036)-smooth(k,9.64,11.89))-.046*d
function touch(k){if(k===12)return [0,.11,.439];let d=k%2?-1:1,p=plant(k,d),a=angle(k,d);return[p[0]-.315*sin(a),.11,p[2]-.315*cos(a)]}
function ball(k){let j=3*Math.floor(k/3),u=(k-j)/3,f=u+.231*u*(1-u),a=touch(j),b=touch(j+3);return [a[0]+(b[0]-a[0])*f,.11+abs(sin(PI*u*2))*.044*(1-u),a[2]+(b[2]-a[2])*f]}
function cover(k,d,dx,dz,sweep){
const a=d===1?1.91:.63,b=d===1?4.12:3.13,c=d===1?sweep:5.21,e=d===1?9.36:8.06
const s=smooth(k,a,a+.839),u=smooth(k,b,b+.806),w=smooth(k,c,c+.982),r=smooth(k,e,e+.87)
let ax=.48-.324*d+.172*s-.145*u+(d===1?-.158:.51)*w-.342*r+dx
let ay=.094+.091*(sin(s*PI)+sin(u*PI))+.151*sin(w*PI)+.104*sin(r*PI)
let az=5.703+.094*d-.327*s-.342*u+(.331*d+.015)*w-.144*r+dz
let twist=.743*(smooth(k,6.497,7.5)-smooth(k,9.418,10.19))
let a1=3.18-.269*d-twist*d
return [ax,ay,az,a1,-1.91*(ay-.094)]
}
function boot([x,y,z,a,b]){
 return [[-.167,-.049,.052],[-.082,-.032,.055],[.007,-.028,.055],[.044,-.04,.031]].map(([u,v,r])=>{
 const f=u*cos(b)+v*sin(b)
 return [x+f*sin(a),y+v*cos(b)-u*sin(b),z+f*cos(a),r]
 })
}
const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
const assert=require('node:assert/strict')
const byChannel=fs.readFileSync(__dirname+'/../Films/strike/capture.blood','utf8').split('    let lut=[').slice(1).map(s=>Array.from(s.split('    ]')[0].matchAll(/v\(([-0-9.,]+)\)/g),g=>g[1].split(',').map(Number)))
function gait(k,n){
 const t=k%2*20,a=Math.floor(t),r=t-a,L=byChannel[n]
 return L[a].map((x,i)=>x+(L[(a+1)%40][i]-x)*r)
}
function root(k){
 const m=gait(k,0),hold=smooth(k,11,12),h=m[1]-.014-.068*(smooth(k,4.72,6.285)-smooth(k,6.285,8.324))-.039*(smooth(k,5.21,6.87)-smooth(k,6.87,8.25))
 return [x(k)+1.51*m[0]*(1-hold),h*(1-hold)+.88*hold,z(k)]
}
function attack(k,d){
 let p=(k+(d===1?0:1))%2,j=Math.round(k-p)
 let a=plant(j,d),b=plant(j+2,d),base=root(k),track=gait(k,d===1?2:3)
 const h=x(k+.31)-x(k-.31)
 let v=[base[0]+1.139*track[0]-.73*track[2]*h,track[1]+.009,base[2]+.93*track[2]]
 const q=smooth(p,.432,.874),e=smooth(p,1.455,1.987)
 a[2]-=.051*smooth(p,0,.133)
 const out=v.map((y,i)=>(1-e)*((1-q)*a[i]+q*y)+e*b[i])
 const bend=max(-1.765,gait(k,4)[d===1?0:1])*smooth(p,.389,.656)*(1-smooth(p,1.79,1.945))
 const rise=.028*smooth(p,1.747,1.985)+.028*(1-smooth(p,0,.152))
 const recover=smooth(p,.349,.635)*(1-smooth(p,1.79,2))
 out[1]=max(.094,.078*cos(bend)-.208*sin(bend),.094+(v[1]-.094)*recover+rise)
 out[2]+=1.126*(2-p)*smooth(p,1.373,1.886)
 return [...out,angle(k,d),bend]
}
// Project the actual boot upper and plate rings into the pitch. The sole decorations,
// laces and individual studs are separate meshes and do not enter this distance test.
const last=fs.readFileSync(__dirname+'/../Films/strike/boots.blood','utf8').split('let sections = [')[1].split(']')[0]
const samples=Array.from(last.matchAll(/v\(([-.\d,]+)\)/g),m=>m[1].split(',').map(Number))
assert.equal(samples.length,17)
const cloud=[]
for(const [z,r,y] of samples)for(let i=0;i<64;i++){
 const c=cos(i*2*PI/64),s=sin(i*2*PI/64),u=r*c*(1+.28*s*s)
 const floor=-.077+.008*Math.exp(-670*(z+.067)**2)+.021*smooth(-z,.165,.224)+.009*smooth(z,.038,.073)
 cloud.push([u*(1-.11*s),floor+(.5+.5*s*(1+.26*c*c))*(y-floor),z],[u*1.008,floor+.0044+.0067*s,z])
}
function toeDistance([x,y,z,a,b],ball){
 const xx=ball[0]-x,yy=ball[1]-y,zz=ball[2]-z,fa=zz*cos(a)+xx*sin(a)
 const u=xx*cos(a)-zz*sin(a),v=yy*cos(b)+fa*sin(b),w=fa*cos(b)-yy*sin(b)
 let best=Infinity
 for(const q of cloud)best=min(best,(q[0]-u)**2+(q[1]-v)**2+(q[2]-w)**2)
 return Math.sqrt(best)-.11
}
function run(){
 let near={clear:10},bad=0,peak=0,extreme=0
 let planted=0, closest=Infinity, when=0, coverGap=Infinity
 for(let k=0;k<11.34;k+=.005){
   const p=ball(k)
   const runner=[attack(k,1),attack(k,-1)]
   for(const [i,foot] of runner.entries()){
     const phase=(k+i)%2
     const start=attack(max(0,k-.005),i===0?1:-1)
     const distanceToBall=min(...boot(foot).map(v=>dist(v,p)-v[3]-.11))
     if(distanceToBall<.18){
       const gap=toeDistance(foot,p)
       if(gap<closest){closest=gap;when=k*9}
     }
     if(phase>=.16&&phase<=.348)planted=max(planted,dist(start,foot))
     const r=root(k)
     r[0]+=(i===0?.091:-.091)
     r[2]-=(i===0?.093:-.093)*gait(k,0)[2]
     let len=dist(foot,r)
     if(len>.92)bad++
     if(len>peak){peak=len;extreme=k*9}
   }
   for(const d of [1,-1]){
     const defender=cover(k,d,.40,-.35,6.75),shoes=boot(defender)
     const clear=min(...shoes.map(v=>dist(v,p)-v[3]-.11))
     if(clear<.3)coverGap=min(coverGap,toeDistance(defender,p))
     if(clear<near.clear)near={clear,frame:k*9}
   }
 }
 console.log('Defender clearance in four-sphere boot approximation (m)',near)
 console.log('Maximum drift during planted interval (m)',planted)
 console.log('Longest hip to ankle reach (m)',peak,'at frame',extreme,'samples >0.92',bad)
 console.log('Tightest runner / defender clearance at boot ring vertices, in mm',Math.round(closest*1000),Math.round(coverGap*1000),'runner frame',when.toFixed(2))
 for(const f of [0,27,54,81,90]){
   const k=f/9, dist=min(toeDistance(attack(k,1),ball(k)),toeDistance(attack(k,-1),ball(k)))
   assert(dist>=-.01 && dist<=.004, 'Expected contact near frame '+f)
   console.log('Touch candidate',f,'gap',Math.round(dist*1000),'mm')
 }
 assert(near.clear>.07 && coverGap>.07 && Number.isFinite(coverGap))
 assert(peak<=.92)
 assert(closest>=-.01)
 assert(planted<1e-6)
}
run()
