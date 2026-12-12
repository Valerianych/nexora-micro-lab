import {bindWire} from './wire.js?v=20261212-1';
import trials from './trials.js';

const one = selector => document.querySelector(selector);
const body = document.body;
const ports = [...document.querySelectorAll('.ports button')];
const answers = [...document.querySelectorAll('[data-reason]')];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const compact = matchMedia('(max-width:760px), (max-width:1100px) and (max-height:520px)');
const pinInput = one('#pin-number');
const result = one('#result');
const probes = new Set();
const wire = bindWire(connect);
let history, timer, running;

function light(record) {
  running = record;
  clearInterval(timer);
  body.classList.toggle('lit', Boolean(record?.pass || record?.steady));
  if (record?.pass && !reduced.matches) {
    timer = setInterval(() => body.classList.toggle('lit'), record.durations[0]);
  }
}

function write(selector, value) {
  one(selector).textContent = value;
}

function feedback(message = '', info = false) {
  write('#feedback', message);
  one('#feedback').hidden = !message;
  one('#feedback').classList.toggle('info', info);
  if (message && compact.matches) one('#feedback').scrollIntoView({block:'nearest'});
}

function headline(title, copy, question) {
  write('#headline', title);
  write('#description', copy);
  write('#question', question);
}

function showStage(key, label, progress, location) {
  body.dataset.stage = key;
  write('#stage', label);
  write('#number', progress + ' из 3');
  write('#status', location);
  body.classList.remove('bench-ok', 'comparing', 'tested');
  for (const selector of ['#diagnose','#clue','#move','#edit','#review']) one(selector).hidden = true;
  feedback();
  const action = {connect:'Подключить провод к ', probe:'Измерить сигнал на ', repair:'Выбрать в коде ', finish:''}[key];
  for (const port of ports) {
    const power = port.dataset.pin === '5v';
    port.disabled = key === 'finish' || (key === 'repair' && power);
    port.setAttribute('aria-pressed', 'false');
    port.removeAttribute('data-measured');
    port.classList.toggle('suggested', key === 'probe' && !power);
    port.setAttribute('aria-label', (port.disabled ? '' : action) + port.querySelector('b').textContent);
  }
}

function focusTop() {
  one('#headline').focus({preventScroll:true});
  window.scrollTo(0, 0);
}

function plot(top, bottom = null) {
  one('.scope').classList.toggle('dual', Boolean(bottom));
  one('.second').hidden = !bottom;
  write('#trace-label', top.name);
  write('#reading', top.note);
  one('#trace').setAttribute('d', top.path || '');
  if (bottom) {
    write('#second-label', bottom.name);
    write('#second-reading', bottom.note);
    one('#second-trace').setAttribute('d', bottom.path || '');
  }
}

function ledChart(record) {
  const note = record?.pass ? 'Мигает раз в секунду' : record?.steady ? 'Горит постоянно' : 'Не горит';
  return {name:'Маяк', path:record?.trace || 'M0 26H300', note};
}

function voltageChart(pin, record = trials.initial.d12) {
  const name = pin === '5V' ? 'Питание' : 'D' + pin;
  const {volts, path} = record.readings[pin];
  const note = volts.length > 1 ? 'Импульсы · ' + volts.join(' ↔ ') + ' В'
    : volts.length ? volts[0] + ' В' : 'Нет сигнала';
  return {name, note, path};
}

function hint(open) {
  history.hint ||= open;
  one('#explain').hidden = !open;
  one('#hint').setAttribute('aria-expanded', String(open));
  write('#hint', open ? 'Скрыть подсказку' : 'Что такое ledPin?');
}

function connect(port) {
  if (body.dataset.stage !== 'connect') return;
  const record = port ? trials.initial[port.dataset.pin] : null;
  const success = Boolean(record?.pass);
  if (port) history.pins.push(port.querySelector('b').textContent);
  for (const item of ports) item.setAttribute('aria-pressed', String(port === item));
  hint(false);
  one('#clue').hidden = success;
  one('#move').hidden = !success;
  body.classList.toggle('bench-ok', success);
  if (!record) {
    headline('Маяк погас', 'Красный провод выпал. В коде указан номер контакта, куда его нужно вернуть.', 'Нажми на нужный контакт');
  } else if (success) {
    headline('Есть свет!', 'На D13 маяк мигает. На крыше D13 занят, поэтому Мая переставит провод на D12.', 'Маяк подключён к D13');
  } else if (record.steady) {
    headline('Свет не мигает', 'На 5V всегда есть питание. Для мигания нужен контакт, которым управляет программа.', 'Нажми на контакт из кода');
  } else {
    headline('Пока темно', 'На D12 нет сигнала. Посмотри на число после ledPin и найди такой же номер на плате.', 'Попробуй другой контакт');
  }
  wire(port, false);
  light(record);
  plot(ledChart(record));
  if (success && compact.matches) one('#move').scrollIntoView({block:'nearest'});
}

function reset() {
  history = {pins:[], answers:0, runs:0, hint:false};
  probes.clear();
  for (const answer of answers) answer.classList.remove('tried');
  pinInput.value = '13';
  pinInput.removeAttribute('aria-invalid');
  showStage('connect', 'Подключение', 1, '08:42 · Мастерская');
  connect(null);
  focusTop();
}

function transfer() {
  showStage('probe', 'Диагностика', 2, '08:45 · Мая на связи');
  headline('Снова темно', 'На крыше провод подключили к D12. Проверь, на каком контакте есть сигнал для мигания.', 'Нажми по очереди на D12 и D13');
  wire(one('[data-pin=d12]'), true);
  light(trials.initial.d12);
  plot({name:'Сигнал', note:'Ждём замера'});
  focusTop();
}

function measure(port) {
  const pin = port.dataset.pin === '5v' ? '5V' : port.dataset.pin.slice(1);
  probes.add(pin);
  port.dataset.measured = 'true';
  port.classList.remove('suggested');
  for (const item of ports) item.setAttribute('aria-pressed', String(item === port));
  if (probes.has('12') && probes.has('13')) {
    for (const item of ports) item.disabled = true;
    body.classList.add('comparing');
    plot(voltageChart('13'), voltageChart('12'));
    headline('Почему темно?', 'Провод маяка закреплён на D12. Сравни два замера и объясни Мае, что случилось.', 'Результаты замеров');
    one('#diagnose').hidden = false;
    focusTop();
    return;
  }
  plot(voltageChart(pin));
  const next = probes.has('12') ? 'D13' : probes.has('13') ? 'D12' : 'D12 и D13';
  write('#question', 'Теперь нажми на ' + next);
}

function diagnose(answer) {
  history.answers++;
  if (answer.dataset.reason !== 'signal') {
    answer.classList.add('tried');
    if (answer.dataset.reason === 'power') {
      feedback('На D13 есть импульсы, значит, плата работает. К какому контакту подключён маяк?');
    } else {
      feedback('При постоянных 5 В маяк горел бы без перерыва. Проверь, где есть импульсы.');
    }
    return;
  }
  showStage('repair', 'Ремонт', 3, '08:46 · Серверная');
  headline('Исправь код', 'Нажми на контакт с проводом. Его номер появится в коде. Затем нажми «Запустить».', 'Какой номер поставить в коде?');
  one('#edit').hidden = false;
  setProgramPin();
  plot(voltageChart('13'), ledChart(trials.initial.d12));
  focusTop();
}

function setProgramPin(port) {
  if (port) pinInput.value = port.dataset.pin.slice(1);
  pinInput.removeAttribute('aria-invalid');
  body.classList.remove('tested');
  for (const button of ports) {
    button.setAttribute('aria-pressed', String(button.dataset.pin === 'd' + pinInput.value.trim()));
  }
  feedback();
  if (port) {
    write('#question', 'В коде выбран D' + pinInput.value);
    if (compact.matches) one('#edit').scrollIntoView({block:'nearest'});
  } else {
    write('#question', 'Какой номер поставить в коде?');
  }
}

function run(event) {
  event.preventDefault();
  const raw = pinInput.value.trim();
  if (!/^(?:[0-9]|1[0-3])$/.test(raw)) {
    pinInput.setAttribute('aria-invalid', 'true');
    feedback('Впиши число от 0 до 13 без буквы D или нажми на контакт на плате.');
    pinInput.select();
    return;
  }
  pinInput.blur();
  history.runs++;
  const record = trials.cases[Number(raw)];
  light(record);
  if (!record.pass) {
    body.classList.add('tested');
    plot(voltageChart(String(record.output), record), ledChart(record));
    write('#question', 'Маяк не горит');
    feedback('Сигнал идёт на D' + record.output + ', а провод на D12. Нажми на D12 и запусти ещё раз.');
    return;
  }
  showStage('finish', 'Готово', 3, '08:47 · На крыше');
  headline('Маяк ожил!', 'Провод и сигнал теперь на D12. Маяк мигает раз в секунду.', 'Сигнал дошёл до маяка');
  one('#review').hidden = false;
  plot(voltageChart('12', record), ledChart(record));
  write('#connections', history.pins.join(' → ') + (history.hint ? '. Открывали подсказку.' : '. Без подсказки.'));
  write('#reason', 'Импульсы шли на D13, а маяк был на D12. ' +
    (history.answers === 1 ? 'Верно с первой попытки.' : 'Попыток до верного объяснения — ' + history.answers + '.'));
  write('#change', 'Значение ledPin изменилось с 13 на 12. ' +
    (history.runs === 1 ? 'Маяк заработал с первого запуска.' : 'Запусков программы — ' + history.runs + '.'));
  focusTop();
}

function download() {
  const code = trials.program.replace('int ledPin = 13;', 'int ledPin = 12;');
  const url = URL.createObjectURL(new Blob([code + '\n'], {type:'text/plain;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Nexora_Beacon_D12.ino';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

for (const port of ports) {
  port.onclick = () => {
    switch (body.dataset.stage) {
      case 'connect': connect(port); break;
      case 'probe': measure(port); break;
      case 'repair': setProgramPin(port); break;
    }
  };
}
for (const answer of answers) answer.onclick = () => diagnose(answer);
one('#hint').onclick = () => hint(one('#explain').hidden);
one('#move').onclick = transfer;
one('#edit').onsubmit = run;
pinInput.oninput = () => setProgramPin();
pinInput.onfocus = () => pinInput.select();
one('#review').onclick = () => result.showModal();
one('#again').onclick = () => { result.close(); reset(); };
one('#download').onclick = download;
one('.restart').onclick = reset;
document.addEventListener('keydown', event => { if (event.key === 'Escape') hint(false); });
reduced.addEventListener('change', () => light(running));
reset();
