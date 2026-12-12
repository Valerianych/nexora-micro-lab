import {inspectCircuit,inspectSensor} from './engine.js';
import {displayPin,pinDescription} from './circuit-labels.js';

// The mentor reads a snapshot. Only the simulator decides whether a repair passes.
export function mentorLevel({mission,independent,mode,esp}){
  if(independent)return 'observe';
  if(esp||mission>=3)return 'request';
  return mission===0&&mode!=='transfer'?'guide':'ask';
}

export function codePin(code){
  const source=code.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"/g,' ');
  const number=source.match(/\bledPin\s*=\s*(\d+)\s*;/)?.[1];
  return number&&['2','12','13'].includes(number)?'uno:'+number:null;
}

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
  const {n,led,error,reason,reversed}=inspectCircuit(wires,false,breadboard);
  const output=codePin(code);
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
  if(guide?.hint&&guide.kind==='error')return question(guide.focus==='output'?guide.source:'code',guide.other!=null?'Провод и импульсы на разных выводах. Сверим их?':'Сравни две линии сигнала. Нажми на меня, чтобы разобрать причину.',guide.hint);
  if(s.compileError)return question('code','Скетч пока не запустился. Сначала загляни в редактор.',s.compileError);
  if(error)return question(n.same('uno:5V','uno:GND.2')?'uno:5V':'r',n.same('uno:5V','uno:GND.2')?'Между 5V и GND есть прямое соединение. Проверь его.':'Посмотри, проходит ли ток через резистор.',error);
  if(mission<2&&wires.length){
    const from=['uno:5V','uno:13','uno:12','uno:2'].find(p=>n.same(p,'led:C'));
    if(!led&&(from||reversed))return question('led:C','К выходу идёт C. Вспомни, где должен быть анод.','У светодиода есть полярность. Вывод A должен быть со стороны более высокого уровня, C — со стороны GND.');
    if(led?.source==='uno:5V')return question('uno:5V','Свет от 5V будет постоянным. Какой вывод слушает программу?','Команда digitalWrite управляет цифровым выходом. На 5V она не действует.');
  }
  if(transfer&&led?.source!=='uno:12')return question('uno:12','Второй маяк ждёт сигнал на D12. Что потребуется изменить?','Сначала посмотри, откуда идёт сигнальный провод. Затем проверь номер выхода в скетче.');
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
  if(s.error&&request==='error')return question('check','Проверка оставила наблюдение. Разберём его вместе?',s.error);
  if(mission===2)return question('button','Что прочитает D2 при нажатии? Сравни два состояния кнопки.','В режиме INPUT_PULLUP на отпущенной кнопке вход HIGH. При нажатии провод к GND переводит его в LOW. Проследи за веткой if.');
  if(mission===1&&!running)return question('code','Сколько раз за один цикл программа ждёт pauseMs?','Обе команды delay читают pauseMs. Полный цикл включает свет и темноту.');
  if(mission===3&&mode==='observe')return hint('trace','Сколько вспышек проходит между длинными паузами?','Запусти исходную программу. Сосчитай вспышки на нижней линии и запиши длительность света и паузы.');
  if(mission===3)return question('code','Какая часть for определяет число повторов?','Проследи за счётчиком на бумаге. Перед каждой вспышкой проверь, выполняется ли условие цикла.');
  if(mission===4)return question('code','В каком порядке программа перебирает значения массива?','Нумерация начинается с нуля. Сравни длительность каждой вспышки со значением по соответствующему индексу.');
  if(mission===5)return question('code','Чем отличаются два вызова blink?','Проследи, куда попадает аргумент каждого вызова и какая пауза от него зависит.');
  if(mission===6||mission===7)return question('sensor','Что произойдёт прямо на границе температуры?','Запусти скетч. Попробуй значения чуть ниже порога, точно на пороге и немного выше. Сравни с условием в коде.');
  if(running)return hint('trace','Жёлтые стрелки показывают ток в цепи светодиода. Куда он идёт после LED?','Стрелки показывают условное направление тока от выхода через резистор и светодиод к GND. В паузе ток через LED не идёт. Скорость стрелок условная.','watch');
  if(request==='error')return hint('run','Цепь замкнута. Для проверки программы запусти плату.',reason);
  return hint('run','Цепь замкнута! Запускай скетч и смотри на внешний LED.',reason);
}
