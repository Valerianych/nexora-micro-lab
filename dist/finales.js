import {artSource} from './story-media.js?v=20261213';
import {sceneAudio,soundControl} from './scene-audio.js';
import {arduinoFinales} from './finale-arduino.js';
import {espFinales} from './finale-esp.js';

const episodes={...arduinoFinales,...espFinales};
export const finaleTitle=id=>episodes[id].title;
const finaleArt=id=>artSource(episodes[id].art);
export const finaleAssets=id=>[finaleArt(id),...(episodes[id].assets||[]).map(name=>artSource(name))];
export const finaleIds=Object.keys(episodes).sort();

// Only replay a captured trace when it matches the tested protocol. The
// standalone preview and saves from older versions use nominal timings.
export function pulseTiming(snapshot,nominal){
  const values=snapshot?.durations?.map(seconds=>Math.round(seconds*1000));
  return values?.length===nominal.length&&values.every((ms,i)=>Math.abs(ms-nominal[i])<=25)?values:nominal;
}

export function mountFinale(host,{id,step=0,trace,closed=false,recap,summary='',onStep,onFinish}){
  const episode=episodes[id];
  const lifecycle=new AbortController();
  const panel=document.createElement('article');
  panel.className='story-beat-panel rooftop finale';
  panel.dataset.finale=id;
  panel.setAttribute('aria-label',episode.title);
  panel.innerHTML=`
    <div class="rooftop-view">
      <div class="fx-art" aria-hidden="true"></div>
      <div class="fx-device"></div>
      <div class="rooftop-location">${id} · ${episode.title}</div>
      <div class="rooftop-tools"><output aria-live="off"></output>${soundControl}</div>
    </div>
    <div class="rooftop-footer">
      <div class="rooftop-portrait"><img src="${artSource('story-mentor-call','thumb')}" alt=""></div>
      <div class="rooftop-dialogue" role="status" aria-atomic="true"><b>Мая</b><p></p></div>
      <div class="fx-controls"></div>
    </div>
    ${onFinish?`<div class="rooftop-result" hidden>
      <details><summary>Итоги дела</summary>${summary}</details>
      <button type="button" class="accent" data-story-action="advance">${id==='012'?'Закрыть папку и открыть архив':'Закрыть папку и продолжить'} →</button>
    </div>`:''}`;
  host.replaceChildren(panel);
  const el=sel=>panel.querySelector(sel);
  const surface=el('.fx-device'),controls=el('.fx-controls'),art=el('.fx-art');
  const sound=sceneAudio(el('.rooftop-sound'),lifecycle.signal);
  const result=el('.rooftop-result');
  const line=el('.rooftop-dialogue p'),speaker=el('.rooftop-dialogue b'),portrait=el('.rooftop-portrait');
  const say=(text,who='Мая')=>{
    line.textContent=text;
    speaker.textContent=who;
    portrait.classList.toggle('is-radio',who!=='Мая'&&who!=='Мая · по рации');
  };
  const read=text=>{el('output').textContent=text;};
  const frame=(index=null)=>{
    art.classList.toggle('fx-sheet',index!==null);
    art.style.backgroundPosition=index===null?'center':(index%2?'right':'left')+' '+(index>1?'bottom':'top');
  };
  art.style.backgroundImage='url("'+finaleArt(id)+'")';
  let turn;
  function play(resume,restoring=false){
    turn?.abort();
    turn=new AbortController();
    const {signal}=turn;
    const pending=new Set();
    function after(delay,callback){
      const timer=setTimeout(()=>{pending.delete(timer);callback();},delay);
      pending.add(timer);
    }
    signal.addEventListener('abort',()=>{for(const t of pending)clearTimeout(t);},{once:true});
    const save=value=>{if(!closed)onStep?.(value);};
    function pulses(nominal,show,done,select=sequence=>sequence){
      const timing=select(pulseTiming(trace,nominal));
      let i=0;
      function tick(){
        const on=i%2===0;
        show(i>>1,on);
        const duration=timing[i++];
        if(on)sound(540+45*(i>>1),duration/1000);
        after(duration,i===timing.length?done:tick);
      }
      tick();
    }
    function finish(text,who){
      if(signal.aborted||panel.classList.contains('fx-complete'))return;
      panel.classList.add('fx-complete');
      say(text,who);
      const hadFocus=panel.contains(document.activeElement);
      controls.innerHTML='<button type="button" class="fx-replay">Ещё раз</button>';
      const replay=el('.fx-replay');
      replay.onclick=()=>{
        play(0);
        el('.fx-controls button,.fx-controls input')?.focus({preventScroll:true});
      };
      if(!closed)onFinish?.();
      closed=true;
      if(result){
        result.hidden=false;
        result.scrollIntoView({block:'nearest',behavior:'instant'});
      }
      if(hadFocus)replay.focus({preventScroll:true});
    }
    panel.classList.remove('fx-complete');
    surface.className='fx-device';
    surface.replaceChildren();
    controls.replaceChildren();
    if(result)result.hidden=!closed;
    if(restoring&&closed){
      frame(episode.endFrame??episode.frame);
      read('Испытание пройдено');
      return finish(recap||'Результат испытания сохранён в журнале.');
    }
    frame(episode.frame);
    episode.mount({panel,el,surface,controls,say,read,frame,after,pulses,finish,save,sound,signal,step:resume});
  }
  play(step,true);
  return ()=>{turn.abort();lifecycle.abort();};
}
