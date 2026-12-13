import assert from 'node:assert/strict';
import {electricityExperiments,normalizeElectricity,observeElectricity,hasElectricityEvidence} from './electricity-model.js';
import {inspectCircuit} from './engine.js';
import {ledCurrentRoute} from './led-current.js';
import {readProgress,writeProgress} from './progress.js';
import {experiments,rhythmPath} from './story-practice.js';

assert.equal(experiments.length,electricityExperiments.length);
for(const [i,scene] of experiments.entries()){
  assert.deepEqual(scene.setups.map(setup=>observeElectricity(i,setup).key),electricityExperiments[i].required);
  assert.equal(scene.hints.indexOf(null),electricityExperiments[i].correct);
  assert.equal(scene.hints.length,scene.replies.length);
}
assert.equal(rhythmPath(250),'M0 4H250V40H500V4H750V40H1000');
assert.equal(rhythmPath(500),'M0 4H500V40H1000');
assert.throws(()=>rhythmPath(0),RangeError);

for(const returnTo of ['open','5v']){
  const result=observeElectricity(0,{returnTo});
  assert.equal(result.status,'off');assert.equal(result.currentMa,0);
}
const closed=observeElectricity(0,{returnTo:'gnd'});
assert.equal(closed.status,'on');assert.ok(Math.abs(closed.currentMa-13.636)<.001);
assert.equal(observeElectricity(1,{forward:false}).status,'off');
const before=observeElectricity(1,{forward:true,placement:'before'}),after=observeElectricity(1,{forward:true,placement:'after'});
assert.equal(before.currentMa,after.currentMa);assert.equal(after.status,'on');
assert.equal(observeElectricity(2,{resistance:0}).currentMa,null);
assert.equal(observeElectricity(2,{resistance:0}).status,'unsafe');
assert.equal(observeElectricity(2,{resistance:100}).status,'unsafe');
assert.equal(observeElectricity(2,{resistance:1000}).currentMa,3);
const fixed=observeElectricity(3,{source:'5v'}),signal=observeElectricity(3,{source:'d13'}),other=observeElectricity(3,{source:'d12'});
assert.equal(fixed.onHigh,true);assert.equal(fixed.onLow,true);
assert.equal(signal.onHigh,true);assert.equal(signal.onLow,false);
assert.equal(other.onHigh,false);assert.equal(other.voltage,null);

const evidence=electricityExperiments.map(item=>[...item.required]);
assert.equal(hasElectricityEvidence(0,['gnd']),false);
assert.equal(hasElectricityEvidence(0,evidence[0]),true);
assert.deepEqual(normalizeElectricity({page:4,solved:[true,true,true,true]}).solved,[false,false,false,false]);
const partial=normalizeElectricity({page:3,seen:[evidence[0],evidence[1]],solved:[true,true,true,true],settings:[{returnTo:'gnd'},{forward:true,placement:'after'}]});
assert.equal(partial.page,2);assert.deepEqual(partial.solved,[true,true,false,false]);
assert.equal(partial.settings[1].placement,'after');
assert.deepEqual(normalizeElectricity({page:-10,seen:[['evil','open','open']],settings:[{returnTo:'invalid'}]}).seen[0],['open']);
const complete=normalizeElectricity({page:4,seen:evidence,solved:[true,true,true,true]});
assert.ok(complete.solved.every(Boolean));assert.equal(complete.page,4);
assert.deepEqual(normalizeElectricity(),normalizeElectricity(null));
// Learning, story and compiler drafts share storage without overwriting each other.
const values=new Map(),storage={getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)};
writeProgress('workshop',{drafts:{0:{code:'student draft'}}},storage);
writeProgress('electricity',partial,storage);writeProgress('game',{activeCase:'001'},storage);
assert.deepEqual(normalizeElectricity(readProgress(storage).electricity),partial);
assert.equal(readProgress(storage).workshop.drafts[0].code,'student draft');

const wire=(a,b)=>({a,b});
const returnWire=wire('led:C','uno:GND.2');
const normal=[wire('uno:13','r:1'),wire('r:2','led:A'),returnWire];
for(const mask of [0,1,2,3,4,5,6,7]){
  const reversed=normal.map(({a,b},i)=>mask&(1<<i)?wire(b,a):wire(a,b));
  assert.deepEqual(ledCurrentRoute(reversed),normal.map((_,i)=>mask&(1<<i)?-1:1));
}
assert.deepEqual(ledCurrentRoute([wire('uno:12','led:A'),wire('r:2','led:C'),wire('r:1','uno:GND.3')]),[1,-1,1]);
assert.deepEqual(ledCurrentRoute([wire('uno:5V','r:2'),wire('r:1','led:A'),returnWire]),[1,1,1]);
assert.deepEqual(ledCurrentRoute([...normal,wire('r:2','button:1.r'),wire('uno:2','button:2.l')]),[1,1,1,0,0]);
const viaBoard=[wire('uno:13','bb:a1'),wire('r:1','bb:e1'),normal[1],returnWire,wire('bb:b1','bb:c1')];
assert.deepEqual(ledCurrentRoute(viaBoard,false,true),[1,-1,1,1,0]);
assert.deepEqual(ledCurrentRoute(viaBoard),[0,0,0,0,0]);
const switched=[normal[0],wire('r:2','button:1.l'),wire('button:2.r','led:A'),returnWire];
assert.deepEqual(ledCurrentRoute(switched),[0,0,0,0]);
assert.deepEqual(ledCurrentRoute(switched,true),[1,1,1,1]);
for(const invalid of [
  normal.slice(0,2),
  [normal[0],wire('r:2','led:C'),wire('led:A','uno:GND.2')],
  [...normal,wire('uno:5V','uno:GND.2')],
  [...normal,wire('r:1','r:2')],
  [...normal,wire('led:A','led:C')],
  [wire('uno:13','led:A'),returnWire],
])assert.deepEqual(ledCurrentRoute(invalid),invalid.map(()=>0));
console.log('PASS current follows live LED wiring in either drawing direction, through button and breadboard, excluding dead ends and invalid circuits.');
for(const circuit of [
  [wire('uno:13','r:1'),wire('r:2','led:A'),wire('led:C','uno:GND.2')],
  [wire('uno:13','led:A'),wire('led:C','r:2'),wire('r:1','uno:GND.3')],
])assert.equal(inspectCircuit(circuit).led?.source,'uno:13');
assert.equal(inspectCircuit([wire('uno:13','led:A'),wire('led:C','uno:GND.2')]).error?.includes('резистора'),true);
const bridgedLED=inspectCircuit([...normal,wire('led:A','led:C')]);
assert.equal(bridgedLED.led,null);
assert.match(bridgedLED.error,/равно нулю/);
assert.equal(inspectCircuit([wire('uno:13','r:1')]).reason.includes('Подключи Arduino D13'),false);
console.log('PASS electricity experiments, current/polarity/return paths, power versus GPIO, evidence-gated progress, storage merge and both resistor placements on the real workbench.');
