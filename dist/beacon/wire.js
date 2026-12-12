import {wireFlow} from '../wire-flow.js';

export function bindWire(select){
  const one=selector=>document.querySelector(selector);
  const device=one('.device');
  const ports=[...document.querySelectorAll('.ports button')];
  let selected=null,drag=null,locked=false;
  function renderWire(){
    const box=device.getBoundingClientRect();
    if(!box.width)return;
    const resistance=one('.resistor').getBoundingClientRect();
    const led=one('.lamp').getBoundingClientRect();
    const ground=one('.ground svg').getBoundingClientRect();
    const left=resistance.left-box.left;
    const mid=resistance.top-box.top+resistance.height/2;
    const span=one('.ports').offsetWidth;
    const tip=one('#plug');
    one('#leg').setAttribute('d','M'+(resistance.right-box.left-1)+' '+mid+' H'+(led.left-box.left+1)+' M'+(led.right-box.left-1)+' '+mid+' H'+(ground.left+ground.width/2-box.left));
    let shape;
    if(drag){
      const x=drag.clientX-box.left,y=drag.clientY-box.top;
      tip.setAttribute('transform','translate('+x+' '+y+')');
      shape='M'+(x+26)+' '+y+' C'+(x+75)+' '+(y-55)+' '+(left-40)+' '+mid+' '+left+' '+mid;
    }else if(selected){
      const point=selected.querySelector('.socket').getBoundingClientRect();
      const x=point.left-box.left+point.width/2;
      const y=point.top-box.top+point.height/2;
      const turn=Math.min(35,(left-x)*.24);
      tip.setAttribute('transform','translate('+x+' '+y+') rotate(-90)');
      shape='M'+x+' '+(y-28)+' C'+x+' '+(y-28-turn)+' '+(left-36)+' -16 '+(left-27)+' '+(mid-21)+' Q'+(left-25)+' '+mid+' '+left+' '+mid;
    }else{
      const x=span+Math.max(2,Math.min((left-span)*.26,left-span-40));
      const y=mid-39;
      tip.setAttribute('transform','translate('+x+' '+y+') rotate(18)');
      shape='M'+(x+26)+' '+(y+8.5)+' C'+(left-8)+' '+(y+12)+' '+(left-32)+' '+mid+' '+left+' '+mid;
    }
    one('#plug-pin').style.display=selected&&!drag?'none':'';
    one('#wire-shape').setAttribute('d',shape);
    const flow=one('#beacon-current');
    flow.replaceChildren();
    if(selected&&!drag)flow.append(wireFlow(one('#wire-shape')),wireFlow(one('#leg')));
  }
  const plug=one('#plug');
  function touchedPort(event){
    return ports.find(port=>{
      const rect=port.getBoundingClientRect();
      return event.clientX>=rect.left&&event.clientX<=rect.right&&event.clientY>=rect.top&&event.clientY<=rect.bottom;
    });
  }
  plug.addEventListener('pointerdown',event=>{
    if(locked||drag||event.button!==0)return;
    plug.setPointerCapture(event.pointerId);
    plug.classList.add('dragging');
    drag=event;renderWire();
  });
  plug.addEventListener('pointermove',event=>{
    if(event.pointerId!==drag?.pointerId)return;
    const hover=touchedPort(event);
    for(const port of ports)port.classList.toggle('over',port===hover);
    drag=event;renderWire();
  });
  function release(event){
    if(event.pointerId!==drag?.pointerId)return;
    drag=null;
    plug.classList.remove('dragging');
    for(const port of ports)port.classList.remove('over');
    const target=event.type==='pointerup'&&touchedPort(event);
    if(target)select(target);
    else renderWire();
  }
  plug.addEventListener('pointerup',release);
  plug.addEventListener('pointercancel',release);
  plug.addEventListener('lostpointercapture',release);

  new ResizeObserver(renderWire).observe(device);
  return (port,fixed)=>{
    selected=port;
    locked=fixed;
    drag=null;
    plug.classList.remove('dragging');
    for(const button of ports){
      button.classList.remove('over');
      button.classList.toggle('attached',button===selected);
    }
    renderWire();
  };
}
