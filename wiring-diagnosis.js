import {wireTracer} from './led-current.js';
import {inspectCircuit} from './engine.js';
import {displayPin,pinLabel} from './circuit-labels.js';

const gnd='uno:GND.2',power='uno:5V',anode='led:A',cathode='led:C';
const outputs=['uno:13','uno:12','uno:2'];

// If exactly one of the six series contacts is missing, test the loose
// ends against the simulator. Don't single out a lead on ambiguous boards.
function misplacedEnd(wires,breadboard,expected){
  if(!expected||wires.length<3)return;
  const series=[expected,'r:1','r:2',anode,cathode,gnd];
  const used=wires.flatMap(w=>[w.a,w.b]);
  const missing=series.filter(p=>!used.includes(p));
  if(missing.length!==1)return;
  const [wanted]=missing;
  let match;
  for(const [index,wire] of wires.entries()){
    for(const end of ['a','b']){
      const actual=wire[end];
      const repeated=used.indexOf(actual)!==used.lastIndexOf(actual);
      // Only a doubled series contact or a single stray end can be spare.
      if(series.includes(actual)!==repeated)continue;
      const trial=wires.slice();
      trial[index]={...wire,[end]:wanted};
      const {led,error}=inspectCircuit(trial,false,breadboard);
      if(error||led?.source!==expected)continue;
      if(match)return;
      match={index,actual,wanted};
    }
  }
  return match;
}

// A fault describes evidence, never a change to the student's circuit.
// Blame only the end of a lead that can be identified. A missing connection
// has two open contacts, and no "wrong" wire to delete.
export function wiringDiagnosis(state,circuit,output,checking){
  const {wires,breadboard,mission,mode,guide}=state;
  if(!wires.length||state.independent||state.esp)return null;
  const {n,led,error}=circuit;
  const trace=wireTracer(wires,false,breadboard);
  const same=n.same;
  const has=id=>wires.some(w=>w.a===id||w.b===id);
  const path=(a,b)=>trace(a,b)?.filter(edge=>edge.index<wires.length).map(edge=>edge.index)||[];
  const first=(a,b)=>path(a,b).slice(0,1);
  function issue(kind,target,pins,indices,text,explain){
    return {target,text,explain,pose:'point',fault:{kind,pins,indices:[...new Set(indices)]}};
  }
  const gap=(a,b,text,explain)=>issue('gap',a,[a,b],[],text,explain);
  const short=(a,b,text,explain)=>issue('short',a,[a,b],trace(a,b,false).map(e=>e.index),text,explain);

  if(same(power,gnd))return short(power,gnd,'5V и GND соединены напрямую. Это короткое замыкание.',
    'Ток пошёл бы в обход нагрузки. Разорви прямое соединение между питанием и землёй, затем проверь цепь светодиода.');
  if(output&&same(output,gnd))return short(output,gnd,pinLabel(output)+' соединён с GND. При HIGH выход замкнётся на землю.',
    'Этот путь обходит светодиод и резистор. Когда программа подаст HIGH, на одной линии встретятся противоположные уровни. Убери перемычку.');
  if(output&&same(output,power))return short(output,power,pinLabel(output)+' соединён с 5V. Что произойдёт при LOW?',
    'Выход попытается установить низкий уровень на линии постоянного питания. Раздели 5V и управляемый выход.');
  if(same(anode,cathode))return short(anode,cathode,'A и C соединены. На ножках светодиода одинаковое напряжение.',
    'Провод соединяет обе ножки напрямую. Напряжение между ними равно нулю, поэтому через светодиод ток не идёт. Убери перемычку между A и C.');
  if(same('r:1','r:2'))return short('r:1','r:2','Оба конца резистора на одной линии. Ток обходит резистор.',
    'Между выводами резистора есть прямой путь. Раздели их, чтобы ток проходил через сопротивление. На макетной плате отверстия A–E одного столбца соединены внутри, F–J тоже образуют отдельную группу.');

  const measured=guide?.kind==='error'&&guide.other!=null?'uno:'+guide.other:null;
  const expected=mode==='transfer'?'uno:12':measured||output;
  const checkEnds=!led&&(checking||(!breadboard&&mission<2&&wires.length===3));
  const misplaced=checkEnds&&misplacedEnd(wires,breadboard,expected);
  const sources=[...outputs,power];
  const high=led?.source||sources.find(p=>trace(p,anode));
  const inverted=sources.find(p=>trace(p,cathode));
  const back=trace(cathode,gnd);
  if(misplaced&&trace(anode,gnd)&&!inverted){
    return issue('grounded',misplaced.actual,[misplaced.actual],[misplaced.index],
      'Анод A соединён с GND. На светодиоде нет напряжения.',
      'Отмеченный провод ведёт к земле со стороны анода. Для свечения напряжение на A должно быть выше, чем на C. Проследи, куда возвращается ток, и проверь свободный контакт «'+displayPin(misplaced.wanted)+'».');
  }
  if(inverted&&(!high||trace(anode,gnd))){
    return issue('polarity',cathode,[cathode],first(cathode,inverted),
      'К '+pinLabel(inverted)+' идёт катод C. В эту сторону светодиод ток не пропустит.',
      'Светодиод пропускает ток от анода A (+) к катоду C (−). Сейчас со стороны плюса стоит C. Когда на выходе высокий уровень, светодиод заперт. Проверь, какая ножка должна быть со стороны плюса, и оставь резистор в цепи.');
  }
  if(!high&&trace(anode,gnd))return issue('polarity',anode,[anode],first(anode,gnd),
    'Анод A уходит на GND. Со стороны земли нужен катод C.',
    'Здесь анод не может оказаться под более высоким напряжением, чем катод. При такой полярности ток через светодиод не пойдёт.');
  if(high&&!back){
    const wrong=[...sources,'uno:A0'].find(p=>trace(cathode,p));
    if(wrong)return issue('return',wrong,[misplaced?.actual||wrong],misplaced?[misplaced.index]:first(wrong,cathode),
      'Провод от C идёт к '+pinLabel(wrong)+'. Нет пути к GND.',
      'В этой схеме ток должен возвращаться от катода C к земле Arduino. '+pinLabel(wrong)+' не заменяет GND. Проверь отмеченный конец провода и оставь резистор в цепи.');
  }
  if(error){
    const bypass=['r:1','r:2'].find(p=>wires.filter(w=>w.a===p||w.b===p).length>1);
    if(bypass){
      const ids=wires.flatMap((w,i)=>w.a===bypass||w.b===bypass?[i]:[]);
      return issue('bypass',bypass,[bypass],ids,'Оба провода на выводе '+pinLabel(bypass)+' резистора. Ток проходит мимо него.',
        'На одном выводе провода соединены напрямую. Переставь один из них на второй вывод. Через резистор ток проходит от одного его конца к другому.');
    }
    const segment=misplaced?.index??first(high,anode)[0]??first(cathode,gnd)[0];
    return issue('resistor','r',['r:1','r:2'],[segment],
      'Резистор вне цепи. Ток через LED был бы слишком большим.',
      'Симулятор не засчитает такую схему. Разорви выделенный участок и включи в него резистор последовательно. Его можно поставить до или после светодиода.');
  }
  if(!high&&trace(anode,'uno:A0'))return issue('input','uno:A0',['uno:A0'],first('uno:A0',anode),
    'Анод идёт к A0. Скетч не подаёт туда сигнал.',
    'В этой задаче A0 используется для измерения. Посмотри, какой выход переключает digitalWrite, и проследи от него путь к аноду.');
  const feed=high||(!has(anode)&&!has(cathode)&&sources.find(p=>same(p,'r:1')||same(p,'r:2')));
  const destination=high?anode:feed&&same(feed,'r:1')?'r:1':'r:2';
  if(feed===power)return issue('steady',power,[power],first(power,destination),
    led?'От 5V ток идёт постоянно. Поэтому маяк не мигает.':'На 5V питание постоянно. Маяк от него не будет мигать.',
    'На 5V всегда есть напряжение, пока плата включена. Команда digitalWrite переключает цифровой выход. Сравни отмеченный конец провода с ledPin в коде.');
  if(feed&&expected&&feed!==expected&&(!state.running||!state.ledActive||mode==='transfer')){
    const name=pinLabel(feed),wanted=pinLabel(expected);
    if(mode==='transfer')return issue('transfer',expected,[feed],first(feed,destination),
      'Провод на '+name+'. Для второго маяка нужен D12.',
      'Даже если первый маяк мигает, испытание проверяет D12. Перенеси конец сигнального провода и сверь номер выхода с кодом.');
    return issue('output','code',[feed],first(feed,destination),
      'Провод на '+name+', а '+(measured?'импульсы на ':'в коде ')+wanted+'. Сигнал не попадает на LED.',
      'Программа управляет '+wanted+', а эта ветвь подключена к '+name+'. Без высокого уровня на ней ток через светодиод не пойдёт. Сверь номер в ledPin с контактом на плате.');
  }

  if(checkEnds){
    const holes=[...new Set(wires.flatMap(w=>[w.a,w.b]).filter(p=>p.startsWith('bb:')))];
    if(breadboard&&holes.length===2&&!same(...holes)){
      const [a,b]=holes;
      const bridged=inspectCircuit([...wires,{a,b}],false,true);
      if(bridged.led&&!bridged.error){
        return gap(a,b,pinLabel(a)+' и '+pinLabel(b)+' не соединены внутри платы.',
          'Здесь разрыв. В одном столбце соединены отверстия A–E, отдельно F–J. Выбери одну группу для обоих концов или поставь перемычку между группами.');
      }
    }
    if(misplaced){
      const {actual,index,wanted}=misplaced;
      return issue('misplaced',actual,[actual],[index],'Провод уходит на «'+displayPin(actual)+'». Цепь разомкнута.',
        'У отмеченного конца нет продолжения цепи. Контакт «'+displayPin(wanted)+'» остался свободным. Проследи путь от '+pinLabel(expected)+' через светодиод и резистор обратно к GND.');
    }
  }
  if(!led&&checking){
    // Locate the open end of a resistor on either side of the LED.
    const end=pin=>same(pin,'r:1')?'r:2':same(pin,'r:2')?'r:1':pin;
    if(!high&&expected){
      return gap(end(anode),end(expected),'Нет пути от '+pinLabel(expected)+' к аноду A.',
        'Сигнал не доходит до светодиода. Проследи путь от выхода до A (+). Один резистор должен быть включён последовательно до или после LED.');
    }
    if(!back){
      return gap(end(cathode),end(gnd),'Нет пути от C к GND. Цепь разомкнута.',
        'От катода C ток возвращается к источнику через GND. Здесь нет непрерывного обратного пути. Проверь отмеченные контакты и сохрани резистор в цепи.');
    }
  }
  if(led&&(mission===2||mission===7)&&same('uno:2',gnd)&&output!=='uno:2'){
    return short('uno:2',gnd,'D2 уже соединён с GND. Нажатие ничего не меняет.',
      'Сигнал на входе постоянно LOW. Контакты 1L и 1R соединены внутри кнопки, как и 2L и 2R. Используй разные группы, чтобы цепь замыкалась при нажатии.');
  }
  if(led&&(mission===6||mission===7)){
    for(const [pin,wanted] of [['sensor:VCC',power],['sensor:GND',gnd],['sensor:OUT','uno:A0']]){
      const wrong=[power,gnd,'uno:A0',...outputs].find(p=>p!==wanted&&same(pin,p));
      if(wrong)return issue('sensor',pin,[pin,wrong],path(pin,wrong),
        pinLabel(pin)+' подключён к '+pinLabel(wrong)+' вместо '+pinLabel(wanted)+'.',
        'Датчику нужны питание на VCC и общий GND. С OUT напряжение поступает на A0. Без верного подключения скетч не получит показания температуры.');
    }
  }
  return null;
}
