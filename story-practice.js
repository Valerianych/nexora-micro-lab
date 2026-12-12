import {electricityExperiments,hasElectricityEvidence,observeElectricity} from './electricity-model.js';
import {circuit} from './electricity-school.js?v=20261212-story';

// The order of the variants matches the evidence keys in the electricity model.
// Replies are spoken by the intern. The mentor responds to the chosen hypothesis.
export const experiments=[
  {
    frame:'taken',title:'Куда вести второй провод?',
    text:'Мая кладёт рядом запасную Arduino. Светодиод и резистор уже на месте. Свободным остался один провод.',
    voice:'Один конец ветви уже на 5V. Где должен оказаться второй, чтобы светодиод загорелся? Проверь все три варианта.',
    help:'Что означают 5V и GND?',hint:'5V — питание платы. GND — общая точка, относительно которой измеряют напряжение. На ней принимаем 0 В. LED на схеме обозначает светодиод.',
    choices:['Разрыв','К 5V','К GND'],setups:[{returnTo:'open'},{returnTo:'5v'},{returnTo:'gnd'}],
    question:'Почему провод к 5V не помог, а к GND помог?',
    replies:['GND добавил ещё 5 В.','Появились и замкнутый путь, и разность напряжений.','Достаточно замкнуть провода в кольцо.'],
    hints:['Считай от GND. Там 0 В. Сколько получится, если из 5 В вычесть 0 В?',null,'Вспомни, что показал прибор, когда оба конца были на 5V. Кольцо было, а ток?'],
    note:'При разрыве и при двух концах на 5V ток равен нулю. Через замкнутую ветвь между 5V и GND ток идёт.',
    next:'Проверить светодиод',
  },
  {
    frame:'workshop',title:'Свет снова пропал',
    text:'Мая переворачивает светодиод в гнезде. Провода на месте, но индикатор погас.',
    voice:'На корпусе две метки, A и C. Верни свет, а потом переставь резистор за светодиод. Сравни ток.',
    help:'Как читать схему?',hint:'A — анод, C — катод. Смотри, какой вывод обращён к 5V. Если две детали стоят друг за другом на одном пути тока, они соединены последовательно.',
    choices:['C к 5V','A к 5V','R за LED'],setups:[{forward:false,placement:'before'},{forward:true,placement:'before'},{forward:true,placement:'after'}],
    question:'На маяке резистор удобнее поставить после LED. Как поступим?',
    replies:['Оставим его там, в той же ветви. A повернём к выходу.','Перенесём резистор строго перед LED.','Развернём LED выводом C к выходу.'],
    hints:[null,'Сравни показания двух схем с анодом к 5V. Изменился ли ток после перестановки резистора?','Посмотри на схему с C со стороны 5V. Проходит ли ток через светодиод?'],
    note:'Анод A обращён к выходу, катод C к GND. В одной ветви ток через LED и резистор одинаков при любом порядке деталей.',
    next:'Сравнить резисторы',
  },
  {
    frame:'resistor',title:'Какой резистор взять?',
    text:'На столе лежат найденный резистор на 220 Ом и запасной на 1000 Ом. Мая включает измеритель тока.',
    voice:'Только на модели попробуй ещё и перемычку на 0 Ом. С чем маяк будет ярче, а ток останется в пределах 20 мА?',
    help:'Как посчитать ток?',hint:'В этой модели на светодиоде падает около 2 В из 5 В. На резисторе остаётся 3 В. Раздели 3 В на сопротивление в омах и умножь на 1000, чтобы получить миллиамперы. Предел 20 мА задан для этого опыта.',
    choices:['0 Ом','220 Ом','1000 Ом'],setups:[{resistance:0},{resistance:220},{resistance:1000}],
    question:'Как получить более яркий свет в пределах тока нашей модели?',
    replies:['Возьму перемычку.','Выберу 1000 Ом. Чем больше Ом, тем ярче.','Возьму 220 Ом. Ток выше, чем при 1000 Ом, и ниже предела.'],
    hints:['Прибор показывает перегрузку. Что будет ограничивать ток без резистора?','При одинаковом напряжении сопротивление растёт, а ток уменьшается. Сравни 3 и 13,6 мА.',null],
    note:'В нашей модели 220 Ом дают около 13,6 мА, а 1000 Ом — 3 мА. Резистор ограничивает ток через светодиод.',
    next:'Свериться с программой',
  },
  {
    frame:'panel',title:'Свет есть. Где вспышки?',
    text:'На запасной плате индикатор светится ровно. В журнале маяка команды HIGH и LOW сменяют друг друга каждые полсекунды.',
    voice:'Выход в программе уже выбран. Переставляй провод и следи за светом при обеих командах.',
    help:'Что делает digitalWrite?',hint:'pinMode(ledPin, OUTPUT) настраивает выход. digitalWrite задаёт на нём высокий (HIGH) или низкий (LOW) уровень. delay(500) удерживает состояние полсекунды, затем программа продолжает работу.',
    choices:['Питание 5V','Вывод D12','Вывод D13'],setups:[{source:'5v'},{source:'d12'},{source:'d13'}],
    question:'Какой контакт сможет повторить команды этого скетча?',
    replies:['5V, ведь от него светодиод горит.','D13. Его номер записан в ledPin, и программа меняет уровень на нём.','Любой цифровой контакт, в том числе D12.'],
    hints:['Проверь, гаснет ли свет на 5V, когда программа выдаёт LOW.',null,'D12 и D13 работают независимо. Какой из них настроен командой pinMode?'],
    note:'5V даёт постоянный свет. Чтобы управлять вспышками, номер выхода в ledPin должен совпадать с контактом провода.',
    next:'Собрать маяк на верстаке',
  },
];

function measurement(reading,page){
  if(page===3)return reading.onLow?'Горит':reading.onHigh?'Мигает':'Темно';
  if(reading.status==='unsafe')return 'Перегрузка';
  return reading.currentMa.toLocaleString('ru-RU',{maximumFractionDigits:1})+' мА';
}

export function mountExperiment(root,{page,school,solved}){
  const scene=experiments[page],lesson=electricityExperiments[page];
  const saved=school.snapshot(),seen=new Set(saved.seen[page]);
  const initial=observeElectricity(page,saved.settings[page]);
  const headings=['Обратный провод','Светодиод и резистор R','Сопротивление','Контакт Arduino'];
  root.dataset.experiment=page;
  root.innerHTML=`
    <div class="practice-label"><span>Пробная схема</span><span data-count></span></div>
    <div data-diagram></div>
    ${page===3?`<div class="phase-code"><code>int ledPin = 13;</code>
      <code>pinMode(ledPin, OUTPUT);</code>
      <div><code>digitalWrite(ledPin, HIGH);</code><span data-phase="onHigh"></span></div><code>delay(500);</code>
      <div><code>digitalWrite(ledPin, LOW);</code><span data-phase="onLow"></span></div><code>delay(500);</code></div>`:''}
    <fieldset><legend>${headings[page]}</legend>
      <div class="practice-variants">${scene.choices.map((label,i)=>`<button type="button" data-trial="${i}">${label}<small></small></button>`).join('')}</div>
    </fieldset>
    <div class="practice-reading" role="status"></div>
    <details class="practice-help"><summary>${scene.help}</summary><p>${scene.hint}</p></details>
    <fieldset class="practice-replies" hidden><legend><b>Мая</b> ${scene.question}</legend>
      ${scene.replies.map((reply,i)=>`<button type="button" data-reply="${i}">${reply}</button>`).join('')}
      <div class="practice-answer" role="status"></div>
    </fieldset>`;
  const find=s=>root.querySelector(s);
  const variants=root.querySelectorAll('[data-trial]'),replies=root.querySelectorAll('[data-reply]');
  function display(reading){
    const settings=reading?.config||scene.setups[0];
    find('[data-diagram]').innerHTML=circuit(page,settings,reading,'practice-diagram');
    if(page===2&&reading?.config.resistance===1000)find('.electric-circuit').classList.add('dim-led');
    for(const phase of root.querySelectorAll('[data-phase]')){
      const lit=reading?.[phase.dataset.phase];
      phase.textContent=reading?(lit?'Свет':'Темно'):'—';
      phase.classList.toggle('lit',!!lit);
    }
    variants.forEach((button,i)=>{
      const key=lesson.required[i];
      button.setAttribute('aria-pressed',String(key===reading?.key));
      button.querySelector('small').textContent=seen.has(key)?measurement(observeElectricity(page,scene.setups[i]),page):'Проверить';
    });
    find('[data-count]').textContent=`Проверено ${seen.size} из ${lesson.required.length}`;
    find('.practice-reading').textContent=reading?reading.message:'Выбери, что проверить первым. Под каждой кнопкой останется результат.';
    find('.practice-replies').hidden=!hasElectricityEvidence(page,[...seen]);
  }
  variants.forEach((button,i)=>button.onclick=()=>{
    const reading=school.observe(page,scene.setups[i]);
    seen.add(reading.key);
    display(reading);
    const dialog=find('.practice-replies');
    (dialog.hidden?find('.practice-reading'):dialog).scrollIntoView({block:'nearest'});
  });
  replies.forEach((button,i)=>button.onclick=()=>{
    const correct=school.answer(page,i),feedback=find('.practice-answer');
    for(const reply of replies)reply.classList.toggle('chosen',reply===button);
    feedback.textContent=correct?'Мая · '+scene.note:'Мая · '+scene.hints[i];
    if(correct){
      for(const reply of replies)reply.disabled=true;
      root.classList.add('explained');
      find('[data-count]').textContent='✓ В журнале дела';
      solved(scene.note);
    }else feedback.scrollIntoView({block:'nearest'});
  });
  display(seen.has(initial.key)?initial:null);
}

// Draw a one-second sample of the two delay(pauseMs) calls in loop().
export function rhythmPath(pause){
  if(!Number.isFinite(pause)||pause<1)throw new RangeError('Пауза должна быть не меньше миллисекунды');
  let path='M0 4',high=true;
  for(let t=pause;t<1000;t+=pause){
    path+='H'+t+'V'+(high?40:4);
    high=!high;
  }
  return path+'H1000';
}

export function mountRhythm(root,remember){
  root.innerHTML=`
    <div class="practice-label"><span>Приёмник Саши</span><span>1 секунда</span></div>
    <div class="timing-scene">
      <label for="story-pause">Длительность каждой паузы <output for="story-pause"></output></label>
      <input id="story-pause" type="range" min="100" max="750" step="50" value="500">
      <div class="practice-code"><code>int pauseMs = <b>500</b>;</code>
        <code>digitalWrite(ledPin, HIGH);</code><code class="wait-line">delay(pauseMs);</code>
        <code>digitalWrite(ledPin, LOW);</code><code class="wait-line">delay(pauseMs);</code>
      </div>
      <div class="rhythm-traces" aria-hidden="true">${['Приёмник ждёт','На пробной плате'].map((name,i)=>`<div>${name}</div>
        <svg viewBox="0 0 1000 44" preserveAspectRatio="none"><path d="${rhythmPath(i?500:250)}" vector-effect="non-scaling-stroke"/></svg>`).join('')}
        <div class="rhythm-axis"><span>0</span><span>500</span><span>1000 мс</span></div>
      </div>
      <div class="practice-reading" role="status"></div>
      <details class="practice-help"><summary>Почему меняются сразу два участка?</summary><p>Переменная хранит число под именем pauseMs. Обе команды delay читают одно и то же значение. Пока выполняется первая пауза, свет горит. Во время второй он погашен.</p></details>
    </div>`;
  const slider=root.querySelector('input');
  function draw(){
    const ms=Number(slider.value),period=2*ms;
    root.querySelector('output').textContent=ms+' мс';
    root.querySelector('.practice-code b').textContent=ms;
    slider.setAttribute('aria-valuetext',ms+' миллисекунд');
    root.querySelector('.rhythm-traces svg:last-of-type path').setAttribute('d',rhythmPath(ms));
    const reading=root.querySelector('.practice-reading');
    reading.classList.toggle('matched',period===500);
    reading.textContent=`${ms} мс света + ${ms} мс темноты = ${period} мс на цикл. `+
      (period===500?'Саша · Совпало! Теперь задай это значение в скетче на верстаке.':
        period>500?'Саша · Вспышки идут слишком редко. Уложи два полных цикла в секунду.':'Саша · Слишком быстро. Растяни два цикла на всю секунду.');
  }
  slider.oninput=draw;
  slider.onchange=()=>{
    if(Number(slider.value)===250)remember('Ритм','При pauseMs = 250 свет и пауза длятся по 250 мс. Полный цикл занимает 500 мс, за секунду проходят два цикла.');
    root.querySelector('.practice-reading').scrollIntoView({block:'nearest'});
  };
  draw();
}

export function mountButton(root,remember){
  root.innerHTML=`
    <div class="practice-label"><span>Проверка кнопки</span><span>Вход D2</span></div>
    <div class="button-scene">
      <button type="button" class="probe-button" aria-pressed="false"><i aria-hidden="true"></i><span>Нажать кнопку</span></button>
      <div class="practice-code">
        <code>pinMode(2, INPUT_PULLUP);</code>
        <code>bool pressed = digitalRead(2) == LOW;</code>
        <code>if (pressed) {</code>
        <code data-branch="if">  digitalWrite(ledPin, LOW);</code>
        <code>} else {</code>
        <code data-branch="else">  digitalWrite(ledPin, LOW);</code>
        <code>}</code>
      </div>
      <div class="practice-reading" role="status"></div>
      <details class="practice-help"><summary>Почему нажатие даёт LOW?</summary><p>В режиме INPUT_PULLUP внутренний резистор удерживает вход на высоком уровне. Нажатая кнопка соединяет D2 с GND. Программа сравнивает прочитанный уровень с LOW и записывает результат в pressed.</p></details>
    </div>`;
  const button=root.querySelector('.probe-button');
  function show(pressed){
    button.setAttribute('aria-pressed',String(pressed));
    button.querySelector('span').textContent=pressed?'Отпустить кнопку':'Нажать кнопку';
    for(const line of root.querySelectorAll('[data-branch]'))line.classList.toggle('executed',line.dataset.branch===(pressed?'if':'else'));
    root.querySelector('.practice-reading').textContent=pressed?
      'D2 = LOW, pressed = true. Ветка if сработала, но свет по-прежнему погашен. Какую команду нужно изменить?':
      'D2 = HIGH, pressed = false. Выполняется ветка else. Свет погашен. Посмотри, что изменится при нажатии.';
  }
  button.onclick=()=>{
    show(button.getAttribute('aria-pressed')!=='true');
    remember('Кнопка','Когда кнопка соединяет D2 с GND, вход становится LOW и выполняется ветка if. При отпускании вход возвращается к HIGH и работает else.');
    root.querySelector('.practice-reading').scrollIntoView({block:'nearest'});
  };
  show(false);
}
