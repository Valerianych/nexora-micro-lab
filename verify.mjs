import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { buildFirmware } from '@horang-corp/avr-gcc-wasm';
import { Emulator, inspectCircuit, inspectSensor } from './engine.js';
import { missions } from './lessons.js';
import {analyzeSiren} from './case-two.js';
import {probeVoltage} from './measurements.js';

// Exercise the production compiler and emulator without starting a browser/server.
const fetchOriginal=globalThis.fetch;
globalThis.fetch=async(url,opts)=>String(url).startsWith('file:')?new Response(await fs.readFile(new URL(url)),{headers:{'Content-Type':String(url).endsWith('.wasm')?'application/wasm':'application/octet-stream'}}):fetchOriginal(url,opts);
const wires=[{a:'uno:13',b:'r:1'},{a:'r:2',b:'led:A'},{a:'led:C',b:'uno:GND.2'}];
assert.ok(inspectCircuit(wires).led);
assert.equal(inspectCircuit(wires.slice(0,2)).led,null);
assert.ok(inspectCircuit([{a:'uno:13',b:'led:A'},{a:'led:C',b:'uno:GND.2'}]).error);
assert.equal(inspectCircuit(wires.map(w=>({a:w.a,b:w.b==='led:A'?'led:C':w.b==='uno:GND.2'?'uno:GND.2':w.b}))).led,null);
const cathodeResistor=[{a:'uno:13',b:'led:A'},{a:'led:C',b:'r:2'},{a:'r:1',b:'uno:GND.2'}];assert.ok(inspectCircuit(cathodeResistor).led);
const bb=[{a:'uno:13',b:'bb:a1'},{a:'bb:e1',b:'r:1'},...wires.slice(1)];assert.ok(inspectCircuit(bb,false,true).led);assert.equal(inspectCircuit(bb,false,false).led,null);
assert.equal(inspectCircuit(bb.map(w=>({...w,a:w.a==='bb:e1'?'bb:f1':w.a})),false,true).led,null);
const built=[];
for(let i=0;i<6;i++){
  let source=missions[i].code;
  if(i===1)source=source.replace('pauseMs = 500','pauseMs = 250');
  if(i===2)source=source.replace('LOW); // замени LOW','HIGH); // исправлено');
  if(i===3)source=source.replace('i < 2','i < 3');
  if(i===4)source=source.replace('{100, 250, 250}','{100, 250, 500}');
  if(i===5)source=source.replace('blink(200); // нужна вспышка 600 мс','blink(600);');
  const output=await buildFirmware({source:'#include <Arduino.h>\n'+source});assert.ok(output.fitsTarget);built.push(output.hex);
  const circuit=i===2?[...wires,{a:'uno:2',b:'button:1.l'},{a:'button:2.l',b:'uno:GND.2'}]:wires;
  const emu=new Emulator(output.hex,circuit);
  if(i===2){
    for(const pressed of [false,true,false,true,false]){
      emu.setButton(pressed);emu.advance(2000000);
      assert.equal(emu.led,pressed);
      assert.equal(probeVoltage(emu,'uno:2','uno:GND.2'),pressed?0:5);
    }
  }
  else{
    const pattern=missions[i].pattern;
    emu.advance(Math.ceil((pattern.reduce((a,b)=>a+b,0)*2+.1)*16000000));
    const intervals=emu.transitions.slice(1).map((v,j)=>v.time-emu.transitions[j].time);
    assert.ok(intervals.length>=pattern.length*2-1,`enough transitions for ${i}`);
    assert.ok(intervals.every((v,j)=>Math.abs(v-pattern[j%pattern.length])<.025),`timing for ${i}: ${intervals}`);
  }
  assert.equal(emu.fault,null);console.log(`PASS mission ${i+1}: ${missions[i].name}`);
}
const noWire=new Emulator(built[0],wires.slice(0,2));noWire.advance(9000000);assert.equal(noWire.led,false);
for(const circuit of [wires,cathodeResistor,bb]){
  const emu=new Emulator(built[0],circuit,{breadboard:circuit===bb});
  emu.advance(1000000);
  assert.equal(probeVoltage(emu,'uno:13','uno:GND.2'),5);
  assert.equal(probeVoltage(emu,'led:A','led:C'),2);
  assert.equal(Math.abs(probeVoltage(emu,'r:1','r:2')),3);
  assert.equal(probeVoltage(emu,'uno:12','uno:GND.2'),null);
  if(circuit===bb)assert.equal(probeVoltage(emu,'bb:c1','uno:GND.2'),5);
  emu.advance(8000000);
  assert.equal(probeVoltage(emu,'uno:13','uno:GND.2'),0);
  assert.equal(probeVoltage(emu,'led:A','led:C'),0);
  assert.equal(probeVoltage(emu,'r:1','r:2'),0);
}
console.log('PASS live voltage on Arduino, LED, resistor on either side, breadboard and pull-up.');
// The new case observes a real defect, and only accepts two measured correct series.
const faultyFirmware=await buildFirmware({source:'#include <Arduino.h>\n'+missions[3].code});
const faultySiren=new Emulator(faultyFirmware.hex,wires);faultySiren.advance(4*16000000);
const observation=analyzeSiren(faultySiren.transitions);
assert.equal(observation.stable,true);assert.equal(observation.snapshot.count,2);assert.equal(observation.repaired,false);
const repairedSiren=new Emulator(built[3],wires);repairedSiren.advance(2*16000000);
assert.equal(analyzeSiren(repairedSiren.transitions).stable,false,'one series is insufficient');
repairedSiren.advance(3*16000000);assert.equal(analyzeSiren(repairedSiren.transitions).repaired,true);
const wrongTiming=await buildFirmware({source:'#include <Arduino.h>\n'+missions[3].code.replace('i < 2','i < 3').replaceAll('delay(200)','delay(300)')});
const wrongSiren=new Emulator(wrongTiming.hex,wires);wrongSiren.advance(7*16000000);
assert.equal(analyzeSiren(wrongSiren.transitions).snapshot.count,3);assert.equal(analyzeSiren(wrongSiren.transitions).repaired,false,'three incorrectly timed pulses must fail');
repairedSiren.advance(20*16000000);assert.equal(analyzeSiren(repairedSiren.transitions).repaired,true,'rolling transition window');
console.log('PASS case 002: measured faulty signal, two-series repair, wrong timing rejected, rolling window.');
const moved=new Emulator(built[0],wires.map(w=>({...w,a:w.a==='uno:13'?'uno:12':w.a})));moved.advance(9000000);assert.equal(moved.led,false);
const short=new Emulator(built[0],[...wires,{a:'uno:13',b:'uno:GND.2'}]);short.advance(100000);assert.ok(short.fault);
await assert.rejects(buildFirmware({source:'#include <Arduino.h>\nvoid setup(){this_is_an_error;}\nvoid loop(){}'}));
console.log('PASS wrong pin, open circuit, short circuit, breadboard groups and compiler error.');

// Exercise the analog TMP36 model and the final multi-input protocol.
const sensorWires=[...wires,{a:'sensor:VCC',b:'uno:5V'},{a:'sensor:GND',b:'uno:GND.2'},{a:'sensor:OUT',b:'uno:A0'}];
const buttonWires=[...sensorWires,{a:'uno:2',b:'button:1.l'},{a:'button:2.l',b:'uno:GND.2'}];
assert.equal(inspectSensor(sensorWires).connected,true);
assert.equal(inspectSensor(sensorWires.filter(w=>w.a!=='sensor:OUT'&&w.b!=='sensor:OUT')).connected,false);
const coolingSource=missions[6].code.replace('limitC = 45','limitC = 35');
const coolingFirmware=await buildFirmware({source:'#include <Arduino.h>\n'+coolingSource});
for(const [temperature,expected] of [[25,false],[34,false],[35,true],[40,true]]){
  const emu=new Emulator(coolingFirmware.hex,sensorWires,{temperature});
  emu.advance(2000000);
  assert.equal(probeVoltage(emu,'uno:A0','uno:GND.2'),emu.adc.channelValues[0]);
  assert.equal(emu.led,expected,`TMP36 at ${temperature} °C`);
}
console.log('PASS mission 7: TMP36 threshold reacts at 35 °C and turns off below it.');
const protocolSource=missions[7].code.replace('int durations[3] = {100, 250, 250};','int durations[3] = {100, 250, 500};').replace('temperature >= 35 && pressed','temperature >= 35 || pressed');
const protocolFirmware=await buildFirmware({source:'#include <Arduino.h>\n'+protocolSource});
const protocolPattern=[.1,.15,.25,.15,.5,1.15];
const hasPattern=(transitions)=>{const intervals=transitions.slice(1).map((item,index)=>item.time-transitions[index].time);return intervals.some((_,start)=>protocolPattern.every((duration,index)=>Math.abs(intervals[start+index]-duration)<.04));};
for(const [temperature,pressed,alarm] of [[25,false,false],[40,false,true],[25,true,true],[40,true,true]]){
  const emu=new Emulator(protocolFirmware.hex,buttonWires,{temperature});emu.setButton(pressed);emu.advance(70000000);
  assert.equal(alarm?hasPattern(emu.transitions):emu.transitions.length===0&&!emu.led,true,`protocol ${temperature} °C / pressed=${pressed}`);
}
console.log('PASS mission 8: OR protocol triggers independently from temperature and button.');
const html=await fs.readFile('dist/index.html','utf8');
for(const [,link] of html.matchAll(/(?:src|href)="([^"]+)"/g)){
  const asset=new URL(link,new URL('./dist/index.html',import.meta.url));
  if(asset.protocol==='file:')await fs.access(asset);
}
console.log('PASS local HTML asset references. Browser and WebMCP context validation were not run.');
