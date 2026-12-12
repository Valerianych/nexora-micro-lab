// Times are measured on the AVR clock, independently of browser frame rate.
export const pinName=source=>source==='uno:5V'?'5V':'D'+source.slice(4);
const ms=seconds=>Math.round(seconds*1000)+' мс';
const ok={kind:'ready'};

export function signalDiagnosis({source,changes,outputs,now,transfer=false,phase=.5}){
  const pin=pinName(source);
  const issue=(text,hint,focus='output',other=null)=>({kind:'error',text,hint,focus,source,other});
  if(source==='uno:5V')return issue(
    'Светодиод подключён к 5V. На этой линии питание постоянно.',
    'Найди на плате цифровой выход, которым управляет программа. Перенеси туда провод с 5V.'
  );
  if(transfer&&source!=='uno:12')return issue(
    'Маяк использует другой вывод ('+pin+'). По заданию нужен D12.',
    'Перенеси сигнальный провод на D12. Затем сравни номер контакта со значением ledPin.'
  );
  // Four full phases are needed. Allow startup time before diagnosing a flat trace.
  if(changes.length<5&&now<5*phase+.05)return {
    kind:'waiting',text:'Пока недостаточно переключений. Наблюдай за сигналом ещё '+Math.ceil(5*phase+.05-now)+' с.'
  };
  if(changes.length<2){
    if(changes[0]?.value)return issue(
      'Маяк на '+pin+' горит постоянно. На диаграмме нет переключений.',
      'Проверь, есть ли в loop() выключение светодиода после первой паузы.','write'
    );
    const active=[];
    outputs.forEach((out,i)=>{
      if('uno:'+i!==source&&out.edges>=2&&now-out.lastEdge<=phase*2.5)active.push(i);
    });
    const other=active.length===1?active[0]:null;
    if(other!==null)return issue(
      'На '+pin+' нет импульсов. Какой выход переключает программа?',
      'Провод на '+pin+', а импульсы идут на D'+other+'. Сверь номер выхода в коде со схемой.',
      'output',other
    );
    return issue(
      'На '+pin+' нет переключений. Светодиод остаётся выключенным.',
      'Проверь номер выхода, режим OUTPUT в setup() и команду включения в loop().','write'
    );
  }
  const tail=changes.slice(-5);
  for(let i=1;i<tail.length;i++){
    const duration=tail[i].time-tail[i-1].time;
    if(Math.abs(duration-phase)>=.025){
      const on=tail[i-1].value;
      return issue('Ритм отличается от задания. '+(on?'Свет':'Темнота')+' длится '+ms(duration)+', нужно '+ms(phase)+'.',
        'Проверь паузу после '+(on?'включения':'выключения')+' светодиода. Обе фазы должны длиться по '+ms(phase)+'.',on?'onDelay':'offDelay');
    }
  }
  if(tail.length<5||now-tail.at(-1).time>phase+.025)return issue('Вспышки прерываются. Для проверки нужны четыре полных интервала.',
    'Убедись, что команды включения и выключения повторяются в loop().','write');
  return ok;
}

// Code locations are only visual cues. Never base a verdict on a variable name.
export function signalHintRange(source,diagnosis){
  const code=source.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g,match=>' '.repeat(match.length));
  const range=match=>match?{from:match.index,to:match.index+match[0].length}:null;
  if(diagnosis.focus==='onDelay'||diagnosis.focus==='offDelay'){
    const delays=[...code.matchAll(/\bdelay\s*\([^)]*\)/g)];
    return range(delays[diagnosis.focus==='onDelay'?0:1]||delays[0]);
  }
  if(diagnosis.focus==='output'){
    const assignment=/\bledPin\s*=\s*(\d+)\b/.exec(code);
    if(assignment&&(diagnosis.other==null||Number(assignment[1])===diagnosis.other))return range(assignment);
    if(diagnosis.other!=null){
      const match=[...code.matchAll(/\bdigitalWrite\s*\(\s*(\d+)\b/g)].find(m=>Number(m[1])===diagnosis.other);
      if(match)return range(match);
    }
  }
  return range(/\bdigitalWrite\s*\([^)]*\)/.exec(code)||/\bpinMode\s*\([^)]*\)/.exec(code));
}

// Draw only observed time. An empty right-hand side is still in the future.
export function tracePath(changes,now,level){
  const start=Math.max(0,now-3);
  const x=t=>Math.max(0,Math.round((t-start)*1000)/10);
  const y=high=>high?4:26;
  // The emulator retains the last 50 edges. Leave older, unknown history blank.
  const first=changes.length===50?Math.max(start,changes[0].time):start;
  let high=changes.length?!changes[0].value:level;
  let path='';
  for(const change of changes){
    if(change.time<=first){high=change.value;continue;}
    if(!path)path='M'+x(first)+' '+y(high);
    path+='H'+x(change.time)+'V'+y(change.value);
    high=change.value;
  }
  return (path||'M'+x(first)+' '+y(high))+'H'+x(now);
}

export function createExpectedTrace(mission,pattern){
  const changes=[];
  const alarm=mission===7||mission===8;
  const periodic=pattern&&!alarm;
  let high=false,phase=0,nextEdge=null,enabled=false;
  function record(time,value){
    if(value===high)return;
    high=value;
    changes.push({time,value});
    if(changes.length>50)changes.shift();
  }
  function advance(until){
    while(nextEdge!==null&&nextEdge<=until){
      if(!enabled&&phase===0){
        nextEdge=null;
        break;
      }
      record(nextEdge,phase%2===0);
      nextEdge+=pattern[phase];
      phase=(phase+1)%pattern.length;
    }
  }
  function inputs(now,pressed,temperature){
    if(periodic)return;
    if(!alarm){
      record(now,mission===2?pressed:temperature>=35);
      return;
    }
    advance(now);
    enabled=pressed||temperature>=35;
    if(enabled&&nextEdge===null)nextEdge=now;
  }
  if(periodic){enabled=true;nextEdge=0;}
  return {
    inputs,
    path(now){
      const end=periodic?Math.max(3,now):now;
      advance(end);
      return tracePath(changes,end,high);
    }
  };
}
