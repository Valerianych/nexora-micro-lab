import {inspectCircuit,nets} from './engine.js';

// Both the animation and Maya follow actual leads, including the internal
// connections of a breadboard or a button. Index wires.length is the resistor.
export function wireTracer(wires,pressed=false,breadboard=false){
  const {root}=nets([],pressed,breadboard);
  const edges=new Map();
  function link(from,to,index,direction){
    if(!edges.has(from))edges.set(from,[]);
    edges.get(from).push({from,to,index,direction});
  }
  // The resistor conducts in either direction. The LED is directional and
  // separates the two searches. Only a complete series path is displayed.
  const resistor=wires.length;
  [...wires,{a:'r:1',b:'r:2'}].forEach(({a,b},index)=>{
    link(root(a),root(b),index,1);
    link(root(b),root(a),index,-1);
  });
  return function trace(a,b,allowResistor=true){
    const start=root(a),end=root(b);
    const queue=[start],via=new Map([[start,null]]);
    for(const node of queue){
      if(node===end)break;
      for(const edge of edges.get(node)||[]){
        if(via.has(edge.to)||(!allowResistor&&edge.index===resistor))continue;
        via.set(edge.to,edge);
        queue.push(edge.to);
      }
    }
    if(!via.has(end))return null;
    const path=[];
    for(let node=end;node!==start;){
      const edge=via.get(node);
      path.push(edge);
      node=edge.from;
    }
    return path.reverse();
  };
}

// +1 follows the student's stroke, -1 follows it backwards. Only a complete
// path through the external LED and resistor can light up.
export function ledCurrentRoute(wires,pressed=false,breadboard=false){
  const off=wires.map(()=>0);
  const {led,error,n}=inspectCircuit(wires,pressed,breadboard);
  if(!led||error||n.same('led:A','led:C')||n.same(led.source,'uno:GND.2'))return off;
  const trace=wireTracer(wires,pressed,breadboard);
  const route=off.slice();
  for(const path of [trace(led.source,'led:A'),trace('led:C','uno:GND.2')]){
    if(!path)return off;
    for(const {index,direction} of path){
      if(route[index])return off;
      route[index]=direction;
    }
  }
  return route[wires.length]?route.slice(0,wires.length):off;
}
