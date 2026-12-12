import {portBConfig} from 'avr8js';
import {isPort,lessons} from './lessons.js';

export const hex = n => '0x' + n.toString(16).toUpperCase().padStart(2, '0');
export const near = (a,b) => Math.abs(a-b) <= 23;

export function registers(board) {
  return {ddr:board.cpu.data[portBConfig.DDR], port:board.cpu.data[portBConfig.PORT]};
}

// Keep a sliding window of the real AVR output edges. A frame ends only at
// the next rising edge, so a stopped program cannot pass by staying dark.
export function readFrame(changes) {
  const pulses = [];
  let frame = null, complete = changes.length < 50;
  for (let i=0; i+2<changes.length; i++) {
    const [rise,fall,next] = changes.slice(i,i+3);
    if (!rise.value || fall.value || !next.value) continue;
    const on = Math.round(1000 * (fall.time-rise.time));
    const off = Math.round(1000 * (next.time-fall.time));
    pulses.push({on,off});
    if (off >= 900) {
      // Ignore a potentially incomplete first group in a full ring buffer.
      if (complete) frame = {pulses:pulses.slice(), end:next.time};
      complete = true;
      pulses.length = 0;
    }
  }
  return frame;
}

function verdict(text, ok=false, details='') {
  return {text, ok, details};
}

export function inspectSignal({board, index, pin, time}) {
  const changes = board.transitions;
  const output = board.outputs[pin];
  const active = board.outputs.findIndex((o, n) => n !== pin && o.edges >= 2 && time-o.lastEdge < 1.5);
  if (isPort(index) && pin !== lessons[index].pin)
    return verdict('Провод сейчас на D'+pin+'. По заданию нужен D'+lessons[index].pin+'.');
  if (output.level === null) {
    if (time < 0.6) return verdict('Плата запущена. Наблюдай за индикатором L и внешним светодиодом.');
    if (active >= 0) {
      const wrongBit = active >= 8 ? ' (PB' + (active-8) + ')' : '';
      return {...verdict('Сигнал идёт на D' + active + wrongBit + '. Внешний светодиод на D' + pin +
        ' (PB' + (pin-8) + '). Сравни номер в программе с проводом.'), observed:true};
    }
    return verdict('D' + pin + ' работает как вход. Проверь номер контакта и режим OUTPUT в setup().');
  }
  if (isPort(index)) {
    if (lessons[index].key==='mask' && (registers(board).ddr & 63)!==1)
      return verdict('Проверь DDRB. Среди выходов D8–D13 нужен только PB0. Сколько единиц в маске?');
    if (board.outputs[13].edges > 0 || board.outputs[13].level === true)
      return verdict('Встроенный индикатор L тоже включался. Импульсы нужны только на внешнем светодиоде.');
    if (changes.length >= 5 && time-changes.at(-1).time < 0.54) {
      const last = changes.slice(-5);
      const measured = last.slice(1).map((edge,i) => Math.round(1000*(edge.time-last[i].time)));
      if (measured.every(v => near(v,500))) {
        const bit = pin-8;
        return verdict('Мигает только внешний светодиод. На D' + pin + ' это бит ' + bit +
          '. Направление остаётся постоянным, уровень меняется.', true, 'D'+pin+' · PB'+bit+' · '+measured.join(' / ')+' мс');
      }
      return verdict('Контакт работает. Верни по 500 мс для света и паузы. Сейчас интервалы составляют ' + measured.join(' / ') + ' мс.');
    }
  } else {
    const frame = readFrame(changes);
    if (frame && time-frame.end <= 6.4 && time-changes.at(-1).time < 1.6) {
      const {pulses} = frame;
      const count = pulses.length;
      const info = 'Вспышки, мс — ' + pulses.map(p=>p.on).join(', ') +
        '. Паузы, мс — ' + pulses.map(p=>p.off).join(', ') + '.';
      if (index === 0 && count !== 3)
        return verdict('Вспышек в серии — ' + count + '. Нужно 3. При каких значениях i выполняется тело цикла?',false,info);
      if (index === 2 && (count < 3 || count > 6))
        return verdict('В серии должно быть от 3 до 6 вспышек. Сейчас их ' + count + '.',false,info);
      if (pulses.some(p=>!near(p.on,200) && !(index === 2 && near(p.on,600))))
        return verdict('Проверь время включения. ' + info,false,info);
      if (pulses.some((p,i)=>!near(p.off,i === count-1 ? 1200 : 200)))
        return verdict('Между вспышками нужна пауза 200 мс, после серии — 1200 мс. ' + info,false,info);
      if (index === 0)
        return verdict('Три вспышки по 200 мс. Последняя пауза длится 1200 мс. Какие две команды дали эту паузу?',true,info);
      if (count === 3 && [200,600,200].every((v,i)=>near(pulses[i].on,v)))
        return verdict('Это ритм примера. Придумай свой — поменяй длительность вспышки или добавь ещё один вызов flash в loop.', false, info);
      return {...verdict('Плата передала пароль. Нажми «Передать соседу», чтобы скрыть код и показать только свет.',true,info), pulses};
    }
  }
  const elapsed = time - (changes.at(-1)?.time || 0);
  if (elapsed > 1.65) return verdict('Светодиод долго ' + (board.led?'горит':'не горит') + '. Проверь обе команды digitalWrite и паузы в loop().');
  if (time > 6.6) return verdict('Нет подходящей серии. Проверь длительности вспышек и паузу в конце цикла.');
  const text = isPort(index) ? 'Проследи за битом ' + (pin-8) + ' в DDRB и PORTB в момент вспышки и в паузе.' :
    'Наблюдай за светодиодом. Серия закончится, когда после длинной паузы начнётся новая вспышка.';
  return {...verdict(text),waiting:true};
}
