export const soundControl=`<button type="button" class="rooftop-sound" aria-label="Звук сцены" aria-pressed="false">
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3Z"/><path class="muted" d="m16 10 5 5m0-5-5 5"/><path class="audible" d="M16 9a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12"/></svg>
        </button>`;

export function sceneAudio(sound,signal){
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
  signal.addEventListener('abort',()=>audio?.close().catch(()=>{}),{once:true});
  return tone;
}
