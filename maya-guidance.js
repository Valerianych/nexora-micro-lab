import {inspectCircuit,inspectSensor} from './engine.js';
import {displayPin,pinDescription} from './circuit-labels.js';
import {wiringDiagnosis} from './wiring-diagnosis.js';
import {maskText} from './arduino-language.js';
import {sketchDiagnosis} from './maya-diagnosis.js';

// The mentor reads a snapshot. Only the simulator decides whether a repair passes.
export function mentorLevel({mission,independent,mode,esp}){
  if(independent)return 'observe';
  if(esp||mission>=3)return 'request';
  return mission===0&&mode!=='transfer'?'guide':'ask';
}

function outputReference(code){
  const source=maskText(code);
  const writes=[...source.matchAll(/\bdigitalWrite\s*\(\s*(\w+)\s*,\s*\w+\s*\)/g)];
  const only=writes.length&&writes.every(m=>m[1]===writes[0][1])?writes[0]:null;
  const match=only&&/^\d+$/.test(only[1])?only:/\bledPin\s*=\s*(\d+)\s*(?=;)/.exec(source);
  if(!match)return null;
  const from=match.index,to=from+match[0].trimEnd().length;
  return {pin:'uno:'+match[1],range:{from,to},fragment:code.slice(from,to),line:code.slice(0,from).split('\n').length};
}
export const codePin=code=>outputReference(code)?.pin||null;

export const toolsTour=[
  ['uno','Arduino Uno','Это плата. Числа рядом с контактами соответствуют номерам выводов в программе.'],
  ['uno:13','Контакт D13','Начни провод с кружка. Протяни его к другому контакту или нажми на два контакта по очереди.'],
  ['r','Резистор','Он ограничивает ток. Его выводы 1 и 2 можно менять местами.'],
  ['led','Светодиод','У него два разных вывода. A — анод, C — катод. При сборке важно их не перепутать.'],
  ['button','Кнопка','Удерживай кнопку, когда запустишь программу. Так можно проверить обе ветки условия.'],
  ['undo','Как убрать провод','«Отменить провод» убирает последний. Чтобы удалить другой, нажми на сам провод и выбери «Удалить провод».'],
  ['code','Редактор кода','Здесь можно менять скетч. setup() выполняется один раз, loop() повторяется. После правки запусти скетч снова.'],
  ['meter','Мультиметр','Открой прибор, выбери щуп и нажми на контакт. Перед сборкой вернись к проводам.'],
  ['run','Запустить','Эта кнопка собирает скетч и запускает его на виртуальной плате. Следи за внешним светодиодом.'],
  ['trace','Диаграмма','Сверху ожидаемый сигнал, снизу измеренный. Высокая ступенька означает свет, низкая — паузу.'],
  ['check','Проверить','Дай программе поработать несколько секунд. Затем проверь результат на своей схеме.'],
];
const hint=(target,text,explain=text,pose='point')=>({target,text,explain,pose});
const question=(target,text,explain)=>hint(target,text,explain,'think');
const outputName=id=>id==='uno:5V'?'5V':'D'+id.slice(4);

export function mentorHint(s,request='next'){
  const level=mentorLevel(s);
  if(level==='observe')return hint('check','Самостоятельная смена. Я рядом, но схему и алгоритм выбираешь ты.','Проверь свою идею на разных входных данных. Сравни прогноз с результатом и объясни расхождения.','watch');
  if(s.esp){
    if(request==='error'&&s.error)return question('check','Сверь наблюдение с сообщением проверки.',s.error);
    return hint('code','Какой вход изменился и какой выход должен отреагировать?','Сопоставь контакты модуля с программой. Меняй по одному входу и следи за результатом.');
  }
  const {mission,selected,mode,wires,breadboard,guide,meter,code,running}=s;
  if(s.unavailable)return question('run','Не удалось загрузить инструменты. Оставь схему как есть и попробуй снова.',s.error);
  const circuit=inspectCircuit(wires,false,breadboard);
  const {n,led,reason}=circuit;
  const reference=outputReference(code),output=reference?.pin;
  const transfer=mode==='transfer';
  const inUse=id=>wires.some(w=>w.a===id||w.b===id);
  if(meter&&request!=='error')return hint('meter','Сейчас у тебя щупы. Для сборки нажми «К проводам».','Прибор показывает разность напряжений на щупах. Оставь чёрный на GND и выбери красным интересующий контакт.');
  if(request!=='error'&&selected){
    if(mission<2&&selected==='uno:5V')return question(selected,'На 5V питание постоянно. Какой выход меняется по команде?','Пока плата включена, на 5V есть напряжение. Чтобы свет мигал, скетч должен переключать цифровой выход.');
    if(mission<2&&!wires.length&&output&&selected===output)return hint('r',outputName(output)+' совпадает с ledPin. Какая деталь ограничит ток через светодиод?',pinDescription(selected)+' Резистор можно разместить с любой стороны светодиода.');
    if(mission===0&&!led&&selected.startsWith('r:')&&!inUse(selected)&&output){
      const opposite=selected==='r:1'?'r:2':'r:1';
      if(n.same(opposite,output))return hint('led','Провод от резистора пойдёт к светодиоду. Найдёшь анод?',pinDescription('led:A'));
      if(n.same(opposite,'led:C'))return hint('uno:GND.2','Осталось вернуть ток к плате. Где у неё земля?',pinDescription('uno:GND.2'));
    }
    if(mission===0&&!led&&selected==='led:C'&&inUse('led:A')){
      if(!inUse('r:1')&&!inUse('r:2'))return hint('r','Между катодом и землёй нужна защита. Чем ограничишь ток?','Резистор работает в любой точке последовательной цепи.');
      return hint('uno:GND.2','Через катод ток возвращается к плате. Найди GND.',pinDescription('uno:GND.2'));
    }
    if(mission<2&&output&&selected!==output&&/^uno:\d+$/.test(selected))return question(selected,'Выбран '+outputName(selected)+'. Сравни его номер с ledPin в коде.',pinDescription(selected)+' Провод и программа должны использовать один и тот же вывод.');
    return hint(selected,displayPin(selected)+'. Выбери второй контакт или нажми этот ещё раз для отмены.',pinDescription(selected),'watch');
  }
  const issue=wiringDiagnosis(s,circuit,output,!s.compileError&&(request==='error'||Boolean(s.error)));
  if(issue){
    if(issue.fault.kind==='output'&&reference&&(guide?.other==null||'uno:'+guide.other===output)){
      issue.reference={...reference,message:issue.text};
    }
    return issue;
  }
  if(request==='error'&&(led||s.compiler))return sketchDiagnosis(s,circuit);
  if(s.compileError)return question('code','Скетч пока не запустился. Сначала загляни в редактор.',s.compileError);
  if(request==='error'&&!wires.length)return hint('led','На столе пока нет проводов. Обе ножки светодиода свободны.',
    'Даже если скетч переключает '+(output?outputName(output):'выход')+', ток через светодиод пока не пойдёт. Нужен замкнутый путь от выхода через светодиод и резистор обратно к GND.');
  if(guide?.hint&&guide.kind==='error')return question(guide.focus==='output'?guide.source:'code',guide.other!=null?'Провод и импульсы на разных выводах. Сверим их?':'Сравни две линии сигнала. Нажми на меня, чтобы разобрать причину.',guide.hint);
  if(transfer&&!led)return question('uno:12','Второй маяк ждёт сигнал на D12. Что потребуется изменить?','Сначала посмотри, откуда идёт сигнальный провод. Затем проверь номер выхода в скетче.');
  if(led&&mission<2&&output&&led.source!==output)return question('code','Провод на '+outputName(led.source)+', в ledPin записано '+output.slice(4)+'. Куда уйдёт сигнал?','Сопоставь место подключения с номером в коде. Мультиметр поможет найти вывод с импульсами.');
  if(!led){
    if(!wires.length&&mission===0&&output)return hint(output,'Видишь ledPin = '+output.slice(4)+' в коде? Найди '+outputName(output)+' на Arduino и потяни провод за кружок.','Цифровые выходы подписаны буквой D. Тяни провод от одного кружка к другому или нажми на них по очереди.');
    if(mission<2&&wires.length){
      if(!inUse('r:1')&&!inUse('r:2'))return hint('r','Как ограничишь ток в этой ветви?','Резистор должен быть последовательно со светодиодом. С какой стороны — решаешь ты.');
      if(!inUse('led:A'))return hint('led:A','Теперь светодиод. Какой вывод подключишь со стороны плюса?',pinDescription('led:A'));
      if(!inUse('led:C')||!inUse('uno:GND.2'))return hint('uno:GND.2','Как ток вернётся к источнику? Найди GND.',pinDescription('uno:GND.2'));
    }
    return hint('led','Проследи путь от выхода через LED и резистор обратно к GND.',reason);
  }
  if((mission===6||mission===7)&&!inspectSensor(wires,breadboard).connected)return question('sensor','Проверь три вывода датчика. Где питание, земля и сигнал?',inspectSensor(wires,breadboard).reason);
  if(mission===2)return question('button','Что прочитает D2 при нажатии? Сравни два состояния кнопки.','В режиме INPUT_PULLUP на отпущенной кнопке вход HIGH. При нажатии провод к GND переводит его в LOW. Проследи за веткой if.');
  if(mission===1&&!running)return question('code','Сколько раз за один цикл программа ждёт pauseMs?','Обе команды delay читают pauseMs. Полный цикл включает свет и темноту.');
  if(mission>=3&&mission<=7)return sketchDiagnosis(s,circuit);
  if(running)return hint('trace','Жёлтые стрелки показывают ток в цепи светодиода. Куда он идёт после LED?','Стрелки показывают условное направление тока от выхода через резистор и светодиод к GND. В паузе ток через LED не идёт. Скорость стрелок условная.','watch');
  return hint('run','Цепь замкнута! Запускай скетч и смотри на внешний LED.',reason);
}
