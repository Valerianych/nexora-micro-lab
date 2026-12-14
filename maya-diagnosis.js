import {analyzeSketch,maskText} from './arduino-language.js';
import {analyzeSiren} from './case-two.js';
import {missions} from './lessons.js';
import {signalHintRange} from './signal-diagnostics.js';
import {pinLabel} from './circuit-labels.js';

// These are explanations of small, recognisable pieces of the teaching sketches.
// A prediction never grades a solution. Only the emulator can measure the LED.
const ms=n=>n+' мс';
const flashes=n=>n+' '+(n%10===1&&n%100!==11?'вспышка':n%10>=2&&n%10<=4&&!(n%100>=12&&n%100<=14)?'вспышки':'вспышек');
const bounds=match=>match?.indices?{from:match.indices[0][0],to:match.indices[0][1]}:match;
const group=(match,i)=>({from:match.indices[i][0],to:match.indices[i][1]});
const numList=/\bdurations\s*\[\s*(?:3)?\s*\]\s*=\s*\{\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\}/d;

// Evaluate just a bounded, single counter. Refuse an unfamiliar update or
// control flow, even if a stray "i < 2" happens to appear elsewhere.
function countLoop(code){
  const loops=[...code.matchAll(/\bfor\s*\(/g)];
  if(loops.length!==1)return;
  const m=/\bfor\s*\(\s*(?:int\s+)?([a-zA-Z_]\w*)\s*=\s*(\d+)\s*;\s*(\1\s*([<>]=?)\s*(\d+))\s*;\s*(\1\s*(?:\+\+|--)|(?:\+\+|--)\s*\1|\1\s*[+-]=\s*(\d+))\s*\)\s*(;|\{([^{}]*)\})/d.exec(code);
  if(!m)return;
  if(m[8]===';')return {empty:group(m,8)};
  const [,variable,initial,,op,bound,update,step='1',,body]=m;
  if(/=|\b(?:if|continue|break|return|while)\b|\+\+|--/.test(body))return;
  const begin=Number(initial),stride=Number(step)*(update.includes('-')?-1:1);
  if(Math.max(begin,Number(bound),Math.abs(stride))>32767)return;
  const direction=op.startsWith('<')?1:-1;
  const distance=(Number(bound)-begin)*direction+(op.endsWith('=')?1:0);
  if(distance>0&&stride*direction<=0)return {stuck:group(m,6),body,variable,stride};
  const count=distance<=0?0:Math.ceil(distance/Math.abs(stride));
  const stop=begin+count*stride;
  if(stop>32767||stop< -32768)return;
  const test=i=>i+' '+op+' '+bound;
  const checks=Array.from({length:Math.min(count,4)},(_,j)=>test(begin+j*stride));
  const condition=group(m,3);
  return {count,body,condition,variable,checks,exit:test(stop),begin,stride};
}

function loopFault(loop,report,measured){
  if(loop?.stuck&&!measured)return report(loop.stuck,'Цикл не доходит до паузы',
    loop.stride?'Счётчик движется в другую сторону.':'Значение '+loop.variable+' не меняется.',
    'Условие истинно при входе в цикл. После каждого шага оно остаётся истинным, и до длинной паузы программа не доходит. Сравни направление шага со знаком сравнения.');
  if(loop?.empty)return report(loop.empty,'Пустой цикл','После for стоит лишняя точка с запятой.',
    'Цикл повторяет пустую команду. Блок в фигурных скобках выполняется один раз, уже после выхода из цикла.');
  if(!loop||loop.count===3||measured&&measured.count!==loop.count)return;
  const {count,condition,variable,checks,exit,begin,stride}=loop;
  const values=checks.map((_,j)=>variable+' = '+(begin+j*stride)).join(count===2?' и ':', ')+(count>4?'…':'');
  const cause=count?'При '+values+' цикл даёт по одной вспышке. ':'До первой вспышки дело не доходит. ';
  const fix=count<3?'Для третьей вспышки условие должно быть истинным и при '+variable+' = '+(begin+stride*2)+'.':
    'После третьей вспышки условие уже должно стать ложным. Проверь границу и шаг счётчика.';
  return report(condition,'Сбой в условии for',flashes(count)+' вместо 3. Цикл '+(count<3?'заканчивается раньше времени.':'повторяется лишний раз.'),
    cause+'Условие '+exit+' ложно, поэтому цикл заканчивается. '+fix,
    {actual:flashes(count),expected:flashes(3),checks,exit,truncated:count>checks.length,measured:!!measured});
}

function seriesFault(m,code,measured,report){
  const target=missions[m].pattern.map(s=>Math.round(s*1000));
  const loop=countLoop(code);
  const writes=[...code.matchAll(/\bdigitalWrite\s*\(\s*ledPin\s*,\s*(HIGH|LOW)\s*\)/dg)];
  const delays=[...code.matchAll(/\bdelay\s*\(\s*(\d+|durations\s*\[\s*i\s*\]|duration)\s*\)/dg)];
  const list=numList.exec(code);
  const blink=[...code.matchAll(/\bblink\s*\(\s*(\d+)\s*\)/dg)];
  const singleFlash=(writes.length===2||m===7&&writes.length===3&&writes[2][1]==='LOW')&&writes[0][1]==='HIGH'&&writes[1][1]==='LOW';
  const loopPulse=loop?.body&&singleFlash&&loop.body.includes(writes[0][0])&&loop.body.includes(writes[1][0]);
  const countMismatch=measured&&measured.count!==target.length/2;
  if((m===4||m===7)&&list&&loop?.variable==='i'&&loop.count>0&&/\bdurations\s*\[\s*i\s*\]/.test(loop.body)){
    const end=loop.begin+(loop.count-1)*loop.stride;
    if(loop.begin>2||end>2||end<0)return report(loop.condition,'Выход за границу массива',
      'Цикл обращается к durations['+(loop.begin>2?loop.begin:end)+'].',
      'В массиве три элемента с индексами 0, 1 и 2. Проверь первое и последнее значения i, с которыми выполняется тело цикла.');
  }
  if(loop?.empty||loopPulse||m===7&&loop?.body&&/\bblink\s*\(\s*durations/.test(loop.body)){
    const why=loopFault(loop,report,measured);
    if(why)return why;
  }
  if(countMismatch)return report(null,'Другая длина серии',flashes(measured.count)+' вместо '+target.length/2+'.',
    'Я посчитала включения LED между длинными паузами. Проверь, сколько раз за серию выполняется команда включения и где начинается длинная пауза.',
    {actual:flashes(measured.count),expected:flashes(target.length/2),measured:true,target:'trace'});
  const diff=(i,predicted)=>{
    const actual=measured?measured.durations[i]*1000:predicted;
    if(!Number.isFinite(actual)||Math.abs(actual-target[i])<25)return;
    const label=i===target.length-1?'Пауза между сериями':(i%2?'Пауза после вспышки № ':'Вспышка № ')+(Math.floor(i/2)+1);
    return {title:label,text:label+' длится '+ms(Math.round(actual))+' вместо '+ms(target[i])+'.',
      data:{actual:ms(Math.round(actual)),expected:ms(target[i]),measured:!!measured},agrees:!measured||Math.abs(actual-predicted)<25};
  };
  const last=target.length-1;
  for(let i=0;i<=last;i++){
    const j=Math.floor(i/2);
    let at,why,predicted;
    if(i===last){
      if(delays.length===3&&singleFlash){
        const pause=Number(delays[1][1]),extra=Number(delays[2][1]);
        predicted=pause+extra;
        if(Number.isFinite(predicted)){
          at=pause===target[1]?delays[2]:delays[1];
          why='После последней вспышки складываются две паузы. Внутри повторения уже есть '+ms(pause)+', а снаружи добавляется ещё '+ms(extra)+'. Проверь их сумму.';
        }
      }
    }else if(i%2){
      if(delays.length===3&&singleFlash){
        predicted=Number(delays[1][1]);
        at=delays[1];
        why='Эта пауза начинается сразу после LOW. Пока она идёт, светодиод погашен. Проверь время до следующего включения.';
      }
    }else if(m===3&&loopPulse&&delays.length===3&&loop.body.includes(delays[0][0])){
      predicted=Number(delays[0][1]);
      at=delays[0];
      why='Эта задержка стоит между HIGH и LOW. Она задаёт длительность каждой вспышки в цикле.';
    }else if((m===4||m===7)&&list&&/\b(?:delay|blink)\s*\(\s*durations\s*\[\s*i\s*\]\s*\)/.test(code)&&loop?.count===3&&loop.begin===0&&loop.stride===1){
      at=group(list,j+1);
      predicted=Number(list[j+1]);
      why='Для вспышки № '+(j+1)+' программа берёт durations['+j+']. Нумерация начинается с нуля. Проверь именно этот элемент массива.';
    }else if(m===5&&blink.length===2&&delays[0]?.[1]==='duration'&&singleFlash){
      at=blink[j];
      predicted=Number(at[1]);
      why='Вызов № '+(j+1)+' передаёт '+ms(predicted)+' в параметр duration. Внутри blink эта величина задаёт время от HIGH до LOW.';
    }
    const error=diff(i,predicted);
    if(error){
      if(at&&error.agrees)return report(at,error.title,error.text,why,error.data);
      return report(null,error.title,error.text,'Я сравнила этот участок нижней линии с заданием. Высокая ступенька длится от HIGH до LOW, низкая — от LOW до следующего HIGH.',{...error.data,target:'trace'});
    }
  }
}

function inputFault(m,code,report){
  if(m===2||m===7){
    const read=/\bpressed\s*=\s*digitalRead\s*\(\s*buttonPin\s*\)\s*==\s*(HIGH|LOW)/d.exec(code);
    const mode=/\bpinMode\s*\(\s*buttonPin\s*,\s*(INPUT|OUTPUT|INPUT_PULLUP)\s*\)/d.exec(code);
    if(mode&&mode[1]!=='INPUT_PULLUP')return report(mode,'Режим входа D2','Кнопке не хватает подтяжки к питанию.',
      'В этой схеме при нажатии D2 соединяется с GND. В режиме INPUT_PULLUP отпущенная кнопка даёт HIGH, а нажатая — LOW.');
    if(mode&&read?.[1]==='HIGH'&&/\bif\s*\(\s*(?:temperature\s*>=\s*35\s*(?:&&|\|\|)\s*)?pressed\s*\)/.test(code))return report(read,'Кнопка работает наоборот','При нажатии pressed становится false.',
      'Вход с подтяжкой даёт HIGH, пока кнопка отпущена. Нажатие соединяет D2 с GND, и digitalRead возвращает LOW. Проверь, с каким уровнем сравнивается результат.');
    const branches=/\bif\s*\(\s*pressed\s*\)\s*\{\s*digitalWrite\s*\(\s*ledPin\s*,\s*(HIGH|LOW)\s*\)\s*;\s*\}\s*else\s*\{\s*digitalWrite\s*\(\s*ledPin\s*,\s*(HIGH|LOW)\s*\)/d.exec(code);
    if(m===2&&read?.[1]==='LOW'&&branches){
      const on=branches[1]==='LOW';
      if(on||branches[2]==='HIGH')return report(group(branches,on?1:2),on?'Свет не включается':'Свет не гаснет',
        branches[1]===branches[2]?'В обеих ветках записано '+branches[1]+'. Кнопка не меняет свет.':'При нажатии на выход подаётся LOW.',
        on?'Когда кнопка нажата, на входе LOW и pressed истинно. Выполняется первая ветка. Сейчас она гасит светодиод. Какой уровень на выходе его зажжёт?':
          'При отпущенной кнопке выполняется else. В этой ветке HIGH оставляет светодиод включённым.');
    }
  }
  if(m===6){
    const limit=/\blimitC\s*=\s*(\d+)\s*;/d.exec(code);
    const condition=/\btemperature\s*(>=|>|==|<=|<)\s*limitC\b/d.exec(code);
    if(limit&&condition&&Number(limit[1])!==35){
      const value=Number(limit[1]);
      return report(group(limit,1),'Порог охлаждения','В limitC задано '+value+' °C. По заданию порог 35 °C.',
        condition[1]==='>='?(value>35?'При 35 °C проверка 35 >= '+value+' ложна. Охлаждение включится слишком поздно.':'При 34 °C условие уже истинно. Охлаждение включится раньше времени.'):'Проверь значение порога и сравнение на границе.',
        {actual:value+' °C',expected:'35 °C'});
    }
    if(condition&&condition[1]!=='>=')return report(condition,'Граница включения','Проверь сравнение с limitC.',
      'При 34 °C охлаждение выключено, при 35 °C уже включено и при 36 °C должно остаться включённым. Подставь эти три значения в своё условие.');
  }
  if(m===7){
    const and=/\btemperature\s*>=\s*35\s*(&&)\s*pressed\b/d.exec(code);
    if(and)return report(group(and,1),'Пропущена тревога','Оператор && требует сразу две причины.',
      'Представь, что уже 40 °C, а кнопка отпущена. Первая проверка даёт true, вторая false. С && тревога не включится. По заданию достаточно любой одной причины.');
  }
}

function blinkFault(m,code,report,guide){
  const pause=/\bint\s+pauseMs\s*=\s*(\d+)\s*;/d.exec(code);
  const delays=[...code.matchAll(/\bdelay\s*\(\s*(pauseMs|\d+)\s*\)/dg)];
  const goal=Math.round(missions[m].pattern[0]*1000);
  if(delays.length!==2)return;
  for(const [i,d] of delays.entries()){
    const useVar=d[1]==='pauseMs';
    const value=Number(useVar?pause?.[1]:d[1]);
    if(Number.isFinite(value)&&Math.abs(value-goal)>=25){
      const both=useVar&&delays.every(v=>v[1]==='pauseMs');
      const text=(both?'Свет и пауза длятся по ':i?'Темнота длится ':'Свет длится ')+ms(value)+' вместо '+ms(goal)+'.';
      return report(useVar?group(pause,1):d,'Ритм маяка',text,
        both?'Обе команды delay читают одну переменную pauseMs. Полный цикл занимает '+ms(value*2)+', а должен занимать '+ms(goal*2)+'.':
          'Пауза после HIGH задаёт длительность света, а после LOW — темноты. Проверь отмеченную задержку.',
        {actual:ms(value),expected:ms(goal),observation:guide?.text});
    }
    if(m===1&&!useVar)return report(d,'Пауза задана вручную','Одна из команд delay не использует pauseMs.',
      'Меняя переменную, ты меняешь только те паузы, которым она передана. По заданию от неё должны зависеть обе задержки.');
  }
}

export function sketchDiagnosis(state,circuit){
  const {code:source,mission:m,mode,running,guide}=state;
  const code=maskText(source);
  const pin=circuit.led&&pinLabel(circuit.led.source);
  const path=pin&&circuit.n.same('led:A',circuit.led.source)?'LED → резистор':'резистор → LED';
  const route=pin&&pin+' → '+path+' → GND';
  const unusedButton=pin&&m===3&&pin!=='D2'&&!/\bdigitalRead\s*\(/.test(code)&&
    ['button:1.l','button:2.l'].some(p=>circuit.n.same('uno:2',p))&&
    !circuit.n.same('uno:2',circuit.led.source)&&!circuit.n.same('uno:2','led:A');
  function report(at,title,message,explain,data={}){
    const r=bounds(at);
    const range=r&&r.to>r.from&&r.from>=0&&r.to<=source.length?r:null;
    const line=range?source.slice(0,range.from).split('\n').length:null;
    const text=(line?'Строка '+line+'. ':'')+message;
    const observation=m===2&&line&&state.error&&!state.compileError?state.error:null;
    return {target:data.target||'code',pose:'think',text,explain,
      finding:{title,message,line,range,fragment:range&&source.slice(range.from,range.to),route,unusedButton,observation,...data}};
  }
  const problem=state.compiler||(!running&&analyzeSketch(source).find(d=>d.severity==='error'));
  if(problem)return report(problem,problem.source||'Синтаксис скетча','Скетч не запускается.',problem.message);
  if(state.compileError)return report(null,'Ошибка компиляции','Скетч не запускается.',state.compileError);
  const sample=running&&[3,4,5].includes(m)?analyzeSiren(state.transitions||[]):null;
  const measured=sample?.stable?sample.snapshot:null;
  if(m===3&&mode==='observe'){
    const text=measured?'На '+pin+' повторяются серии по '+measured.count+'. Нажми «Записать».':
      running?'Дождись двух полных серий на нижней линии.':'Запусти исходный скетч и посчитай вспышки до длинной паузы.';
    return report(null,'Наблюдение',text,'Цепь собрана. Сейчас нужно записать поведение исходного устройства. Изменить цикл можно будет на этапе ремонта.',{ok:true,target:measured?'check':running?'trace':'run'});
  }
  const config=/\bpinMode\s*\(\s*ledPin\s*,\s*INPUT(?:_PULLUP)?\s*\)/d.exec(code);
  if(config)return report(config,'Режим вывода',pin+' настроен как вход.',
    'В таком режиме digitalWrite управляет подтяжкой входа. Для управления светодиодом выводу нужен режим OUTPUT.');
  const writes=[...code.matchAll(/\bdigitalWrite\s*\(\s*ledPin\s*,\s*(HIGH|LOW)\s*\)/dg)];
  if([0,1,3,4,5].includes(m)&&writes.length===2&&writes[0][1]===writes[1][1]&&!(state.transitions?.length>1)){
    const high=writes[0][1]==='HIGH';
    return report(writes[high?1:0],'Нет переключения','Обе команды подают '+writes[0][1]+' на '+pin+'.',
      (high?'После вспышки светодиод остаётся включённым.':'У светодиода нет фазы включения.')+' delay только ждёт. Уровень меняется по команде digitalWrite.');
  }
  if(m<2){
    const why=blinkFault(m,code,report,guide);
    if(why)return why;
  }
  if([2,6,7].includes(m)){
    const why=inputFault(m,code,report);
    if(why)return why;
  }
  if([3,4,5,7].includes(m)){
    const why=seriesFault(m,code,measured,report);
    if(why)return why;
    if([3,4,7].includes(m)&&!/\bfor\s*\(/.test(code))return report(null,'Не найден цикл for','В скетче нет цикла for.',
      'Проверка учитывает и способ решения. В этой задаче нужно повторять команды внутри for.');
    if(m===4&&!/\bdurations\s*\[\s*i\s*\]/.test(code))return report(null,'Обращение к массиву','Не вижу обращения durations[i].',
      'В этой задаче длительность каждой вспышки должен задавать элемент массива с текущим индексом i.');
    if(m===5&&(!/\bvoid\s+blink\s*\(\s*int\s+/.test(code)||!/\bdelay\s*\(\s*duration\s*\)/.test(code)))return report(null,'Аргумент функции','Проверь, как используется duration.',
      'Проверка ищет функцию blink с целочисленным параметром и задержкой delay(duration) внутри неё.');
  }
  if(guide?.kind==='error')return report(signalHintRange(source,guide),'Сигнал на '+pin,guide.text,guide.hint);
  if(measured)return report(null,'Ритм совпадает','На '+pin+' измерено '+flashes(measured.count)+'. Длительности совпадают с заданием.',
    'Я сравнила две последовательные серии. Нажми «Проверить», чтобы сдать работу.',{ok:true,target:'check'});
  if(state.error)return report(null,'Результат проверки','Вот на каком шаге остановилась проверка.',state.error,{target:'check'});
  const loop=m===3&&countLoop(code);
  const status=loop?.count===3?'Цикл даёт три повтора. ':'Цепь светодиода собрана. ';
  const action=running?(sample?'Жду две полные серии.':'Проверь поведение устройства.'):'Запусти скетч для проверки.';
  return report(null,'Проверка на плате',status+action,
    m===3?'На нижней линии ищем три вспышки по 200 мс. Паузы внутри серии по 200 мс, между сериями — 1200 мс.':
      m===2?'Удержи и отпусти кнопку. Свет должен гореть только при нажатии.':
      m===6?'Сравни работу при 34 и 35 °C. Только во втором случае должно включиться охлаждение.':
      m===7?'Испытай кнопку без перегрева, затем перегрев без нажатия. В обоих случаях должна начаться серия.':
      missions[m]?.goal||'Сравни прогноз с результатом на плате.',
    {ok:true,target:running?(sample?'trace':'check'):'run'});
}
