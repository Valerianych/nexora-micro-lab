const action=(text,target='')=>`<button type="button" class="fx-primary" data-act="${target}">${text}</button>`;
const lamps='<i></i><i></i><i></i>';

function siren({surface,controls,el,read,say,pulses,finish}){
  surface.innerHTML=`<div class="fx-scope"><div class="fx-wave">${lamps}</div></div><div class="fx-siren"></div>`;
  controls.innerHTML=action('Включить эфир');
  say('В прошлый раз смена услышала только два сигнала. Давай проверим, как теперь звучит твой цикл.');
  read('for (i = 0; i < 3; i++)');
  const start=el('[data-act]');
  start.onclick=()=>{
    start.disabled=true;
    start.textContent='В эфире…';
    say('Смотри на зелёную линию. Каждый проход цикла добавляет один импульс.');
    pulses([200,200,200,200,200,1200],(i,on)=>{
      surface.classList.toggle('is-lit',on);
      if(on)el('.fx-wave').children[i].classList.add('sent');
      read(!on&&i===2?'i = 3 · выход из цикла':'i = '+i+' · '+(on?'HIGH':'LOW')+' · 200 мс');
    },()=>{
      read('3 импульса · пауза 1200 мс');
      finish('Раз, два, три. Слышим все три! Смена на месте.','Дежурный · по рации');
    });
  };
}

function gate({surface,controls,el,read,say,sound,step,save,pulses,finish}){
  const values=[100,250,500];
  let index=step===1||step===2?step:0;
  surface.innerHTML=`<div class="fx-gate" aria-hidden="true"><div></div><div></div></div>
    <div class="fx-lock">${values.map((_,i)=>`<span><small>[${i}]</small><b>—</b></span>`).join('')}</div>`;
  controls.innerHTML=[500,100,250].map(ms=>`<button type="button" data-ms="${ms}">${ms} мс</button>`).join('');
  const slots=[...el('.fx-lock').children];
  function display(){
    slots.forEach((s,i)=>{
      s.classList.toggle('set',i<index);
      s.querySelector('b').textContent=i<index?values[i]:'—';
    });
    read(index<3?'durations['+index+'] · мс':'Команда собрана');
  }
  display();
  say('На пульте три клавиши. Набери код шлюза по порядку — короткий, средний, длинный.');
  for(const key of controls.children)key.onclick=()=>{
    if(+key.dataset.ms!==values[index]){
      say(['Начни с самой короткой вспышки. Она лежит в ячейке с индексом 0.','В ячейке [1] ждём среднюю вспышку. Она длиннее 100 мс и короче 500 мс.','Остался последний элемент, [2]. Выбери самую длинную вспышку.'][index]);
      sound(180,.2);return;
    }
    sound(460+index*100,.17);
    index++;
    display();
    if(index<3){
      save(index);
      say(index===1?'Первый импульс принят. Что в ячейке [1]?':'Ещё одна команда. Вспомни, какое число ты исправила в [2].');
      return;
    }
    for(const b of controls.children)b.disabled=true;
    say('Передаём массив. Следи за тремя ячейками на замке.');
    pulses([100,150,250,150,500,1150],(i,on)=>{
      slots[i].classList.toggle('lit',on);
      read('durations['+i+'] = '+values[i]+' мс');
      if(!on&&i===2)surface.classList.add('is-open');
    },()=>{
      read('Шлюз открыт');
      finish('Проход свободен. А ведь из-за одной ячейки мы тут полсмены простояли!','Саша · по рации');
    });
  };
}

function switchboard({surface,controls,el,read,say,step,save,pulses,finish}){
  let called=step===1||step===2?step:0;
  surface.innerHTML=`<div class="fx-radio"><span>Саша</span><span>Мая</span></div>`;
  controls.innerHTML=[200,600].map(ms=>`<button type="button" data-blink="${ms}">blink(${ms})</button>`).join('');
  const contacts=[...el('.fx-radio').children];
  const display=()=>contacts.forEach((c,i)=>c.classList.toggle('online',Boolean(called&(1<<i))));
  display();
  say(called===1?'Саша на связи. Передай длинный сигнал, чтобы вызвать меня.':called===2?'Я уже здесь. Теперь вызови Сашу коротким сигналом.':'Соедини меня с Сашей. Короткая вспышка вызывает Сашу, длинная — меня.');
  read('blink(int duration)');
  // Replay one call to blink(), without the extra 1000 ms at the end of loop().
  const singleCall=i=>timing=>[timing[2*i],timing[2*i+1]-(i?1000:0)];
  [...controls.children].forEach((key,i)=>key.onclick=()=>{
    const ms=Number(key.dataset.blink);
    for(const b of controls.children)b.disabled=true;
    const repeated=Boolean(called&(1<<i));
    pulses([200,200,600,1200],(_,on)=>{
      contacts[i].classList.toggle('ringing',on);
      read('duration = '+ms+' мс · '+(on?'HIGH':'LOW'));
    },()=>{
      called|=1<<i;
      display();
      if(called===3){
        read('200 мс + 600 мс · оба на связи');
        finish(i?'Я тоже здесь. Одна функция, а теперь мы слышим друг друга!':'Принято! Мая уже в эфире. Ты соединила нас одной функцией.','Саша и Мая · связь');
        return;
      }
      save(called);
      say(repeated?(i?'Это опять я. Для Саши передай 200.':'Снова я. Мае нужен длинный сигнал.'):i?'Я на связи! Теперь вызови Сашу.':'Слышу тебя! Подключай Маю.',i?'Мая':'Саша · по рации');
      for(const b of controls.children)b.disabled=false;
      key.focus({preventScroll:true});
    },singleCall(i));
  });
}

function cooling({surface,controls,el,say,read,step,save,sound,finish}){
  let hot=step===1;
  surface.innerHTML=`<div class="fx-fan">
    <svg viewBox="0 0 120 120" aria-hidden="true">
      ${Array.from({length:7},(_,i)=>`<path transform="rotate(${i*360/7} 60 60)" d="M56 59 Q29 31 50 9 Q66 3 81 15 Q58 29 65 58Z"/>`).join('')}
      <circle cx="60" cy="60" r="13"/><circle cx="60" cy="60" r="7"/>
    </svg>
  </div><div class="fx-temperature"></div>`;
  controls.innerHTML=`<label class="fx-range">Датчик TMP36 <input type="range" min="25" max="45" value="${hot?35:34}" step="1" aria-label="Температура в серверной, °C"></label>`;
  const input=el('input');
  function update(){
    const t=Number(input.value),running=t>=35;
    el('.fx-temperature').textContent=t+' °C';
    surface.classList.toggle('running',running);
    input.setAttribute('aria-valuetext',t+' °C');
    read(t+(running?' ≥ 35 → HIGH · охлаждение':' < 35 → LOW · покой'));
    if(running){
      if(!hot){sound(620,.2);save(1);}
      hot=true;
      say('Вентилятор заработал. Остуди датчик ниже 35 °C, чтобы убедиться, что привод остановится.');
    }else if(hot){
      sound(320,.2);
      finish('Слышишь тишину? При 35 °C охлаждение уже работает, а ниже порога само выключается.');
    }else say('Пока тихо. Подними температуру до 35 °C и посмотри на вентилятор в стойке.');
  }
  input.oninput=update;
  update();
}

function alarm({surface,controls,el,say,read,step,save,pulses,finish}){
  let hot=!(step&1),pressed=!(step&2);
  surface.innerHTML=`<div class="fx-alarm">
    <svg viewBox="0 0 300 140" aria-hidden="true">
      <path d="M60 32H89Q102 32 102 45V58Q102 70 115 70H157" class="heat-path"/>
      <path d="M60 108H89Q102 108 102 95V82Q102 70 115 70H157" class="press-path"/>
      <path d="M199 70H260" class="out-path"/>
    </svg>
    <b class="fx-heat"></b><b class="fx-press"></b><strong>||</strong><i></i>
  </div>`;
  controls.innerHTML='<button data-heat type="button"></button><button data-press type="button"></button>';
  function update(){
    surface.classList.toggle('hot',hot);
    surface.classList.toggle('pressed',pressed);
    el('.fx-heat').textContent=hot?'40 °C':'25 °C';
    el('.fx-press').textContent=pressed?'Нажата':'Свободна';
    el('[data-heat]').textContent=hot?'Охладить':'Нагреть';
    el('[data-press]').textContent=pressed?'Отпустить':'Зажать кнопку';
    read(Number(hot)+' || '+Number(pressed)+' → '+Number(hot||pressed));
    if(!hot&&!pressed){
      for(const b of controls.children)b.disabled=true;
      say('Обе причины сняты. Дождись, пока плата закончит начатую серию.');
    }else if(hot&&pressed)say('Перегрев и нажатая кнопка. Убери одну причину. Погаснет ли сигнал сразу?');
    else say(hot?'Кнопка отпущена, но датчик всё ещё показывает 40 °C. Включай охлаждение.':'Температура в норме. Пока кнопка нажата, тревога повторяется.');
  }
  function changed(){
    save((hot?0:1)|(pressed?0:2));
    update();
  }
  el('[data-heat]').onclick=()=>{hot=!hot;changed();};
  el('[data-press]').onclick=()=>{pressed=!pressed;changed();};
  function loop(){
    pulses([100,150,250,150,500,1150],(_,on)=>surface.classList.toggle('lit',on),()=>{
      if(hot||pressed)return loop();
      read('0 || 0 · серия завершена');
      finish('Теперь тихо. Ты сняла обе причины, и следующая серия уже не началась.');
    });
  }
  update();
  if(hot||pressed)loop();
  else finish('Обе причины сняты. Плата закончила серию, теперь сигнал выключен.');
}

function shift({surface,controls,el,read,say,step,save,frame,pulses,finish,sound}){
  surface.innerHTML='<div class="fx-station"></div><div class="fx-seal">Допуск получен</div>';
  function badge(){
    frame(3);surface.classList.add('has-pass');
    read('Ручной вызов ✓ · TMP36 ✓');
    say('Обе проверки пройдены. Помнишь свою первую цепь? Теперь ты сама собрала станцию. Держи пропуск!');
    controls.innerHTML=action('Забрать пропуск','pass');
    el('[data-act]').onclick=()=>{
      surface.classList.add('signed');sound(880,.3);
      read('Отдел полевых систем');
      finish('С завтрашнего дня ты в моей команде. Утром жду тебя в лаборатории ESP32.');
    };
  }
  if(step===1)return badge();
  say('Приёмка твоей станции. Сейчас 34 °C. Подай ручной сигнал, а я проверю автоматический запуск при нагреве.');
  read('34 °C · ожидание');
  controls.innerHTML=action('Ручной вызов');
  const start=el('[data-act]');
  start.onclick=()=>{
    start.disabled=true;
    function test(auto){
      if(auto)say('Первый тест пройден. Кнопка отпущена. Нагреваю датчик до 35 °C…');
      start.textContent=auto?'Нагрев':'Кнопка';
      pulses([150,150,300,150,600,1150],(i,on)=>{
        surface.classList.toggle('lit',on);
        read((auto?'35 °C':'Кнопка')+' · blink('+[150,300,600][i]+') · '+(on?'HIGH':'LOW'));
      },()=>{if(!auto)return test(true);save(1);badge();});
    }
    test(false);
  };
}

export const arduinoFinales={
  '002':{title:'Эфир смены',art:'c2-siren-fixed',mount:siren},
  '003':{title:'Шлюз станции',art:'camera-stills',frame:0,mount:gate},
  '004':{title:'Вызов по связи',art:'c2-dispatch-call',mount:switchboard},
  '005':{title:'Охлаждение',art:'scene-server',mount:cooling},
  '006':{title:'Две причины',art:'c1-beacon-restored',mount:alarm},
  '007':{title:'Приёмка станции',art:'c7-attestation',frame:2,endFrame:3,mount:shift}
};
