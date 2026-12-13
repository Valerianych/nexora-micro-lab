import {artSource} from './story-media.js?v=20261213';

const primary=text=>`<button type="button" class="fx-primary" data-act>${text}</button>`;
const angles=[45,90,135];
const locations=['Вход','Кровля','Водосброс'];
const shots=()=>angles.map((angle,i)=>`<button type="button" data-shot="${i}" aria-label="${locations[i]}, ${angle} градусов" disabled><i style="background-image:url('${artSource('camera-stills')}')"></i><span>${angle}°</span></button>`).join('');

function access({surface,controls,say,read,el,frame,sound,finish,after,signal}){
  surface.innerHTML='<div class="fx-reader"><b>ESP32</b><i></i><span>Вход в отдел</span></div><i class="fx-board-led"></i>';
  controls.innerHTML=primary('Удерживать кнопку');
  const key=el('[data-act]');
  let active=null,accepted=false;
  say('Проверь свой пропуск. Нажми и отпусти кнопку ESP32. Пока держишь, индикатор горит.');
  read('Кнопка HIGH · LED LOW');
  function down(source){
    if(accepted||active!==null)return false;
    active=source;
    surface.classList.add('lit');
    key.textContent='Отпустить';
    read('Кнопка LOW · LED HIGH');
    sound(540,.15);
    return true;
  }
  function up(source,cancel=false){
    if(active!==source||active===null)return;
    active=null;
    surface.classList.remove('lit');
    read('Кнопка HIGH · LED LOW');
    if(cancel){key.textContent='Удерживать кнопку';return;}
    accepted=true;
    key.disabled=true;
    key.textContent='Читаю пропуск…';
    surface.classList.add('accepted');
    after(520,()=>{
      frame(3);
      el('.fx-reader span').textContent='Вход разрешён';
      sound(880,.3);
      finish('Добро пожаловать в отдел! Свет погас, когда ты отпустила кнопку. А пропуск уже записан.');
    });
  }
  key.onpointerdown=e=>{
    if(e.isPrimary&&e.button===0&&down(e.pointerId))key.setPointerCapture(e.pointerId);
  };
  key.onpointerup=e=>up(e.pointerId);
  key.onlostpointercapture=key.onpointercancel=e=>up(e.pointerId,true);
  key.oncontextmenu=e=>e.preventDefault();
  key.onkeydown=e=>{
    if(![' ','Enter'].includes(e.key))return;
    e.preventDefault();if(!e.repeat)down(e.key);
  };
  key.onkeyup=e=>up(e.key);
  key.onclick=e=>{if(e.detail===0&&down('assist'))after(450,()=>up('assist'));};
  const cancel=()=>up(active,true);
  key.onblur=cancel;
  window.addEventListener('blur',cancel,{signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();},{signal});
}

function power({surface,controls,el,read,say,sound,finish}){
  const packs=[340,359,360,410];
  const volts=v=>(v/100).toFixed(2).replace('.',',')+' В';
  surface.innerHTML='<div class="fx-battery"><div><i></i></div><strong>— В</strong></div><div class="fx-rotors"><i></i><i></i><i></i></div>';
  controls.innerHTML=packs.map(v=>`<button type="button" data-volts="${v}">${volts(v)}</button>`).join('');
  say('Хорошие батареи нужны и соседнему стенду. Найди самую слабую из тех, что ещё запускают наш привод.');
  read('АЦП · выбери батарею');
  for(const key of controls.children)key.onclick=()=>{
    const v=Number(key.dataset.volts),ok=v>=360;
    for(const b of controls.children)b.setAttribute('aria-pressed',String(key===b));
    el('.fx-battery strong').textContent=volts(v);
    el('.fx-battery i').style.width=((v-300)/120*100)+'%';
    surface.classList.toggle('running',ok);
    sound(ok?655:185,.18);
    read(volts(v)+' · ШИМ '+(ok?180:0)+'/255');
    if(!ok)say(v===359?'До порога не хватает всего 0,01 В. Попробуй следующую батарею.':'Плата видит меньше 3,60 В. Привод остановлен. Нужна батарея посильнее.');
    else if(v>360)say('Привод работает. А при каком меньшем напряжении он ещё запустится?');
    else finish('Ровно 3,60 В. На входе драйвера 180 из 255. Батарею на 4,10 В отдаём соседям!');
  };
}

function horizon({surface,controls,el,read,say,sound,finish}){
  surface.innerHTML=`<div class="fx-horizon">
    <i class="fx-level"></i><b></b><span></span>
  </div>`;
  controls.innerHTML=`<label class="fx-range">Наклон <strong></strong><input aria-label="Наклон в градусах" type="range" min="-30" max="30" value="23"></label>
    <label class="fx-range">Расстояние <strong></strong><input aria-label="Расстояние в сантиметрах" type="range" min="40" max="140" value="60"></label>`;
  const [tilt,distance]=controls.querySelectorAll('input');
  const [angleLabel,rangeLabel]=controls.querySelectorAll('strong');
  say('Выровняй стенд до ±15° и отодвинь препятствие хотя бы на 80 см. Нужны оба условия.');
  function update(){
    const a=Number(tilt.value),d=Number(distance.value);
    const level=Math.abs(a)<=15,clear=d>=80,ok=level&&clear;
    tilt.setAttribute('aria-valuetext',a+'°');
    distance.setAttribute('aria-valuetext',d+' см');
    angleLabel.textContent=a+'°';
    rangeLabel.textContent=d+' см';
    el('.fx-level').style.transform='rotate('+a+'deg)';
    el('.fx-horizon span').textContent=a+'°';
    surface.classList.toggle('level',level);
    surface.classList.toggle('clear',clear);
    read(a+'° · '+d+' см · ШИМ '+(ok?'180':'0'));
    if(!ok){
      if(clear)say('Места хватает. Выровняй горизонт, чтобы угол был от −15° до +15°.');
      else if(level)say('Наклон в норме. А до препятствия нужно хотя бы 80 см.');
      else say('Слишком близко и большой наклон. Выровняй стенд до ±15° и оставь перед ним хотя бы 80 см.');
    }
  }
  for(const slider of [tilt,distance]){
    slider.oninput=update;
    slider.onchange=()=>{
      update();
      if(surface.matches('.level.clear')){
        sound(750,.24);
        finish('Оба датчика дали разрешение. ШИМ поднялся до 180. Можно ставить камеру!');
      }
    };
  }
  update();
}

// The UI stretches the time between frames so each position can be seen.
// The workbench checks the actual servo dwell in the student's program.
function photoStrip({surface,read,el,sound}){
  surface.insertAdjacentHTML('beforeend','<div class="fx-shots">'+shots()+'</div>');
  const cards=[...el('.fx-shots').children];
  return {cards,capture(i,quiet=false){
    cards[i].classList.add('exposed');
    read(angles[i]+'° · кадр '+(i+1)+' из 3');
    if(!quiet)sound(1050,.085,true);
  }};
}

function camera(ctx){
  const {surface,controls,el,read,say,save,step,after,sound,finish}=ctx;
  const {capture,cards}=photoStrip(ctx);
  function review(){
    controls.replaceChildren();
    say('В отчёте просят показать, как уходит вода. Выбери на экране снимок водосброса.');
    read('3 кадра · выбери снимок');
    cards.forEach((card,i)=>{
      card.disabled=false;
      card.onclick=()=>{
        cards.forEach(c=>c.setAttribute('aria-pressed',String(c===card)));
        read(angles[i]+'° · '+locations[i]);
        if(i!==2){
          say(i?'Это кровля, мы смотрим прямо сверху. Найди канал с белой водой.':'Это вход на станцию. На нужном снимке виден поток воды.');
          return;
        }
        cards.forEach(c=>c.disabled=true);
        sound(800,.2);
        finish('Вот он, водосброс. Три угла из массива, три снимка. Повторных кадров нет.');
      };
    });
  }
  if(step===1){cards.forEach((_,i)=>capture(i,true));review();return;}
  controls.innerHTML=primary('Снять серию');
  read('SPI · ожидание кнопки');
  say('Один раз нажми спуск. Твой цикл сам повернёт камеру в три положения.');
  const key=el('[data-act]');
  key.onclick=()=>{
    key.disabled=true;
    angles.forEach((angle,i)=>{
      after(i*770,()=>{key.textContent='Поворот '+angle+'°';read('servoWrite · '+angle+'°');});
      after(i*770+390,()=>capture(i));
    });
    after(2320,()=>{save(1);review();cards[0].focus({preventScroll:true});});
  };
}

function survey(ctx){
  const {surface,controls,el,read,say,frame,after,step,save,sound,finish}=ctx;
  const path='M142 109 Q232 33 352 115 T524 167';
  surface.innerHTML=`<div class="fx-route" aria-hidden="true">
    <svg viewBox="0 0 640 360"><path d="${path}"/><path class="fx-covered" pathLength="1" d="${path}"/></svg>
    <i></i><i></i><i></i></div>`;
  const {capture,cards}=photoStrip(ctx);
  const route=el('.fx-route');
  const stops=[...route.querySelectorAll('i')];
  function command(text,handler){
    controls.innerHTML=primary(text);
    const key=el('[data-act]');
    key.onclick=()=>{key.disabled=true;handler();};
  }
  function report(){
    surface.classList.add('surveyed');
    save(3);
    say('Привод остановлен. Снимки входа, кровли и водосброса готовы. Передашь их команде?');
    read('ШИМ 0 · 3 из 3');
    command('Передать отчёт',()=>{
      frame(3);surface.classList.add('sent');
      read('3 кадра · отчёт принят');
      sound(850,.38);
      finish('Вижу все три кадра. Помнишь две вспышки на крыше? Сегодня по твоему сигналу работает весь отдел.','Мая · по рации');
    });
  }
  function flight(){
    say('Маршрут свободен. Программа проверяет показания перед каждым снимком.');
    read('4,1 В · 120 см · 0° · ШИМ 180');
    el('[data-act]').textContent='Идёт съёмка…';
    angles.forEach((angle,i)=>{
      after(450+i*960,()=>{
        stops[i].classList.add('aim');
        read('ШИМ 180 · поворот '+angle+'°');
      });
      after(930+i*960,()=>{
        stops[i].classList.replace('aim','active');
        capture(i);
      });
    });
    after(3420,report);
  }
  function clear(){
    surface.classList.remove('blocked');
    save(2);
    read('4,1 В · 120 см · 0° · ШИМ 0');
    say('Путь снова свободен. Программа ждёт нового нажатия. Запускай серию заново.');
    command('Новый выезд',flight);
  }
  function blocked(){
    surface.classList.add('blocked');
    save(1);
    read('30 см · ШИМ 0 · 0 кадров');
    say('Перед камерой препятствие! До него 30 см. Программа остановила привод до первого снимка. Переносим стенд на свободный участок?');
    command('Сменить точку',clear);
  }
  if(step===1)return blocked();
  if(step===2)return clear();
  if(step===3){
    cards.forEach((_,i)=>{capture(i,true);stops[i].classList.add('active');});
    return report();
  }
  say('После ливня проход к насосной закрыт. Ты руководишь осмотром. Дай команду на выезд.');
  read('4,1 В · 120 см · 0° · ШИМ 0');
  command('Начать осмотр',()=>{
    read('Путь свободен · ШИМ 180');
    el('[data-act]').textContent='Проверяю путь…';
    after(950,()=>{sound(170,.3);blocked();});
  });
}

export const espFinales={
  '008':{title:'Первый пропуск',art:'c8-esp32',frame:2,endFrame:3,mount:access},
  '009':{title:'Запас энергии',art:'c9-power',frame:2,mount:power},
  '010':{title:'Горизонт',art:'c10-sensors',frame:2,mount:horizon},
  '011':{title:'Три ракурса',art:'c11-camera',frame:0,assets:['camera-stills'],mount:camera},
  '012':{title:'Выезд на станцию',art:'c12-survey',frame:2,endFrame:3,assets:['camera-stills'],mount:survey}
};
