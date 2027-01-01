// Kinematic check for closeups. Units in metres, before the rigid torso transform.
// Compare the two end rings of each jersey arm to conservative interior volumes.
// Bloodshot owns the final transforms and interpolation. Inspect the output video as well.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source = file => readFileSync(new URL('../Films/strike/'+file+'.blood',import.meta.url),'utf8');
const rig=source('athlete'),sleeve=source('save'),team=source('team');
for(const rule of ['at(0.0,0.261,0.0)','elbow.mul(0.303)','wrist.mul(0.268)','scaled(1.0,d,1.0)'])assert(rig.includes(rule),'Update the arm test for '+rule);
for(const rule of ['arm.hand.origin','0.104*side(right),0.433,0.0','(q-0.303)/0.261','(i.to_f32()/42.0)*0.688-0.108','h(0.034,-0.041)','across(0.0).scaled(1.0,1.0,0.889)','upper_body(t,2,5,right)'])assert(sleeve.includes(rule),'Update the sleeve test for '+rule);
assert(team.includes('dressed_arm(r,mut s,t,dt,z==1,jersey)')&&team.includes('s.moving_instance(r.glove,a,b,bloodshot.Material3D'));
const mix=(a,b,f)=>a.map((v,i)=>v*(1-f)+b[i]*f);
const plus=(a,b,f=1)=>a.map((v,i)=>v+b[i]*f);
const len=v=>Math.hypot(...v);
const norm=v=>v.map(x=>x/len(v));
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const smooth=(t,a,b)=>{let s=Math.max(0,Math.min(1,(t-a)/(b-a)));return s*s*(3-2*s)};
function check(frames,bend,shutter){
 let samples=0, flex=0, change=0, chest=0, maxDist=0;
 for(const d of [-1,1]){
  const right=d>0?1:0;
  let prev=null;
  for(let i=0;i<frames;i++)for(const close of [0,1]){
   const s=i/30, raw=s-3.6+close*(i<124?85:shutter)/10800, t=bend?((s>=2.48?1.736+(s-2.85)*1.17:2.7)+close*shutter/10800):raw-.777*(raw-1.8)*Math.exp(-45*(raw-1.8)**2);
   const r=smooth(t,3.45,4.433),apex=smooth(t,4.176,4.512),sw=Math.sin(r*Math.PI);
   const shoulder=[d*(.188-.029*r),.445+.028*r,-.011-.025*r];
   const upper=norm(plus(mix([d*.432,-.762,-.242],[.03+.016*right,.97,-.092-.344*right],r),[.82*d,0,-.24],sw));
   const fore=norm(plus(norm(plus(mix([d*.31,-.607,-.549],[.134-.293*right,.981,-.069-.164*right],r),[.16*d,0,-.36],sw)),[.059,-.013,0],apex));
   flex=Math.max(flex,Math.acos(Math.min(1,dot(upper,fore)))*180/Math.PI);
   if(prev)change=Math.max(change,Math.acos(Math.min(1,dot(prev,fore)))*180/Math.PI);
   prev=fore;
   const elbow=plus(shoulder,upper,.303), wrist=plus(elbow,fore,.261);
   const start=mix(shoulder,[d*.104,.433,0],.108/.11);
   // The torso has a minimum 0.201 x 0.119 half-section across this ring.
   const inset=Math.hypot((Math.abs(start[0])+.021)/.201,(Math.abs(start[2])+.021)/.119);
   assert(Math.abs(start[1]-.433)<.002 && inset<1,'Shoulder anchor outside shirt');
   chest=Math.max(chest,inset);
   const end=mix(elbow,wrist,(.580-.303)/.261);
   // The final, folded-in cloth ring has radius <= .0024 and is perpendicular to the forearm.
   // The last .016 m sit inside the wristband, whose minor radius exceeds .028 m.
   const limit=.028;
   const distance=Math.hypot(len(plus(end,wrist,-1)),.0024);
   assert(distance<limit,'End ring outside the cuff');
   maxDist=Math.max(maxDist,distance);
   samples++;
  }
 }
 console.log(bend?'Bend':'Breakaway',samples,'arm poses. Max elbow flexion',flex.toFixed(1),'degrees. Largest forearm step',change.toFixed(1),'degrees. Shoulder bound',chest.toFixed(3),'< 1. Cuff bound',(maxDist*1000).toFixed(2),'<',28,'mm.');
}
check(270,false,63);
check(180,true,55);
