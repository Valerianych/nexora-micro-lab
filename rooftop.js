import {artSource} from './story-media.js?v=20261213';

const prompt='Видишь башню слева? Мигни два раза. Посмотрим, ответят ли нам.';
const secondPrompt=ms=>ms<500?'Есть одна! Теперь подержи кнопку подольше.':'Есть одна! А теперь попробуй коротко.';
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));

// A scene owns its sound and timers. A replay in the archive has no game callbacks.
export function mountRooftop(host,{beacon,flashes=[],closed=false,summary='',onFlash,onAnswer}={}) {
  const panel=document.createElement('article');
  panel.className='story-beat-panel rooftop';
  panel.setAttribute('aria-label','Маяк на крыше');
  panel.innerHTML=`
    <div class="rooftop-view beacon-off">
      <img class="rooftop-city" src="${artSource('c1-beacon-restored')}" width="1280" height="720" draggable="false" alt="Мая и стажёрка у маяка. За рекой слева видна высокая башня.">
      <div class="rooftop-glow" aria-hidden="true"></div>
      <div class="rooftop-tower" aria-hidden="true"></div>
      <div class="rooftop-location">КРЫША <time>09:31</time></div>
      <button type="button" class="rooftop-switch" aria-label="Красная кнопка маяка"></button>
      <div class="rooftop-tools">
        <div class="rooftop-logic" aria-live="off">
          <span class="rooftop-input"></span>
          <span class="rooftop-branch"></span>
          <span class="rooftop-output"></span>
        </div>
        <div class="rooftop-pattern" role="img" aria-label="Нет вспышек"><i></i><i></i></div>
        <button type="button" class="rooftop-sound" aria-label="Звук маяка" aria-pressed="false">
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3Z"/><path class="muted" d="m16 10 5 5m0-5-5 5"/><path class="audible" d="M16 9a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12"/></svg>
        </button>
      </div>
    </div>
    <div class="rooftop-footer">
      <div class="rooftop-portrait"><img src="${artSource('story-mentor-call','thumb')}" alt="" draggable="false"></div>
      <div class="rooftop-dialogue" role="status" aria-atomic="true">
        <b>Мая <small hidden>по рации</small></b><p></p>
      </div>
      <button type="button" class="rooftop-action">
        <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="2"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4m8.4 0a6 6 0 0 0 0-8.4M5 5a10 10 0 0 0 0 14m14 0a10 10 0 0 0 0-14"/></svg>
        <span>Мигнуть</span>
      </button>
    </div>
    ${onAnswer?`<div class="rooftop-result" hidden>
      <details><summary>Навыки дела</summary>${summary}</details>
      <button type="button" class="accent" data-story-action="advance">Открыть новое дело →</button>
    </div>`:''}`;
  host.replaceChildren(panel);

  const get=selector=>panel.querySelector(selector);
  const action=get('.rooftop-action'),button=get('.rooftop-switch'),label=get('.rooftop-action span');
  const sound=get('.rooftop-sound'),light=get('.rooftop-glow'),view=get('.rooftop-view');
  const line=get('.rooftop-dialogue p'),radio=get('.rooftop-dialogue small');
  const result=get('.rooftop-result'),pattern=get('.rooftop-pattern');
  const bars=[...pattern.children];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const lifecycle=new AbortController();
  const {signal}=lifecycle;
  let times=[...flashes],phase='ready',active=null,frame,timer,lastEnd=0,gap=450;

  // Audio is opt-in. The signal and its response are also completely visual.
  const Audio=window.AudioContext||window.webkitAudioContext;
  let audio;
  sound.hidden=!Audio;
  sound.onclick=()=>{
    try {
      if(!audio)audio=new Audio();
      const enabled=sound.getAttribute('aria-pressed')!=='true';
      sound.setAttribute('aria-pressed',String(enabled));
      if(enabled)audio.resume().then(()=>tone(740,.2)).catch(()=>{sound.hidden=true;});
    } catch { sound.hidden=true; }
  };
  function tone(hz,seconds,click=false){
    if(signal.aborted||sound.getAttribute('aria-pressed')!=='true'||audio?.state!=='running')return;
    const oscillator=audio.createOscillator(),envelope=audio.createGain(),now=audio.currentTime;
    oscillator.type=click?'triangle':'sine';
    oscillator.frequency.value=hz;
    envelope.gain.setValueAtTime(0,now);
    envelope.gain.linearRampToValueAtTime(.055,now+.008);
    envelope.gain.exponentialRampToValueAtTime(.0001,now+seconds);
    oscillator.connect(envelope).connect(audio.destination);
    oscillator.start(now);
    oscillator.stop(now+seconds+.01);
  }

  // Old saves only have the original D2 exercise. Custom programs whose
  // condition cannot be identified still show the measured input and output.
  const wiring=beacon??{input:2,pressHigh:false,output:null,branch:'if'};
  function circuit(pressed){
    panel.classList.toggle('is-held',pressed);
    view.classList.toggle('beacon-off',!pressed);
    get('.rooftop-input').textContent=wiring.input===null
      ? (pressed?'Нажата':'Отпущена')
      : 'D'+wiring.input+' '+(pressed===wiring.pressHigh?'HIGH':'LOW');
    const branch=get('.rooftop-branch');
    branch.hidden=!wiring.branch;
    branch.textContent=pressed?wiring.branch:(wiring.branch==='if'?'else':'if');
    get('.rooftop-output').textContent='LED '+(wiring.output===null?'':'D'+wiring.output+' ')+(pressed?'HIGH':'LOW');
    label.textContent=pressed?'Отпустить':'Мигнуть';
  }

  function drawPulse(i,ms){
    bars[i].style.setProperty('--pulse',Math.min(96,18+ms*.048)+'%');
  }
  function grow(){
    const elapsed=performance.now()-active.start;
    drawPulse(times.length,elapsed);
    if(elapsed<1650&&!reduced.matches)frame=requestAnimationFrame(grow);
  }
  function begin(source){
    if(active||phase!=='ready')return false;
    const start=performance.now();
    if(lastEnd)gap=start-lastEnd;
    active={source,start};
    light.getAnimations().forEach(animation=>animation.cancel());
    circuit(true);
    tone(390,.065,true);
    grow();
    return true;
  }
  function release(source,cancelled=false){
    if(!active||active.source!==source)return;
    const end=performance.now(),ms=Math.max(1,Math.round(end-active.start));
    active=null;
    cancelAnimationFrame(frame);
    circuit(false);
    if(cancelled){
      bars[times.length].removeAttribute('style');
      return;
    }
    // A very fast tap can start and end between two screen paints.
    if(ms<165&&!reduced.matches)light.animate([{opacity:1},{opacity:0}],{duration:380,easing:'ease-out'});
    lastEnd=end;
    tone(258,.065,true);
    times.push(ms);
    onFlash?.([...times]);
    renderSequence();
  }

  function renderSequence(restoring=false){
    times.forEach((ms,i)=>drawPulse(i,ms));
    pattern.setAttribute('aria-label',['Нет вспышек','Одна вспышка','Две вспышки'][times.length]);
    if(times.length<2){
      line.textContent=times.length?secondPrompt(times[0]):prompt;
      return;
    }
    // Older completed cases have no saved flashes. Let their first replay
    // receive the same reply as a new player without re-locking the next case.
    if(restoring&&closed)return finish();
    phase='waiting';
    panel.classList.add('is-waiting');
    for(const control of [button,action])control.setAttribute('aria-disabled','true');
    line.textContent='А теперь смотри на башню слева…';
    label.textContent='Ждём ответ';
    timer=setTimeout(()=>echo(0),1050);
  }
  function echo(i){
    panel.classList.add('is-receiving');
    bars[i].classList.add('answered');
    tone(i?880:659,.4);
    label.textContent='Башня отвечает';
    // Keep a tap visible and bound the wait after an unusually long hold.
    timer=setTimeout(()=>{
      panel.classList.remove('is-receiving');
      if(!i)timer=setTimeout(()=>echo(1),clamp(gap,320,800));
      else timer=setTimeout(()=>{
        onAnswer?.();
        finish();
      },400);
    },clamp(times[i],260,2300));
  }
  function finish(){
    phase='done';
    panel.classList.remove('is-waiting');
    panel.classList.add('is-done');
    for(const control of [button,action])control.removeAttribute('aria-disabled');
    if(document.activeElement===button)action.focus({preventScroll:true});
    button.disabled=true;
    for(const bar of bars)bar.classList.add('answered');
    pattern.setAttribute('aria-label','С башни ответили двумя вспышками');
    radio.hidden=false;
    line.textContent='Да, Саш, это наша стажёрка починила маяк. Да, сама.';
    label.textContent='Ещё раз';
    if(result){
      result.hidden=false;
      result.scrollIntoView({block:'nearest',behavior:'instant'});
    }
  }
  function replay(){
    phase='ready';
    times=[];
    lastEnd=0;
    panel.classList.remove('is-done');
    for(const bar of bars){bar.removeAttribute('style');bar.classList.remove('answered');}
    button.disabled=false;
    radio.hidden=true;
    circuit(false);
    renderSequence();
    view.scrollIntoView({block:'nearest',behavior:'instant'});
  }

  for(const control of [button,action]){
    control.onpointerdown=event=>{
      if(!event.isPrimary||event.button!==0||!begin(event.pointerId))return;
      control.setPointerCapture(event.pointerId);
    };
    control.onpointerup=event=>release(event.pointerId);
    control.onlostpointercapture=control.onpointercancel=event=>release(event.pointerId,true);
    control.oncontextmenu=event=>event.preventDefault();
    control.onkeydown=event=>{
      if(phase==='done'||![' ','Enter'].includes(event.key))return;
      event.preventDefault();
      if(!event.repeat)begin(event.key);
    };
    control.onkeyup=event=>{
      if(phase==='done'||![' ','Enter'].includes(event.key))return;
      event.preventDefault();
      release(event.key);
    };
    control.onblur=()=>{if(typeof active?.source==='string')cancel();};
    control.onclick=event=>{
      if(phase==='done')return replay();
      if(event.detail===0&&begin('assist'))timer=setTimeout(()=>release('assist'),180);
    };
  }
  function cancel(){if(active)release(active.source,true);}
  window.addEventListener('blur',cancel,{signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();},{signal});

  circuit(false);
  if(closed&&result)result.hidden=false;
  renderSequence(true);
  return ()=>{
    lifecycle.abort();
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    audio?.close().catch(()=>{});
  };
}
