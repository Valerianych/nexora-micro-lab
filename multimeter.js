import {displayPin,pinLabel} from './circuit-labels.js';
import {inspectCircuit} from './engine.js';
import {probeResistance,probeVoltage} from './measurements.js';

const format=value=>value.toFixed(2).replace('.',',').replace('-','−');
const probeNames={red:'Красный щуп',black:'Чёрный щуп'};
const shortPin=id=>id.startsWith('uno:')?pinLabel(id):displayPin(id).replace('Макетная плата','Плата').replace('Резистор','R').replace('Светодиод','LED');

export function mountMultimeter(workspace,pins,readBoard,clearSelection){
  const toggle=document.createElement('button');
  toggle.type='button';
  toggle.id='meter-toggle';
  toggle.setAttribute('aria-controls','multimeter');
  toggle.setAttribute('aria-expanded','false');
  toggle.innerHTML=`<svg viewBox="0 0 22 22" width="17" height="17" aria-hidden="true">
    <path d="M3 17a9 9 0 1 1 16 0M5 10l2 1m4-6v2m6 3-2 1m-4 3 3-6M6 18h10" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round"/>
    <circle cx="11" cy="14" r="2" fill="currentColor"/></svg><span>Мультиметр</span>`;
  workspace.querySelector('#reset').before(toggle);
  const panel=document.createElement('section');
  panel.id='multimeter';
  panel.hidden=true;
  panel.setAttribute('aria-label','Виртуальный мультиметр');
  panel.innerHTML=`
    <div class="meter-modes" role="group" aria-label="Режим измерения">
      <button type="button" id="meter-volts" aria-label="Напряжение, вольты" title="Постоянное напряжение">V⎓</button>
      <button type="button" id="meter-ohms" aria-label="Прозвонка, омы">Ω</button>
    </div>
    <div class="meter-display">
      <output id="meter-value" aria-live="off" aria-label="Показание мультиметра"></output>
      <span id="meter-range"></span>
    </div>
    <div class="meter-probes" role="group" aria-label="Выбери щуп, затем контакт на схеме">
      <button type="button" data-probe="red"><b>+</b><span></span></button>
      <button type="button" id="meter-swap" title="Поменять щупы местами" aria-label="Поменять щупы местами">⇄</button>
      <button type="button" data-probe="black"><b>−</b><span></span></button>
    </div>
    <span id="meter-tip"></span>`;
  workspace.querySelector('.toolbar').after(panel);
  const voltage=panel.querySelector('#meter-volts'),ohms=panel.querySelector('#meter-ohms');
  const reading=panel.querySelector('#meter-value'),range=panel.querySelector('#meter-range');
  const tip=panel.querySelector('#meter-tip');
  const probes={red:'uno:13',black:'uno:GND.2'};
  let active='red',continuity=false,minimum=Infinity,maximum=-Infinity;
  function display(value,note){
    if(reading.textContent!==value)reading.textContent=value;
    if(range.textContent!==note)range.textContent=note;
  }
  function sample(){
    if(panel.hidden)return;
    const state=readBoard();
    if(continuity){
      const resistance=probeResistance(state,probes.red,probes.black);
      if(resistance===null)display('— Ω','Прямого пути нет');
      else display(resistance+' Ω',resistance===0?'Общий контакт':'Через резистор');
      return;
    }
    if(!state.sim){
      display('— В',state.busy?'Сборка программы…':state.checking?'Идёт проверка':'Запусти программу');
      return;
    }
    const value=probeVoltage(state.sim,probes.red,probes.black);
    if(value===null){display('— В','Нет уровня · вход или обрыв');return;}
    minimum=Math.min(minimum,value);
    maximum=Math.max(maximum,value);
    display(format(value)+' В','Мин. '+format(minimum)+' · Макс. '+format(maximum));
  }
  function refresh(){
    if(panel.hidden)return;
    minimum=Infinity;maximum=-Infinity;
    const state=readBoard();
    ohms.disabled=Boolean(state.sim||state.busy||state.checking);
    ohms.title=ohms.disabled?'Для прозвонки останови программу':'Прозвонка проводов и резистора';
    if(ohms.disabled)continuity=false;
    voltage.setAttribute('aria-pressed',String(!continuity));
    ohms.setAttribute('aria-pressed',String(continuity));
    sample();
  }
  const probeButtons=panel.querySelectorAll('[data-probe]');
  function markProbes(){
    for(const [id,{btn}] of pins){
      btn.classList.toggle('meter-red',!panel.hidden&&id===probes.red);
      btn.classList.toggle('meter-black',!panel.hidden&&id===probes.black);
    }
    for(const button of probeButtons){
      const key=button.dataset.probe;
      button.setAttribute('aria-pressed',String(key===active));
      button.title=probeNames[key]+' · '+displayPin(probes[key]);
      button.setAttribute('aria-label',button.title);
      button.querySelector('span').textContent=shortPin(probes[key]);
    }
    tip.textContent=probeNames[active]+' выбран. Нажми на контакт или провод.';
  }
  function open(show){
    clearSelection();
    if(show){
      const {wires,breadboard}=readBoard();
      const source=inspectCircuit(wires,false,breadboard).led?.source;
      probes.red=pins.has(source)?source:'uno:13';
      probes.black='uno:GND.2';
      active='red';continuity=false;
    }
    workspace.classList.toggle('measuring',show);
    panel.hidden=!show;
    toggle.setAttribute('aria-expanded',String(show));
    toggle.querySelector('span').textContent=show?'К проводам':'Мультиметр';
    markProbes();
    refresh();
  }
  toggle.onclick=()=>open(panel.hidden);
  voltage.onclick=()=>{continuity=false;refresh();};
  ohms.onclick=()=>{continuity=true;refresh();};
  panel.querySelector('#meter-swap').onclick=()=>{
    [probes.red,probes.black]=[probes.black,probes.red];
    markProbes();refresh();
  };
  for(const button of probeButtons)button.onclick=()=>{
    active=button.dataset.probe;
    markProbes();
  };
  return {
    sample,refresh,
    get active(){return !panel.hidden;},
    close(){if(!panel.hidden)open(false);},
    probe(id){
      if(panel.hidden)return false;
      probes[active]=id;
      markProbes();refresh();
      return true;
    }
  };
}
