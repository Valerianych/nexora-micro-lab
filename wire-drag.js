// Coordinates stay local to the same scrollable stage as the finished wires.
export function wirePath(x1,y1,x2,y2){
  const middle=(x1+x2)/2;
  return `M ${x1},${y1} C ${middle},${y1} ${middle},${y2} ${x2},${y2}`;
}

export function enableWireDrag({board,stage,svg,pins,enabled,color,start,finish,tap}){
  const preview=document.createElementNS(svg.namespaceURI,'path');
  preview.setAttribute('class','wire-preview');
  preview.setAttribute('aria-hidden','true');
  let drag=null,skipClick=null,touchRelease=null,frame;

  function end(commit=false){
    if(!drag)return;
    const {from,target,started}=drag;
    drag=null;
    cancelAnimationFrame(frame);
    preview.remove();
    target?.btn.classList.remove('wire-target');
    if(started)finish(from,commit&&enabled()?target?.id:null);
  }

  function update(){
    if(!enabled())return end();
    const {x,y,from,touch}=drag;
    const bounds=board.getBoundingClientRect();
    const inside=x>=bounds.left&&x<bounds.right&&y>=bounds.top&&y<bounds.bottom;
    const area=stage.getBoundingClientRect();
    let source,target,distance=touch?22:14;
    for(const [id,{btn}] of pins){
      const rect=btn.getBoundingClientRect();
      if(!rect.width||!rect.height)continue;
      const cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
      if(id===from)source={x:cx,y:cy};
      if(!inside||cx<bounds.left||cx>=bounds.right||cy<bounds.top||cy>=bounds.bottom)continue;
      const d=Math.hypot(x-cx,y-cy);
      if(d<distance){target={id,btn,x:cx,y:cy};distance=d;}
    }
    if(!source)return end();
    // Dropping back on the starting leg must not snap to its neighbour.
    if(target?.id===from)target=null;
    if(drag.target?.btn!==target?.btn){
      drag.target?.btn.classList.remove('wire-target');
      target?.btn.classList.add('wire-target');
    }
    drag.target=target;
    preview.setAttribute('d',wirePath(source.x-area.left,source.y-area.top,(target?.x??x)-area.left,(target?.y??y)-area.top));
    if(!preview.isConnected)svg.append(preview);
    // Hold near an edge to reveal off-screen contacts. Stop when one is in reach.
    if(inside&&!target){
      const delta=(pos,min,max)=>pos<min+28?-9:pos>max-28?9:0;
      const left=board.scrollLeft,top=board.scrollTop;
      board.scrollBy(delta(x,bounds.left,bounds.right),delta(y,bounds.top,bounds.bottom));
      if(board.scrollLeft!==left||board.scrollTop!==top)frame=requestAnimationFrame(update);
    }
  }

  stage.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||drag)return;
    skipClick=null;
    const btn=e.target.closest('button[data-pin]');
    if(!btn||!enabled())return;
    btn.setPointerCapture(e.pointerId);
    drag={from:btn.dataset.pin,btn,id:e.pointerId,x:e.clientX,y:e.clientY,touch:e.pointerType==='touch'};
  });
  stage.addEventListener('pointermove',e=>{
    if(e.pointerId!==drag?.id)return;
    if(!drag.started){
      if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<(drag.touch?8:4))return;
      if(!enabled())return end();
      drag.started=true;
      skipClick=drag.btn;
      start(drag.from);
      preview.setAttribute('stroke',color());
    }
    drag.x=e.clientX;drag.y=e.clientY;
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(update);
  });
  stage.addEventListener('pointerup',e=>{
    if(e.pointerId!==drag?.id)return;
    if(drag.touch)touchRelease={x:e.clientX,y:e.clientY,time:e.timeStamp};
    if(drag.touch&&!drag.started&&enabled()){
      // Some mobile browsers omit click for a small contact next to a wire.
      // Use the captured touch target once, even when a click follows.
      skipClick=drag.btn;
      tap(drag.from);
    }else if(drag.started){
      drag.x=e.clientX;drag.y=e.clientY;
      cancelAnimationFrame(frame);
      update();
    }
    end(true);
  });
  for(const event of ['pointercancel','lostpointercapture']){
    stage.addEventListener(event,e=>{if(e.pointerId===drag?.id)end();});
  }
  window.addEventListener('blur',()=>end());
  document.addEventListener('keydown',e=>{if(e.key==='Escape')end();});
  // WebKit can retarget the compatibility click to a different control if
  // feedback changes the sticky bar height during a pin's pointerup.
  window.addEventListener('pointerdown',()=>{touchRelease=null;},true);
  window.addEventListener('click',e=>{
    const up=touchRelease;
    touchRelease=null;
    if(!up||!e.detail||e.timeStamp-up.time>550||Math.hypot(e.clientX-up.x,e.clientY-up.y)>24)return;
    e.stopPropagation();
    e.preventDefault();
  },true);
  // Captured pointerup can produce a click on the starting button. Keep
  // ordinary clicks, keyboard activation and the two-tap workflow intact.
  stage.addEventListener('click',e=>{
    if(e.detail&&skipClick?.contains(e.target)){
      skipClick=null;
      e.stopPropagation();
      e.preventDefault();
    }
  },true);
}
