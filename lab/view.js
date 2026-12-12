import '@wokwi/elements/dist/esm/arduino-uno-element.js';
import {tracePath} from '../signal-diagnostics.js';
import {wireFlow} from '../wire-flow.js';
import {hex, registers} from './signals.js';

export const byId = id => document.getElementById(id);
const uno = byId('uno');
const assembly = byId('assembly');
const axis = [...document.querySelectorAll('.axis span')];
const pins = [...document.querySelectorAll('[data-pin]')];
const label = byId('wire-label');
const board = byId('canvas');
const resize = () => assembly.style.setProperty('--scale',Math.min(board.clientWidth/630,board.clientHeight/340));
new ResizeObserver(resize).observe(board);
resize();

export function moveWire(pin) {
  const x = 23 + uno.pinInfo.find(item => item.name === String(pin)).x * 1.28;
  byId('wire-path').setAttribute('d','M'+x+' 68 V52 Q'+x+' 38 '+(x+17)+' 38 H343 C369 38 354 60 390 60 H411');
  byId('lab-current').replaceChildren(wireFlow(byId('wire-path')),wireFlow(byId('return-path'),-1));
  byId('anode-current').replaceChildren(wireFlow(byId('anode-path')));
  label.setAttribute('x',x);
  label.textContent = 'D' + pin;
  byId('led-name').textContent = 'LED · D' + pin;
  for (const button of pins) {
    button.setAttribute('aria-pressed',String(+button.dataset.pin === pin));
    button.title = 'Перенести внешний светодиод на D' + button.dataset.pin;
  }
}

export function selectPanel(bits) {
  byId('bits').hidden = !bits;
  byId('scope').hidden = bits;
  byId('scope-tab').setAttribute('aria-pressed',String(!bits));
  byId('bits-tab').setAttribute('aria-pressed',String(bits));
}
byId('scope-tab').onclick = () => selectPanel(false);
byId('bits-tab').onclick = () => selectPanel(true);

function row(id, name) {
  const tr = byId(id);
  const title = document.createElement('th');
  title.textContent = name;
  tr.append(title);
  return Array.from({length:9},() => tr.insertCell());
}
const direction = row('ddr','DDRB');
const data = row('port','PORTB');
function showByte(cells,value,index) {
  for (let i=0;i<8;i++) {
    const bit = (value >> (7-i)) & 1;
    cells[i].classList.toggle('hot', !!bit);
    cells[i].classList.toggle('focus', 7-i === index);
    cells[i].textContent = value == null ? '·' : bit;
  }
  cells[8].textContent = value == null ? '—' : hex(value);
}

let lastBits;
export function render(sim, pin, time=0, built=[]) {
  const led = !!sim?.led;
  const light = sim?.outputs[13].level === true;
  uno.ledPower = !!sim;
  uno.led13 = light;
  assembly.classList.toggle('builtin', light);
  assembly.classList.toggle('lit', led);
  byId('clock').textContent = time.toFixed(2).replace('.',',') + ' с';
  byId('led-path').setAttribute('d',sim ? tracePath(sim.transitions,time,led) : '');
  byId('built-path').setAttribute('d',sim ? tracePath(built,time,light) : '');
  axis.forEach((s,i) => { s.textContent = (Math.max(0,time-3) + i).toFixed(time>3?1:0).replace('.',',')+' с'; });
  const {ddr, port} = sim ? registers(sim) : {};
  const key = [pin,ddr,port].join();
  if (key === lastBits) return;
  lastBits = key;
  const bit = pin-8;
  showByte(direction,ddr,bit);
  showByte(data,port,bit);
  const output = ddr & (1<<bit);
  const high = port & (1<<bit);
  const state = output ? 'выход · ' + (high?'HIGH':'LOW') : high ? 'вход с подтяжкой' : 'вход';
  byId('reading').textContent = 'D' + pin + ' = PB' + bit + ' · ' + (sim ? state : 'DDRB задаёт направление, PORTB — уровень выхода.');
}
