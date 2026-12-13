import {artSource} from './story-media.js?v=20261213';
import {sceneAudio,soundControl} from './scene-audio.js';
import {stories,firstCaseBeats,sirenComparison} from './story-beats.js';

export const notePrefix='Осмотр · ';
export function storyCue(state,frame){
  if(state.activeCase==='001')return firstCaseBeats[frame];
  if(state.activeCase==='002'){
    if(state.case2Stage===2)return sirenComparison;
    return stories['002'][({0:0,1:1,4:2})[state.case2Stage]];
  }
  return stories[state.activeCase]?.[({0:0,1:1,3:2})[state.caseStage]];
}

export function shotImage(cue){
  const [name,panel]=Array.isArray(cue.art)?cue.art:[cue.art];
  return {src:artSource(name),panel};
}

// A single, opt-in audio control follows the active illustration. No effects
// play automatically when changing scenes or restoring a save.
let audioButton,tone;
function attachSound(host){
  if(!audioButton){
    const wrapper=document.createElement('div');
    wrapper.innerHTML=soundControl;
    audioButton=wrapper.firstElementChild;
    tone=sceneAudio(audioButton,new AbortController().signal);
  }
  host.append(audioButton);
}

const scopes={
  'story-mentor-call':[84.7,46.6,7.8,10.5],
  'c2-dispatch-call':[84.7,46.6,7.8,10.5],
  'scene-briefing':[79,40.5,8,12],
  'story-panel-inspected':[80.8,32,12.1,18],
  'c1-broken-board':[80.8,32,12.1,18],
  'c2-signal-evidence':[80.8,32,12.1,18],
  'scene-workshop':[76,42.4,11,14.4],
  'c2-loop-explained':[76,42.4,11,14.4],
  'c2-program-repair':[76,42.4,11,14.4],
  'c1-reaching':[76,42.4,11,14.4],
  'c1-first-light':[76,42.4,11,14.4],
  'c1-resistor-found':[76,42.4,11,14.4],
  'c1-resistor-taken':[76,42.4,11,14.4],
  'c9-power-1':[78,41,14.5,22]
};
const server=new Set(['scene-server','c1-signal-inspect','c1-signal-restored','c2-siren-observe']);
const positions=(x,y,w,h)=>`left:${x}%;top:${y}%;width:${w}%;height:${h}%`;
const glow=(x,y,color='green')=>`<i class="nv-glow nv-${color}" style="left:${x}%;top:${y}%"></i>`;
const screen=rect=>`<i class="nv-scan" style="${positions(...rect)}"></i>`;
const wave=(x,y)=>`<i class="nv-waves" style="left:${x}%;top:${y}%"></i>`;
const svg=contents=>`<svg class="nv-ink" viewBox="0 0 640 360" aria-hidden="true">${contents}</svg>`;
const path=d=>svg(`<path class="nv-trail" d="${d}"/><path class="nv-current" d="${d}"/>`);
const resistance=svg(`<g transform="translate(143 282) rotate(-8)">
  <path d="M-65 0H65" stroke="#adbbc4" stroke-width="2"/>
  <rect x="-32" y="-8" width="64" height="16" rx="7" fill="#e7c892" stroke="#55381c"/>
  <path d="M-19 -8V8M-9 -8V8" stroke="#cc3427" stroke-width="6"/><path d="M2 -8V8" stroke="#784323" stroke-width="6"/>
  <path d="M21 -8V8" stroke="#b8994c" stroke-width="5"/><path d="M-29 -4H29" stroke="#ffffff70" stroke-width="2"/>
</g>`);

function ambience(name,loosePart){
  const scope=scopes[name]?screen(scopes[name]):'';
  if(server.has(name))return '<i class="nv-server"></i>'+glow(12.4,19)+glow(6,59,'blue')+glow(95,25,'blue');
  if(name==='story-mentor-call'||name==='c2-dispatch-call')return scope+'<i class="nv-call"></i>'+glow(85.7,68)+glow(28.7,16,'red');
  if(name==='scene-briefing')return scope+glow(10.3,18,'red')+glow(83.5,66);
  if(name==='story-panel-inspected'||name==='c1-broken-board'||name==='c2-signal-evidence')return scope+glow(87.8,16,'red');
  if(name==='c1-beacon-restored')return glow(16.7,19,'blue')+glow(67,66);
  if(name==='camera-stills-0')return glow(59.4,47,'red')+'<i class="nv-rain"></i>';
  if(name==='c7-attestation-0')return '<i class="nv-envelope"></i>';
  if(name==='c7-attestation-1')return svg('<path d="M296 270L357 291M467 270L408 293" stroke="#dcffa3" stroke-width="2.5"/><circle cx="357" cy="291" r="4" fill="white"/><circle cx="408" cy="293" r="4" fill="white"/>');
  if(name==='c7-attestation-2')return glow(57.8,70)+screen([2,39,16,24]);
  if(name==='c8-esp32-0')return glow(67,16,'red')+glow(79,35,'blue');
  if(name==='c8-esp32-1')return screen([73,44,13,18]);
  if(name==='c8-esp32-2')return glow(58.5,67);
  if(name==='c9-power-0')return glow(36,58,'red');
  if(name==='c9-power-1')return scope+glow(42.4,84,'blue');
  if(name==='c9-power-2')return screen([1,35,16,22]);
  if(name==='c10-sensors-0')return glow(25.6,69,'red')+glow(57.6,75,'red');
  if(name==='c10-sensors-1')return glow(54,85,'blue');
  if(name==='c10-sensors-2')return wave(54,61)+glow(35.6,56,'red');
  if(name==='c11-camera-0')return glow(77,73,'blue')+glow(8,21,'amber');
  if(name==='c11-camera-1')return '<i class="nv-focus"></i>';
  if(name==='c11-camera-2')return glow(23,44)+glow(46,78,'red');
  if(name==='c12-survey-0')return '<i class="nv-rain"></i>'+screen([34,70,21,6]);
  if(name==='c12-survey-1')return wave(49,73);
  if(name==='c12-survey-2')return glow(25,36)+glow(57,47);
  return scope+(loosePart?resistance:'')+(name==='c1-first-light'?glow(53.8,64):'');
}

const traces={
  pair:[200,200,200],three:[200,200,200,200,200],shortEnd:[100,150,250,150,250],
  longEnd:[100,150,250,150,500],short:[200],long:[600],slow:[500,500],fast:[250,250,250,250]
};
function waveform(durations){
  // The trace is drawn once with the proportions of the recorded intervals.
  const length=Math.max(1000,durations.reduce((a,b)=>a+b,0));
  let d='M1 22h3';
  for(const [i,t] of durations.entries())d+=(i%2?'V22':'V4')+'h'+(108*t/length);
  return `<svg viewBox="0 0 120 26" class="nv-trace"><path pathLength="1" d="${d}V22H119"/></svg>`;
}
const pictures={
  'alarm':'!',lock:'×',press:'↓',release:'↑',logic:'&&',cells:'[ ]',counter:'i++',letter:'✓',badge:'✓',
  pin:'●',pins:'IN',cool:'↓',heat:'↑',rotor:'✣',meter:'V',half:'÷2',range:'↔',tilt:'∠',busLeft:'←',busRight:'→',
  reel:'×3',ready:'✓',blocked:'×',idle:'Ⅱ',resistor:'Ω'
};
function inFrame(effect){
  if(effect==='busLeft')return path('M347 298Q313 145 242 292');
  if(effect==='busRight')return path('M366 292Q420 134 468 288');
  if(effect==='press')return '<i class="nv-press"></i>';
  if(effect==='lock')return '<i class="nv-denied"></i>';
  if(effect==='letter')return '<i class="nv-page"><b>150　300　600</b><span>мс</span></i>';
  if(effect==='map')return path('M230 262L266 255L310 263L338 253');
  if(effect==='tilt')return path('M89 276H339M89 276L333 329');
  if(effect==='rotor')return '<i class="nv-motor"></i>';
  if(effect==='range')return wave(58,46);
  if(effect==='meter')return '<b class="nv-meter">3.40</b>';
  if(effect==='blocked')return '<i class="nv-stop"></i>';
  if(effect==='pins')return '<i class="nv-pins"></i>';
  if(effect==='heat')return '<i class="nv-heat"></i>';
  return '';
}
function detail(effect){
  if(traces[effect])return '<i class="nv-dot"></i>'+waveform(traces[effect]);
  if(['battery','drain','cool','heat'].includes(effect))return '<i class="nv-level"></i>';
  if(effect==='radio')return '<i class="nv-speaking"><i></i><i></i><i></i><i></i><i></i></i>';
  if(effect.startsWith('photo')||effect==='blur'||effect==='sharp'){
    const i=Number(effect.at(-1))||0;
    return `<i class="nv-print" style="background-image:url('${artSource('camera-stills')}');background-position:${i===1?'right':'left'} ${i===2?'bottom':'top'}"></i>`;
  }
  return '<b>'+(pictures[effect]||'✓')+'</b>';
}
function readout(image,value,effect,audible=false){
  image.dataset.effect=effect;
  const shot=image.querySelector('.nv-result');
  shot.classList.remove('nv-lit');
  shot.innerHTML=inFrame(effect)+'<div class="nv-reading">'+detail(effect)+'<strong></strong></div>';
  shot.querySelector('strong').textContent=value;
  const timing=traces[effect];
  if(!timing){
    if(audible)tone(['lock','blocked','heat','alarm'].includes(effect)?185:660,.18);
    return;
  }
  const dot=shot.querySelector('.nv-dot');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function tick(i){
    // Replacing a reading or leaving the panel invalidates its next pulse.
    if(!dot.isConnected||document.hidden||document.body.classList.contains('workbench-open'))return;
    const high=i%2===0&&i<timing.length;
    if(!reduced)shot.classList.toggle('nv-lit',high);
    if(high&&audible)tone(650,timing[i]/1000);
    if(i<timing.length)setTimeout(()=>tick(i+1),timing[i]);
  }
  tick(0);
}

// Keep the original illustration intact. All coordinates, lights, controls and
// traces belong to this panel and disappear with it, including on fast skips.
export function mountPicture(image,{cue,notes=[],record,repair=false,loosePart=false}={}){
  const img=image.querySelector('img');
  const panel=image.className.match(/panel-(\d)/)?.[1];
  const art=img.getAttribute('src').split('/').pop().split(/-(?:1280|640)\.webp/)[0];
  const name=art+(panel===undefined?'':'-'+panel);
  image.classList.add('nv-image');
  image.dataset.art=name;
  if(art==='c1-beacon-restored')image.classList.add('beacon-off');
  image.insertAdjacentHTML('beforeend','<div class="nv-weather" aria-hidden="true">'+ambience(name,loosePart)+'</div><div class="nv-result" aria-hidden="true"></div>');
  if(!cue)return;
  const frame=document.createElement('section');
  frame.className='nv-stage';
  frame.setAttribute('aria-label','Осмотр сцены');
  image.replaceWith(frame);
  frame.append(image);
  frame.insertAdjacentHTML('beforeend',`<div class="nv-comms">
    <i class="nv-portrait" aria-hidden="true"></i>
    <div role="status" aria-atomic="true"><div class="nv-name"><b></b><small></small></div><p></p></div>
  </div>`);
  const comms=frame.querySelector('.nv-comms');
  const portrait=comms.querySelector('.nv-portrait');
  portrait.style.backgroundImage='url("'+artSource('story-mentor-call','thumb')+'")';
  attachSound(comms);
  function say(name,words,saved=false){
    portrait.classList.toggle('nv-other',name!=='Мая');
    comms.querySelector('b').textContent=name;
    comms.querySelector('small').textContent=saved?'✓ В журнале':'';
    comms.querySelector('p').textContent=words;
  }
  const previous=notes.filter(n=>n.title.startsWith(notePrefix)).at(-1);
  say('Мая',repair&&previous?'У тебя в журнале «'+previous.title.slice(notePrefix.length)+'». '+cue.prompt:cue.prompt);
  const multi=cue.spots.length>1;
  if(cue.spots.every(p=>p.y<65))image.classList.add('nv-read-low');
  for(const spot of cue.spots){
    const button=document.createElement('button');
    button.type='button';
    button.className='nv-spot';
    button.style.left=spot.x+'%';
    button.style.top=spot.y+'%';
    button.dataset.side=spot.x>65?'left':spot.x<35?'right':(multi?'above':'right');
    if(multi&&Math.abs(cue.spots[0].x-cue.spots[1].x)<30){
      button.dataset.side=spot===cue.spots[0]&&spot.x>=35?'left':'right';
    }
    if(spot.label==='Ответить'||spot.label==='Вызвать'||spot.label==='В эфир')button.dataset.side='below';
    button.innerHTML='<i aria-hidden="true"></i><span></span>';
    button.querySelector('span').textContent=spot.label;
    image.append(button);
    let next=0;
    const visited=reading=>notes.some(n=>n.title===notePrefix+reading[0]);
    const mark=()=>button.classList.toggle('nv-seen',spot.readings.every(visited));
    mark();
    const unfinished=spot.readings.findIndex(reading=>!visited(reading));
    if(unfinished>0)next=unfinished;
    button.onclick=()=>{
      const [value,line,effect,who='Мая']=spot.readings[next];
      next=(next+1)%spot.readings.length;
      for(const b of image.querySelectorAll('.nv-spot'))b.classList.toggle('nv-selected',button===b);
      const note=notePrefix+value;
      if(record&&!visited([value]))record(note,line);
      say(who,line,Boolean(record));
      readout(image,value,effect,true);
      if(spot.label==='Ответить')button.querySelector('span').textContent=next?'Запись':'Повторить';
      mark();
    };
  }
}

// Link the illustration to the existing step-through exercises, without
// changing their completion rules or duplicating the checker.
export function modelReading(image,id,state){
  if(!image)return;
  if(id==='002'){
    readout(image,'i = '+state.i+' · '+state.pulses+' всп.','counter');
    return;
  }
  if(!state.modelSeen.includes(state.modelValue)){image.querySelector('.nv-result').replaceChildren();return;}
  const v=state.modelValue;
  if(id==='003')readout(image,'['+v+'] = '+[100,250,250][v]+' мс','cells');
  if(id==='004')readout(image,v+' мс',v===200?'short':'long');
  if(id==='005')readout(image,v+' °C · '+(v>=(state.modelSetting==='35'?35:45)?'HIGH':'LOW'),v<35?'cool':'heat');
  if(id==='006'){
    const active=state.modelSetting==='or'?v!==0:v===3;
    readout(image,active?'Тревога':'Тишина',active?'alarm':'idle');
  }
}
