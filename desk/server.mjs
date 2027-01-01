import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {resolve,dirname,join,extname} from 'node:path';
import {createReadStream,existsSync,mkdirSync,renameSync,statSync,lstatSync,readdirSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {shots,selection,instructions} from './scenes.mjs';

const desk=dirname(fileURLToPath(import.meta.url)), lab=resolve(desk,'..');
const root=join(lab,'bloodshot'), out=join(lab,'Exports'), work=join(lab,'work');
const host='127.0.0.1',port=48731, authority=host+':'+port, url='http://'+authority;
const ticket=randomUUID();
const env={...process.env,PATH:'/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin',BLOOD_CACHE_DIR:join(work,'compiler-cache'),CLANG_MODULE_CACHE_PATH:join(work,'clang-cache')};
const pages=new Set(['index.html','ui.mjs','desk.css','scenes.mjs',...shots.map(s=>s.pic)]);
const mime={'.svg':'image/svg+xml','.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.mp4':'video/mp4'};
const busy=()=>Boolean(current && current.busy);
let current=null, child=null;
mkdirSync(out,{recursive:true});

function json(res,n,x){
  res.writeHead(n,{'Content-Type':'application/json; charset=utf-8'});
  res.end(JSON.stringify(x));
}
function outputs(){
  return readdirSync(out,{withFileTypes:true}).filter(d=>d.isFile() && /^[\w-]+\.(png|mp4)$/.test(d.name))
    .map(d=>{const f=statSync(join(out,d.name));return {name:d.name,size:f.size,time:f.mtimeMs}}).sort((a,b)=>b.time-a.time);
}
function file(req,res,path,download=false) {
  if(!existsSync(path)||!lstatSync(path).isFile()) return json(res,404,{error:'File unavailable.'});
  const n=statSync(path).size;
  const head={'Content-Type':mime[extname(path)]||'application/octet-stream','Accept-Ranges':'bytes'};
  if(download) head['Content-Disposition']='attachment; filename="'+path.split('/').at(-1)+'"';
  let start=0,end=n-1,code=200;
  if(req.headers.range) {
    const match=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
    if(!match || +match[1]>=n || (match[2] && +match[2]<+match[1])){
      res.writeHead(416,{'Content-Range':'bytes */'+n});return res.end();
    }
    start=+match[1]; end=match[2] ? Math.min(+match[2],n-1) : n-1;
    head['Content-Range']='bytes '+start+'-'+end+'/'+n;code=206;
  }
  res.writeHead(code,{...head,'Content-Length':end-start+1});
  if(req.method==='HEAD') return res.end();
  const stream=createReadStream(path,{start,end});
  stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
}
function runStage(job,stage){
  return new Promise((done,fail)=>{
    if(job.cancel)return fail(Error('Stopped'));
    job.phase=stage.phase;
    const proc=spawn(stage.bin,stage.args,{
      cwd:root,env:stage.spp?{...env,BLOODSHOT_SPP:String(stage.spp)}:env,
      detached:true,stdio:['ignore','pipe','pipe'],shell:false
    });
    child=proc;
    let log='';
    function note(data){
      log=(log+data.toString('utf8')).slice(-6000);
      const parts=[...log.matchAll(/render: frame (\d+)\/(\d+)/g)].at(-1);
      if(parts)job.progress=Math.min(+parts[1],job.total);
    }
    proc.stdout.on('data',note);proc.stderr.on('data',note);
    proc.on('error',fail);
    proc.on('close',code=>{
      if(child===proc)child=null;
      if(job.cancel)fail(Error('Stopped'));
      else if(code!==0)fail(Error(log.trim().slice(-1600)||stage.phase+' failed ('+code+').'));
      else done();
    });
  });
}
function signal(proc,sig){
  if(!proc?.pid)return;
  try{process.kill(-proc.pid,sig)}catch{try{proc.kill(sig)}catch{}}
}
function stop(){
  if(!busy())return;
  current.cancel=true; current.phase='Stopping';
  const proc=child;
  signal(proc,'SIGTERM');
  setTimeout(()=>{if(child===proc)signal(proc,'SIGKILL')},2250).unref();
}
function setup(sel){
  const id=randomUUID().slice(0,8);
  const dir=join(work,'renders',id);
  const time=new Date().toISOString().slice(0,19).replace(/[-:]/g,'');
  const ext=sel.film?'.mp4':'.png';
  const dest=sel.shot.id+'-'+sel.preset.size+'-'+(sel.film?'clip':'f'+sel.frame)+'-'+time+'-'+id+ext;
  const paths={out:join(dir,'finished'+ext),sound:join(lab,sel.shot.source)};
  paths.silent=sel.sound?join(dir,'picture.mp4'):paths.out;
  if(sel.sound&&!existsSync(paths.sound))throw Error('Effects source missing. Turn off sound effects for a silent render.');
  mkdirSync(dir,{recursive:true});
  const job={id,scene:sel.shot.id,label:sel.shot.label,phase:'Preparing',busy:true,progress:0,total:sel.film?sel.shot.frames:1,started:Date.now()};
  current=job;
  void (async()=>{
    try {
      for (const stage of instructions(sel,paths)) await runStage(job,stage);
      if(job.cancel)throw Error('Stopped');
      if(!statSync(paths.out).size)throw Error('Output file is empty.');
      renameSync(paths.out,join(out,dest));
      job.file=dest;job.phase='Finished';job.progress=job.total;
    }catch(error){
      if(job.cancel)job.phase='Stopped';
      else {
        job.error=error.message;job.phase='Render failed';
        if(sel.sound&&existsSync(paths.silent)&&statSync(paths.silent).size>0){
          const fallback=dest.replace('.mp4','-silent.mp4');
          renameSync(paths.silent,join(out,fallback));job.file=fallback;
          job.phase='Saved without audio';
        }
      }
    }finally{job.busy=false;job.ended=Date.now()}
  })();
}
const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  try {
    if(req.headers.host!==authority)return json(res,403,{error:'Use the local address.'});
    const u=new URL(req.url,url),p=u.pathname;
    if(req.method==='GET' || req.method==='HEAD'){
      if(p==='/api/state')return json(res,200,{ticket,job:current,files:outputs()});
      const name=p==='/'?'index.html':p.slice(1);
      if(pages.has(name))return file(req,res,join(desk,name));
      if(p.startsWith('/exports/')&&outputs().some(a=>a.name===p.slice(9)))return file(req,res,join(out,p.slice(9)),u.searchParams.has('download'));
      if(p.startsWith('/previous/')&&shots.some(s=>s.source===p.slice(10)))return file(req,res,join(lab,p.slice(10)),u.searchParams.has('download'));
      return json(res,404,{error:'Unknown file.'});
    }
    if(req.method!=='POST'||req.headers.origin!==url||req.headers['x-render-ticket']!==ticket||req.headers['content-type']!=='application/json')return json(res,403,{error:'Reload this local tab and try again.'});
    let input='';
    for await(const chunk of req){input+=chunk;if(input.length>1200)return json(res,413,{error:'Request too large.'})}
    const data=JSON.parse(input);
    if(p==='/api/stop'&&data?.id===current?.id&&busy()){stop();return json(res,200,{job:current})}
    if(p==='/api/render'){
      if(busy())return json(res,409,{error:'Another shot is already running.'});
      setup(selection(data));return json(res,202,{job:current});
    }
    return json(res,404,{error:'No matching job.'});
  }catch(e){json(res,400,{error:e.message})}
});
const openBrowser=()=>spawn('/usr/bin/open',[url],{stdio:'ignore',detached:true}).unref();
server.on('error',err=>{
  if(err.code==='EADDRINUSE'&&process.argv.includes('--open')){
    fetch(url+'/api/state').then(r=>r.json()).then(r=>{
      if(typeof r.ticket!=='string'||!Array.isArray(r.files))throw Error();
      openBrowser(); console.log('Render desk is already open at '+url);
    }).catch(()=>console.error('The local port is in use. Close the conflicting app and reopen the desk.'));
  }else{console.error(err.message);process.exitCode=1}
});
server.listen(port,host,()=>{
  console.log('Bloodshot desk   '+url+'\nOnly the Render button starts a job. Keep this window open. Control-C stops the desk.');
  if(process.argv.includes('--open')) openBrowser();
});
function shutdown(){stop();server.close();server.closeIdleConnections()}
process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown);
