import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {shots,presets,selection,instructions} from './scenes.mjs';
const html=readFileSync(new URL('index.html',import.meta.url),'utf8');
const js=readFileSync(new URL('ui.mjs',import.meta.url),'utf8');
const ids=Array.from(html.matchAll(/\sid="([^"]+)"/g),m=>m[1]);
assert.equal(new Set(ids).size,ids.length);
for(const m of js.matchAll(/\$\('([a-zA-Z]+)'\)/g))assert.ok(ids.includes(m[1]),m[1]);
assert.equal((html.match(/<video|<audio|autoplay/gi)||[]).length,0);
assert.ok(js.includes('media.autoplay=false')&&js.includes('media.muted=true'));
assert.ok(js.includes('preview.autoplay=false')&&js.includes('preview.muted=true'));
assert.equal(new Set(shots.map(s=>s.source)).size,shots.length);
let count=0;
for(const scene of shots) for(const p of presets) for(const mode of ['film','frame']) for(const mix of [false,true]){
 const body={scene:scene.id,quality:p.id,frame:scene.key,level:100,mode,mix};
 const sel=selection(body);
 const plan=instructions(sel,{out:'out',silent:'picture',sound:'effects'});
 assert.deepEqual(plan[0].args,['verify',scene.id]);
 assert.equal(plan[1].bin,'./target/'+scene.id);
 assert.ok(plan[1].args.includes(mode==='frame'?'--still':'--render'));
 assert.equal(plan.length,mode==='film'&&mix?3:2);
 assert.ok(!plan[1].args.includes(undefined));
 if(mode==='film'&&mix){
   assert.ok(plan[2].args.includes('1:a:0')&&plan[2].args.includes('effects'));
   assert.equal(plan[2].args[plan[2].args.indexOf('-c:a')+1],'copy');
 }
 assert.throws(()=>selection({...body,scene:'../../outside'}));
 assert.throws(()=>selection({...body,frame:scene.frames}));
 assert.throws(()=>selection({...body,level:101}));
 assert.throws(()=>selection({...body,quality:'outside'}));
 for(const [f] of scene.beats)assert.ok(f>=0&&f<scene.frames);
 count++;
}
console.log(count,'combinations checked. No commands executed.');
if(process.argv.includes('--http')){
 const host='http://127.0.0.1:48731';
 for(const path of ['/','/desk.css','/ui.mjs','/scenes.mjs',...shots.map(s=>'/'+s.pic)]){
   const r=await fetch(host+path,{method:'HEAD'});assert.equal(r.status,200,path);assert.ok(Number(r.headers.get('Content-Length'))>0);
 }
 for(const path of ['/desk/server.mjs','/server.mjs','/work/','/../Sources/Prompts/strike.txt'])assert.equal((await fetch(host+path,{method:'HEAD'})).status,404);
 for(const scene of shots){
   const address=host+'/previous/'+scene.source;
   const chunk=await fetch(address,{headers:{Range:'bytes=0-63'}});
   assert.equal(chunk.status,206);assert.equal(chunk.headers.get('Content-Type'),'video/mp4');
   assert.ok(!chunk.headers.has('Content-Disposition'));
   const bytes=Buffer.from(await chunk.arrayBuffer());
   assert.equal(bytes.length,64);assert.equal(bytes.subarray(4,8).toString(),'ftyp');
   const save=await fetch(address+'?download',{method:'HEAD'});
   assert.equal(save.status,200);
   assert.match(save.headers.get('Content-Disposition'),/^attachment/);
 }
 console.log('All four video previews, byte ranges and downloads checked.');
 const r=await (await fetch(host+'/api/state')).json();
 assert.ok(r.ticket);
 console.log('Local files reachable. Active job:',r.job?.busy===true,'Exports:',r.files.length);
}
