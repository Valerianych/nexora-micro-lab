import {Emulator} from '../engine.js';
import {compilerDiagnostics} from '../arduino-language.js';
import {lessons, connections, isPort} from './lessons.js';
import {inspectSignal, registers, hex} from './signals.js';
import {compile, cached} from './compiler.js';
import {createEditor} from './editor.js';
import {byId as $, render, moveWire, selectPanel} from './view.js';
import {loadBook, saveBook, download} from './notebook.js';
import {openDialog, journal, passScreen, hardware} from './dialogs.js';

const book = loadBook();
const navigation = [...document.querySelectorAll('nav button')];
const editor = createEditor($('editor'),edit,run);
const tickRate = 16000000;
let index=0, sim, cancel, frame, paused=false, built=[], lastLamp=false, sampleHigh, sampleLow, password;
const entry = () => book[index];

function feedback(title,message,kind='ready') {
  if ($('status').textContent !== title) $('status').textContent = title;
  $('status').dataset.kind=kind;
  if ($('message').textContent !== message) $('message').textContent=message;
}
function stop(clear=true) {
  cancel?.abort();
  cancel=null;
  cancelAnimationFrame(frame);
  sim=null;
  paused=false;
  $('assembly').classList.toggle('current-frozen',!clear);
  $('run').classList.remove('active');
  $('run').textContent='Запустить';
  $('pause').disabled=true;
  $('pause').textContent='Пауза';
  if (!clear) return;
  password=null;
  $('next').hidden=true;
  $('memory').textContent='Эмулятор ATmega328P · 16 МГц';
  render(null,entry().pin);
}
function edit(code) {
  entry().code=code;
  stop();
  const saved=saveBook(book);
  feedback('Изменения в скетче',saved?'Запусти код и сравни результат с прошлым опытом.':'В браузере недоступно сохранение. Скачай скетч перед выходом.');
}
function select(indexToLoad) {
  index=indexToLoad;
  const lesson=lessons[index];
  document.body.dataset.lesson=lesson.key;
  stop();
  $('title').textContent=lesson.title;
  $('subject').textContent=lesson.subject;
  $('task').textContent=lesson.task;
  $('file-name').textContent=['signal.ino','port.ino','password.ino','mask.ino'][index];
  $('next').textContent=['К исследованию порта B →','Управлять через регистры →','Передать соседу →','Придумать пароль →'][index];
  $('alternate').hidden=!isPort(index);
  $('alternate').textContent=index===1?'Опыт с маской →':'← Опыт с D12';
  navigation.forEach((button,i)=>{
    if (i===index || (index===3 && i===1)) button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
    button.classList.toggle('completed',!!book[i].last?.ok);
  });
  editor.load(entry().code);
  moveWire(entry().pin);
  selectPanel(isPort(index));
  feedback('Готово к запуску',entry().code===lesson.code && entry().pin===lesson.pin ? lesson.start : 'Черновик восстановлен. Запусти его, чтобы проверить сигнал.');
}
function navigate(i) {
  location.hash=lessons[i].key;
  window.scrollTo(0,0);
}
function fromHash() {
  select(Math.max(0,lessons.findIndex(l=>l.key===location.hash.slice(1))));
}

function track({time,led13}) {
  if (!sim) return;
  if (lastLamp!==led13) {
    built.push({time,value:led13});
    if (built.length>50) built.shift();
    lastLamp=led13;
  }
  const bytes=registers(sim);
  if ((bytes.ddr & bytes.port & 0x3f)!==0) sampleHigh=bytes;
  else if (sampleHigh) sampleLow=bytes;
}

function readout(sample) {
  return 'DDRB '+hex(sample.ddr)+', PORTB '+hex(sample.port);
}
function observe(time) {
  const {pin,code}=entry();
  render(sim,pin,time,built);
  const check=inspectSignal({board:sim,index,pin,time});
  const firstWait = !check.ok && time<1.6 && !check.observed;
  feedback(check.ok?'Сигнал принят':firstWait?'Программа работает':'Наблюдение',check.text,check.ok?'pass':'ready');
  $('next').hidden=!check.ok;
  password=check.pulses;
  if (firstWait || check.waiting) return;
  const bits = isPort(index) && sampleHigh && sampleLow ?
    'При высоком уровне ' + readout(sampleHigh) + '. При низком ' + readout(sampleLow) + '.' : '';
  const row=entry();
  if (row.last?.code===code && row.last.pin===pin && row.last.text===check.text && row.last.bits===bits && row.last.details===check.details) return;
  row.last={pin,code,text:check.text,ok:check.ok,details:check.details,bits};
  row.first ||= row.last;
  saveBook(book);
  if (check.ok) navigation[index===3?1:index].classList.add('completed');
}

function animate() {
  let prev=performance.now(), lastPaint=-Infinity;
  function step(now) {
    if (!sim || paused) return;
    const delta=Math.min(32,Math.max(1,now-prev));
    prev=now;
    const time=sim.advance(Math.round(delta*tickRate/1000))/tickRate;
    if (sim.fault) {
      feedback('Проверь схему',sim.fault,'error');
      stop();
      return;
    }
    if (time-lastPaint>=.045) { observe(time); lastPaint=time; }
    frame=requestAnimationFrame(step);
  }
  frame=requestAnimationFrame(step);
}

async function run() {
  stop();
  if (matchMedia('(max-width:900px)').matches) {
    document.activeElement?.blur();
    document.querySelector('.bench').scrollIntoView({block:'start'});
  }
  const {code,pin}=entry();
  const controller=cancel=new AbortController();
  $('run').classList.add('active');
  $('run').textContent='Стоп';
  feedback('Сборка C++',cached(code)?'Загружаем программу в микроконтроллер.':'При первой сборке изменённого кода браузер загрузит компилятор Arduino. Это может занять минуту.');
  try {
    const {hex:firmware,flashBytes}=await compile(code,controller.signal);
    if (controller.signal.aborted) return;
    built=[]; lastLamp=false; sampleHigh=null; sampleLow=null;
    sim=new Emulator(firmware,connections(pin),{onChange:track});
    $('memory').textContent='ATmega328P · 16 МГц · Скетч во Flash — '+flashBytes+' Б';
    $('pause').disabled=false;
    animate();
  } catch (error) {
    if (controller.signal.aborted) return;
    stop();
    const diagnostic=compilerDiagnostics(code,error.message)[0];
    if (diagnostic) {
      editor.point(diagnostic.from,diagnostic.to);
      const line=code.slice(0,diagnostic.from).split('\n').length;
      feedback('Ошибка в строке '+line,diagnostic.message,'error');
    } else {
      feedback('Ошибка сборки',error.message.slice(0,250),'error');
    }
  }
}

$('run').onclick=()=>{
  if (!cancel) {run(); return;}
  stop(false);
  feedback('Программа остановлена','Показан последний кадр. Можешь изменить программу или запустить её ещё раз.');
};
$('pause').onclick=()=>{
  if (!sim) return;
  paused=!paused;
  $('assembly').classList.toggle('current-frozen',paused);
  $('pause').textContent=paused?'Продолжить':'Пауза';
  if (paused) {
    cancelAnimationFrame(frame);
    observe(sim.cpu.cycles/tickRate);
    $('status').textContent='Стоп-кадр';
  } else animate();
};
$('alternate').onclick=()=>navigate(index===1?3:1);
$('next').onclick=()=>{
  if (index!==2) navigate(index===1?3:index===3?2:1);
  else if (password) {
    if (!paused && sim) $('pause').click();
    passScreen(password);
  }
};
$('reset').onclick=()=>{
  if (entry().code!==lessons[index].code && !confirm('Вернуть исходную схему и скетч? Текущие правки этого опыта заменятся. Записи в журнале сохранятся.')) return;
  const {code,pin}=lessons[index];
  Object.assign(entry(),{code,pin});
  saveBook(book);
  select(index);
};
$('save').onclick=()=>download($('file-name').textContent,entry().code+'\n');
$('hardware').onclick=()=>hardware(entry().pin,$('file-name').textContent,entry().code);
$('open-journal').onclick=()=>journal(book);
$('help').onclick=()=>{
  const lesson=lessons[index];
  openDialog(lesson.title,'<p></p><button class="main-action">Вернуться к опыту</button>');
  $('content').querySelector('p').textContent=lesson.hint;
  $('content').querySelector('button').onclick=()=>$('modal').close();
};
for (const button of document.querySelectorAll('[data-pin]')) {
  button.onclick=()=>{
    const pin=Number(button.dataset.pin);
    if (pin===entry().pin) return;
    entry().pin=pin;
    stop();
    moveWire(pin);
    saveBook(book);
    feedback('Провод на D'+pin,'Код остался прежним. Предскажи, что изменится, и запусти скетч ещё раз.');
  };
}
navigation.forEach((button,i)=>{button.onclick=()=>navigate(i);});
window.addEventListener('hashchange',fromHash);
fromHash();
$('run').disabled=false;
