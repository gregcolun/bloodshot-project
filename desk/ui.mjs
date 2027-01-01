import {shots,presets} from './scenes.mjs';
const $=id=>document.getElementById(id);
const el=(tag,content)=>{const n=document.createElement(tag);if(content!==undefined)n.textContent=content;return n};
const btn=(text,fn)=>{const n=el('button',text);n.type='button';n.addEventListener('click',fn);return n};
const format=f=>(f/30).toFixed(2)+' s';
let selected=shots[0],mode='frame',ticket='',running=false,active=null,timer=null,filesKey='',pending=false;
const scenes=shots.map(s=>{
  const b=btn('',()=>pick(s));
  const img=el('img');img.src=s.pic;img.alt='';img.decoding='async';
  const copy=el('span'),meta=el('span',(s.frames/30).toFixed(1)+'s  /  '+s.tag);
  meta.className='meta';copy.append(el('strong',s.label),meta);b.append(img,copy);$('picker').append(b);
  return b;
});
for(const p of presets){
  const opt=el('option',p.label+'   ·   '+p.size.replace('x',' × '));opt.value=p.id;$('quality').append(opt)
}
const modeButtons=[...document.querySelectorAll('[data-mode]')];
for(const b of modeButtons)b.onclick=()=>{mode=b.dataset.mode;update()};
const preview=el('video');
preview.controls=true;preview.defaultMuted=true;preview.muted=true;preview.autoplay=false;preview.playsInline=true;
preview.preload='auto';
$('hero').replaceWith(preview);
function selectFrame(value){
  const f=Math.max(0,Math.min(selected.frames-1,Math.round(Number(value)||0)));
  preview.pause();
  $('frame').value=f;
  if(preview.readyState>0)preview.currentTime=(f+0.1)/30;
  update();
}
function followVideo(){
  if(preview.readyState===0||preview.seeking||running||pending)return;
  const f=Math.max(0,Math.min(selected.frames-1,Math.floor(preview.currentTime*30+0.00001)));
  if(f!==Number($('frame').value)){$('frame').value=f;update()}
}
preview.onloadedmetadata=()=>{preview.currentTime=(Number($('frame').value)+0.1)/30};
preview.ontimeupdate=preview.onseeked=followVideo;
preview.onplay=()=>preview.parentElement.classList.add('playing');
preview.onpause=()=>{preview.parentElement.classList.remove('playing');followVideo()};
preview.onerror=()=>{$('caption').textContent='Preview unavailable'};
$('slow').onclick=()=>{preview.playbackRate=preview.playbackRate===0.5?1:0.5};
preview.onratechange=()=>$('slow').setAttribute('aria-pressed',String(preview.playbackRate===0.5));
$('repeat').onclick=()=>{preview.loop=!preview.loop;$('repeat').setAttribute('aria-pressed',String(preview.loop))};
function pick(s){
  selected=s;scenes.forEach((b,i)=>b.setAttribute('aria-pressed',String(s===shots[i])));
  preview.pause();preview.muted=true;preview.loop=false;preview.playbackRate=1;
  for(const id of ['slow','repeat'])$(id).setAttribute('aria-pressed','false');
  preview.setAttribute('aria-label',s.label+' finished video');
  preview.poster=s.pic;preview.src='/previous/'+s.source;preview.load();
  $('caption').textContent='PREVIEW  /  1080p';
  $('title').textContent=s.title;$('description').textContent=s.desc;
  $('duration').textContent=(s.frames/30).toFixed(1)+' s · '+s.frames+' frames';
  $('param').textContent=s.option;
  $('level').setAttribute('aria-label',s.option);
  $('frame').max=$('frameNumber').max=s.frames-1;
  $('frame').value=0;$('level').value=100;
  $('beats').replaceChildren(...s.beats.map(([f,text])=>{
    const b=btn(text,()=>selectFrame(f));b.title='Frame '+f;b.dataset.frame=f;return b
  }));
  $('previous').hidden=false;
  $('previous').download=s.source;
  $('previous').href='/previous/'+s.source+'?download';
  update();
}
function update(){
  const film=mode==='film',frame=Number($('frame').value);
  const preset=presets.find(p=>p.id===$('quality').value);
  for(const b of modeButtons)b.setAttribute('aria-pressed',String(mode===b.dataset.mode));
  $('scrub').hidden=false;
  $('frameNumber').value=frame;$('counter').textContent='F '+String(frame).padStart(3,'0')+'   /   '+format(frame);
  $('note').textContent=film?'Video renders always start at frame 0. Effect changes appear in your export.':'Drag to a frame or jump to a moment. Effect changes appear in your export.';
  for(const b of $('beats').children)b.setAttribute('aria-pressed',String(+b.dataset.frame===frame));
  $('amount').value=$('level').value+'%';
  $('sound').disabled=!film;
  $('spp').textContent=preset.spp+' samples / px';
  $('spec').textContent=film?selected.frames+' frames  ·  '+(selected.frames/30).toFixed(1)+' seconds  ·  '+($('sound').checked?'Stereo':'Silent'):'Frame '+frame+' of 0–'+(selected.frames-1)+'  ·  PNG still';
  $('cta').textContent=film?'Render video':'Render frame '+frame;
  $('render').disabled=!ticket||running||pending;
}
$('reset').onclick=()=>{mode='frame';$('quality').value='draft';$('sound').checked=true;pick(selected)};
$('frameNumber').onchange=()=>selectFrame($('frameNumber').value);
$('frame').oninput=()=>selectFrame($('frame').value);
$('frameNumber').onkeydown=e=>{if(e.key==='Enter')e.currentTarget.blur()};
for(const id of ['level','quality','sound'])$(id).oninput=update;
function showFile(f){
  preview.pause();
  const path='/exports/'+f.name;
  const vid=f.name.endsWith('.mp4');
  const media=el(vid?'video':'img');
  if(vid){media.controls=true;media.defaultMuted=true;media.muted=true;media.autoplay=false;media.playsInline=true;media.preload='none'}
  else media.alt='Rendered frame';
  media.src=path;$('name').textContent=f.name;
  $('media').replaceChildren(media);$('review').showModal();
}
$('close').onclick=()=>$('review').close();
$('review').onclose=()=>{const player=$('media').querySelector('video');if(player){player.pause();player.removeAttribute('src');player.load()}$('media').replaceChildren()};
function exportsList(list){
  const key=JSON.stringify(list);if(filesKey===key)return;filesKey=key;
  $('files').replaceChildren();
  if(!list.length){const n=el('div','No new exports. Your finished shots will appear here.');n.className='empty';$('files').append(n)}
  for(const f of list){
    const row=el('div');row.className='file';
    const [id,res,tag]=f.name.split('-');
    const title=shots.find(s=>s.id===id)?.label||id;
    const info=el('div');info.append(el('strong',title+' · '+(tag==='clip'?'Video':'Frame '+tag.slice(1))+'  '),
      document.createTextNode(' '+res+' · '+(f.size/1048576).toFixed(1)+' MB · '+new Date(f.time).toLocaleString()+(f.name.endsWith('-silent.mp4')?' · Silent':'')));
    const links=el('div');links.className='links';
    const save=el('a','Download ↓');save.href='/exports/'+f.name+'?download';save.download=f.name;
    links.append(btn('View',()=>showFile(f)),save);row.append(info,links);$('files').append(row);
  }
}
function status(job){
  active=job;running=!!job?.busy;
  $('state').dataset.state=running?'busy':job?.error?'error':'ready';$('state').textContent=running?'Working':job?.error?'Check job':'Idle';
  $('job').hidden=!job;$('render').hidden=running;$('stop').hidden=!running;
  $('stop').disabled=!!job?.cancel||pending;
  $('configuration').disabled=running;
  for(const b of [...scenes,$('reset'),$('frame'),$('frameNumber'),...$('beats').children])b.disabled=running;
  if(job){
    $('phase').textContent=job.label+' · '+job.phase;
    $('progressText').textContent=job.progress+' / '+job.total;
    if(!job.progress&&running)$('progress').removeAttribute('value');else $('progress').value=100*job.progress/job.total;
    $('problem').hidden=!job.error;$('problem').textContent=job.error||'';
  }
  update();
}
function error(message){
  $('state').dataset.state='error';$('state').textContent='Offline';
  $('job').hidden=false;$('problem').hidden=false;$('problem').textContent=message;
  $('phase').textContent='Desk unavailable';$('progressText').textContent='';$('progress').value=0;
}
async function refresh(){
  clearTimeout(timer);
  try{
    const r=await fetch('/api/state',{cache:'no-store'});if(!r.ok)throw Error();
    const data=await r.json();ticket=data.ticket;
    if(data.job?.busy&&data.job.scene!==selected.id)pick(shots.find(s=>s.id===data.job.scene));
    status(data.job);exportsList(data.files);
    if(running)timer=setTimeout(refresh,1400)
  }catch{
    ticket='';update();error('Double-click Render Desk.command in Director-Sources and refresh this page.');
  }
}
async function submit(route,data){
  if(!ticket||pending)return;
  pending=true;clearTimeout(timer);$('render').disabled=true;$('stop').disabled=true;
  let failure='';
  try{
    const r=await fetch('/api/'+route,{method:'POST',headers:{'Content-Type':'application/json','X-Render-Ticket':ticket},body:JSON.stringify(data)});
    const result=await r.json();if(!r.ok)failure=result.error||'Request failed.';
  }catch{failure='Lost the local connection. Refresh to check job status.'}
  finally{pending=false;await refresh()}
  if(failure&&ticket&&!running)status({label:selected.label,phase:'Check settings',progress:0,total:1,error:failure});
}
$('render').onclick=()=>{preview.pause();followVideo();if(!running)submit('render',{scene:selected.id,mode,quality:$('quality').value,frame:Number($('frame').value),level:Number($('level').value),mix:$('sound').checked})};
$('stop').onclick=()=>{if(active?.busy)submit('stop',{id:active.id})};
window.addEventListener('focus',()=>{if(!pending&&!running)refresh()});
pick(selected);refresh();
