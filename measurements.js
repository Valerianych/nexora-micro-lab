import {PinState} from 'avr8js';
import {nets,tmp36Voltage} from './engine.js';

const ground='uno:GND.2';
const supply='uno:5V';
const ledDrop=2;

function acrossResistor(same,red,black){
  return same(red,'r:1')&&same(black,'r:2')||same(red,'r:2')&&same(black,'r:1');
}

export function probeResistance({wires,pressed,breadboard},red,black){
  const {same}=nets(wires,pressed,breadboard);
  if(same(red,black))return 0;
  return acrossResistor(same,red,black)?220:null;
}

export function probeVoltage(board,red,black){
  if(!board||board.fault)return null;
  const {n:network,led,error}=board.circuit;
  const {root,same}=network;
  if(same(red,black))return 0;
  const volts=new Map([[root(ground),0],[root(supply),5]]);
  const pullups=new Set();
  board.outputs.forEach((output,index)=>{
    const node=root('uno:'+index);
    if(output.level!==null)volts.set(node,output.level?5:0);
    else if(board.state(index)===PinState.InputPullUp)pullups.add(node);
  });
  if(same('sensor:VCC',supply)&&same('sensor:GND',ground)&&!volts.has(root('sensor:OUT'))){
    volts.set(root('sensor:OUT'),tmp36Voltage(board.temperature));
  }
  if(led&&!error){
    const drive=volts.get(root(led.source));
    if(drive===0||drive===5){
      const drop=board.led?ledDrop:0;
      if(same('led:C',ground))volts.set(root('led:A'),drop);
      else if(same('led:A',led.source))volts.set(root('led:C'),drive-drop);
    }
  }
  for(const node of pullups)if(!volts.has(node))volts.set(node,5);
  const first=root('r:1'),second=root('r:2');
  if(volts.has(first)&&!volts.has(second))volts.set(second,volts.get(first));
  if(volts.has(second)&&!volts.has(first))volts.set(first,volts.get(second));
  const positive=volts.get(root(red)),negative=volts.get(root(black));
  return positive==null||negative==null?null:positive-negative;
}
