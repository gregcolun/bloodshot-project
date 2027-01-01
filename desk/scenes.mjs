export const shots = [
  {
    id:'strike', label:'Breakaway', title:'The cut inside', frames:270, key:29, source:'Breakaway-Sound.mp4',
    tag:'Football', desc:'Number 10 beats the defender, looks up and drives the ball across the keeper.',
    option:'Turf spray', param:'turf', shutter:63, pic:'strike.png',
    beats:[[0,'Run'],[26,'Touch'],[54,'Cut'],[65,'Dodge'],[117,'Focus'],[142,'Plant'],[162,'Strike'],[246,'Dive'],[255,'Net']]
  },
  {
    id:'icebreak', label:'Passage', title:'Through the rings', frames:168, key:76, source:'Passage-Sound.mp4',
    tag:'Space', desc:'Twin nozzles open as a racer rolls through a narrow gap in Saturn’s rings.',
    option:'Engine glow', param:'thrusters', shutter:97, pic:'icebreak.png',
    beats:[[0,'Engines'],[28,'Rings'],[53,'Roll'],[84,'Gap'],[115,'Boost'],[152,'Climb']]
  },
  {
    id:'orrery', label:'Equinox', title:'A watch unfolds', frames:270, key:18, source:'Equinox-Sound.mp4',
    tag:'Watch', desc:'A mechanical watch opens and its eight jeweled bearings become planets.',
    option:'Red hand', param:'vermilion', shutter:94, pic:'orrery.png',
    beats:[[0,'Gears'],[34,'Dial'],[66,'Release'],[101,'Sun'],[128,'Orbits'],[170,'Jupiter'],[248,'Planets']]
  },
  {
    id:'freekick', label:'Bend', title:'Two tries at goal', frames:180, key:154, source:'Bend-Sound.mp4',
    tag:'Football', desc:'The first kick hits the training wall. The second curls past the keeper’s gloves.',
    option:'Ball trail', param:'trail', shutter:55, pic:'freekick.png',
    beats:[[0,'Setup'],[16,'Strike'],[48,'Block'],[75,'Reset'],[86,'Spin'],[121,'Bend'],[161,'Dive'],[164,'Net']]
  }
];
export const presets=[
  {id:'draft',label:'Draft',size:'960x540',spp:6},
  {id:'review',label:'Review',size:'1280x720',spp:12},
  {id:'final',label:'Final',size:'1920x1080',spp:24}
];

export function selection(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error('Invalid selection');
  const {scene,quality,mode,frame,mix,level} = body;
  const shot=shots.find(s=>s.id===scene);
  const preset=presets.find(p=>p.id===quality);
  if(!shot || !preset || !['frame','film'].includes(mode) ||
    !Number.isInteger(frame) || frame<0 || frame>=shot.frames ||
    !Number.isInteger(level) || level<0 || level>100 || typeof mix!=='boolean')
    throw Error('Choose a scene, a valid frame and a quality preset.');
  return {shot,preset,frame,level,film:mode==='film',sound:mode==='film'&&mix};
}

// Build argument lists only. This module never runs a command.
export function instructions(sel, paths) {
  const {shot:s,preset:p,frame,level,film,sound} = sel;
  const picture = ['--size',p.size,'--scale','1','--shutter-deg',String(s.shutter),'--set',s.param+'='+String(level/100)];
  const stages=[
    {phase:'Checking scene',bin:'./scripts/bloodshot',args:['verify',s.id]},
    {phase:film?'Rendering video':'Rendering still',bin:'./target/'+s.id,
      args:film ? [...picture,'--render',paths.silent,'--backend','ffmpeg','--crf','15','--no-audio'] :
                  [...picture,'--still',paths.out,'--at','f'+frame], spp:p.spp}
  ];
  if(sound) {
    const audioArgs = ['-map','0:v:0','-map','1:a:0','-c:a','copy'];
    stages.push({phase:'Adding effects',bin:'ffmpeg',args:['-nostdin','-v','error','-n','-i',paths.silent,'-i',paths.sound,...audioArgs,'-c:v','copy','-movflags','+faststart',paths.out]});
  }
  return stages;
}
