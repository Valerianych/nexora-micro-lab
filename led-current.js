import {inspectCircuit,nets} from './engine.js';

// The caller gates this route with the *external* LED state, not the Uno's L.
// +1 follows the student's stroke, -1 follows it backwards. Collapse permanent
// links first so a dangling wire or a jumper inside one bus never lights up.
export function ledCurrentRoute(wires,pressed=false,breadboard=false){
  const off=wires.map(()=>0);
  const {led,error,n}=inspectCircuit(wires,pressed,breadboard);
  if(!led||error||n.same('led:A','led:C')||n.same(led.source,'uno:GND.2'))return off;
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
  const route=off.slice();
  function trace(a,b){
    const start=root(a),end=root(b);
    const queue=[start],via=new Map([[start,null]]);
    for(const node of queue){
      if(node===end)break;
      for(const edge of edges.get(node)||[]){
        if(via.has(edge.to))continue;
        via.set(edge.to,edge);
        queue.push(edge.to);
      }
    }
    if(!via.has(end))return false;
    for(let node=end;node!==start;){
      const edge=via.get(node);
      if(route[edge.index])return false;
      route[edge.index]=edge.direction;
      node=edge.from;
    }
    return true;
  }
  if(!trace(led.source,'led:A')||!trace('led:C','uno:GND.2')||!route[resistor])return off;
  return route.slice(0,resistor);
}
