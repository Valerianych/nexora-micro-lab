import {mayaFigure} from './maya-figure.js';
import {mentorHint,mentorLevel,toolsTour} from './maya-guidance.js';
import {displayPin} from './circuit-labels.js';

const $=id=>document.getElementById(id);
const quietKey='nexora-maya-quiet';
const controls={run:'run',check:'check',undo:'undo',code:'code-editor',meter:'meter-toggle',trace:'signal-monitor'};
const needsHelp=tip=>!!(tip?.fault||tip?.finding&&!tip.finding.ok);
const locateLabel=tip=>tip.finding?.line?'Показать строку '+tip.finding.line:'Показать на верстаке';

// Use the real positions after dragging or resizing. A wire's bounding rectangle
// would rule out most of the board, so sample points along its curved path.
function freeSpot(stage,board,target,actor,speech,stroll){
  const origin=stage.getBoundingClientRect();
  const boxes=[];
  for(const node of stage.querySelectorAll('.part,.pin,.pin-label,.press-button,.wire-tools,.breadboard-panel')){
    const b=node.getBoundingClientRect();
    if(b.width&&b.height)boxes.push([b.left-origin.left,b.top-origin.top,b.right-origin.left,b.bottom-origin.top]);
  }
  for(const path of stage.querySelectorAll('.wire-visible')){
    const len=path.getTotalLength();
    for(let d=0;d<len;d+=16){
      const {x,y}=path.getPointAtLength(d);
      boxes.push([x-6,y-6,x+6,y+6]);
    }
  }
  const right=board.scrollLeft+board.clientWidth, bottom=board.scrollTop+board.clientHeight;
  const rect=target?.getBoundingClientRect();
  const tx=rect?rect.left+rect.width/2-origin.left:stroll?right:board.scrollLeft+175;
  const ty=rect?rect.top+rect.height/2-origin.top:board.scrollTop+140;
  const aw=actor.offsetWidth,ah=actor.offsetHeight,sw=speech.offsetWidth,sh=speech.offsetHeight;
  const x0=board.scrollLeft+6,y0=board.scrollTop+6;
  const fits=(x,y,w,h)=>x>=x0&&y>=y0&&x+w<=right-5&&y+h<=bottom-5&&
    !boxes.some(([l,t,r,b])=>x<r+5&&x+w>l-5&&y<b+5&&y+h>t-5);
  let best,solo;
  for(let y=y0;y+ah<=bottom-5;y+=14){
    for(let left=x0;left+aw<=right-5;left+=14){
      if(!fits(left,y,aw,ah))continue;
      const dx=tx-left-aw/2,dy=ty-y-ah*.42;
      const distance=Math.hypot(dx,dy)+Math.max(0,48-Math.abs(dx));
      if(!solo||distance<solo.score)solo={left,y,dx,dy,score:distance};
      if(!sw||distance>=best?.score)continue;
      // Check the two silhouettes separately. A wire can pass below the
      // shorter balloon while Maya stands beside it, even on a laptop.
      for(const side of [-1,1]){
        const bubbleLeft=side===-1?left-sw-4:left+aw+4;
        const score=distance+(side===Math.sign(dx)?65:0);
        if(score>=best?.score)continue;
        for(const bubbleTop of [y+(ah-sh)/2,y,y+ah-sh]){
          if(!fits(bubbleLeft,bubbleTop,sw,sh))continue;
          best={left,y,dx,dy,score,bubbleLeft,bubbleTop};
          break;
        }
      }
    }
  }
  return best||solo;
}

export function mountMaya({board,stage,pins,read,markCode}){
  const layer=document.createElement('div');
  layer.id='maya-layer';
  layer.hidden=true;
  layer.innerHTML=`
    <button id="maya-actor" type="button" aria-label="Спросить Маю" aria-haspopup="dialog" title="Спросить Маю">${mayaFigure}</button>
    <div id="maya-speech">
      <div class="maya-options">
        <button type="button" id="maya-ask" aria-haspopup="dialog">Мая <span>Спросить ↗</span></button>
        <button type="button" id="maya-why" aria-haspopup="dialog" hidden>Почему?</button>
        <button type="button" id="maya-locate">Показать</button>
      </div>
      <button type="button" id="maya-dismiss" aria-label="Скрыть реплику Маи">×</button>
      <div id="maya-line" role="status" aria-live="polite"></div>
    </div>`;
  stage.append(layer);
  const actor=$('maya-actor'),speech=$('maya-speech'),line=$('maya-line');
  const call=document.createElement('button');
  call.type='button';call.id='maya-call';call.setAttribute('aria-haspopup','dialog');
  call.innerHTML='<span class="maya-portrait" aria-hidden="true"></span>Мая';
  call.title='Спросить Маю';
  const dialog=document.createElement('dialog');
  dialog.id='maya-help';
  dialog.setAttribute('aria-labelledby','maya-title');
  dialog.innerHTML=`
    <header><span class="maya-portrait" aria-hidden="true"></span><div><small>НАСТАВНИЦА · NEXORA</small><h2 id="maya-title">Мая</h2></div>
      <button type="button" aria-label="Закрыть" id="maya-close">×</button></header>
    <div id="maya-content"></div>`;
  document.body.append(dialog);
  const content=$('maya-content');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let active=false,quiet=false,level,esp,dragging=false,tip,highlight,position,compact,fault;
  const codeNote=document.createElement('button');
  codeNote.type='button';codeNote.id='maya-code-note';codeNote.hidden=true;
  codeNote.setAttribute('aria-haspopup','dialog');
  $('code-editor').after(codeNote);
  let layoutFrame,reactFrame,idleTimer,poseTimer,walkTimer,highlightTimer;
  try{quiet=localStorage.getItem(quietKey)==='1';}catch{}

  function destination(key){
    if(esp)return $(key==='code'?'esp-editor':'esp-'+key);
    return pins.get(key)?.btn||$(controls[key])||stage.querySelector('.part[data-part="'+key+'"]');
  }
  function unmark(){
    clearTimeout(highlightTimer);
    highlight?.classList.remove('maya-target');
    highlight=null;
    if(!codeNote.hidden){markCode(null);codeNote.hidden=true;}
    call.classList.remove('has-fault');
    call.title='Спросить Маю';
    if(!fault)return;
    fault=null;
    for(const node of stage.querySelectorAll('.maya-fault-pin'))node.classList.remove('maya-fault-pin','maya-gap');
    for(const node of document.querySelectorAll('.maya-fault-wire')){
      node.classList.remove('maya-fault-wire');
      node.querySelector('.maya-fault-line')?.remove();
    }
  }
  // SVG groups are replaced whenever a part moves. Apply the marker to the
  // new geometry and leave the existing hit area and wire colour intact.
  function paintWires(){
    if(!fault)return;
    const groups=stage.querySelectorAll('.wire-group');
    for(const i of fault.indices){
      const group=groups[i];
      if(!group||group.classList.contains('maya-fault-wire'))continue;
      const wire=group.querySelector('.wire-visible');
      const line=wire.cloneNode(false);
      line.setAttribute('class','maya-fault-line');
      line.setAttribute('aria-hidden','true');
      wire.before(line);
      group.classList.add('maya-fault-wire');
    }
  }
  function mark(key,explicit,issue=null,finding=null){
    unmark();
    if(issue)key=issue.pins[0];
    const node=destination(key);
    if(!node?.getClientRects().length)return;
    if(issue){
      fault=issue;
      call.classList.add('has-fault');
      call.title='Мая · Разобрать подключение';
      for(const pin of issue.pins){
        const contact=destination(pin);
        if(!contact)continue;
        contact.classList.add('maya-fault-pin');
        contact.classList.toggle('maya-gap',issue.kind==='gap');
      }
      paintWires();
      for(const i of issue.indices)$('wire-list').children[i]?.classList.add('maya-fault-wire');
    }else if(finding?.range){
      call.classList.add('has-fault');
      call.title='Мая · Разобрать строку '+finding.line;
      codeNote.textContent='Мая · Строка '+finding.line+'. '+finding.message+' Почему?';
      codeNote.hidden=false;
      markCode(finding,explicit);
    }else{
      highlight=node;
      node.classList.add('maya-target');
    }
    if(explicit){
      const behavior=compact||reduced.matches?'instant':'smooth';
      if(compact&&!layer.hidden&&stage.contains(node)){
        const box=node.getBoundingClientRect(),origin=stage.getBoundingClientRect();
        const left=box.left-origin.left+(box.width-board.clientWidth)/2;
        const top=box.top-origin.top+(box.height-board.clientHeight)/2;
        board.scrollTo({left,top,behavior});
        const bar=$('feedback').closest('.bench-bar');
        const offset=getComputedStyle(bar).position==='sticky'?bar.offsetHeight+8:8;
        const topOfTip=layer.getBoundingClientRect().top;
        const pinBottom=node.getBoundingClientRect().bottom;
        window.scrollBy({top:Math.max(topOfTip-offset,pinBottom-innerHeight+22),behavior});
      }else if(!node.closest('.bench-bar')||node.getBoundingClientRect().bottom>innerHeight||node.getBoundingClientRect().top<0){
        node.scrollIntoView({block:'center',inline:'center',behavior});
      }
    }
    if(!issue&&!finding?.range)highlightTimer=setTimeout(unmark,explicit?8000:4600);
  }
  function pose(value){
    clearTimeout(poseTimer);
    actor.dataset.pose=value;
  }
  function endWalk(){
    clearTimeout(walkTimer);
    actor.classList.remove('is-walking');
    actor.classList.toggle('face-left',!!position&&position.dx<0);
  }
  function dock(inStrip){
    if(compact===inStrip)return;
    compact=inStrip;
    position=null;
    layer.classList.toggle('compact',inStrip);
    if(inStrip){
      board.before(layer);
      endWalk();
      actor.style.removeProperty('--angle');
    }else stage.append(layer);
  }
  function layout(){
    if(dragging)return;
    if(!active||quiet||esp||!board.clientWidth){layer.hidden=true;return;}
    const small=board.clientWidth<660;
    layer.classList.toggle('narrow',!small&&board.clientWidth<813);
    dock(small);
    layer.hidden=small&&!tip;
    if(layer.hidden)return;
    speech.hidden=!tip;
    if(small)return;
    const stroll=actor.dataset.pose==='coffee';
    const target=!stroll&&tip&&destination(tip.fault?.pins[0]||tip.target);
    const spot=freeSpot(stage,board,target||null,actor,speech,stroll);
    // Keep "Почему?" available even when a student has filled the desk.
    if(needsHelp(tip)&&spot?.bubbleLeft==null){dock(true);return;}
    if(!spot){layer.hidden=true;position=null;return;}
    const {left,y,dx,dy,bubbleLeft,bubbleTop}=spot;
    const distance=position?Math.hypot(position.left-left,position.y-y):0;
    const duration=!reduced.matches&&distance>42?Math.min(1100,300+distance*1.35):0;
    if(distance||!position){
      endWalk();
      actor.style.setProperty('--travel',duration+'ms');
      if(duration){
        actor.classList.add('is-walking');
        actor.classList.toggle('face-left',left<position.left);
        walkTimer=setTimeout(endWalk,duration);
      }
      actor.style.left=left+'px';actor.style.top=y+'px';
    }
    position=spot;
    if(!actor.classList.contains('is-walking'))endWalk();
    actor.style.setProperty('--angle',Math.max(-51,Math.min(64,Math.atan2(dy,Math.abs(dx))*180/Math.PI))+'deg');
    if(bubbleLeft==null){speech.hidden=true;return;}
    speech.style.left=bubbleLeft+'px';speech.style.top=bubbleTop+'px';
    speech.classList.toggle('on-left',bubbleLeft<left);
  }
  function reflow(){
    cancelAnimationFrame(layoutFrame);
    if(active)layoutFrame=requestAnimationFrame(layout);
  }
  function say(next){
    tip=next;
    line.textContent=next?.text||'';
    speech.classList.toggle('has-fault',needsHelp(next));
    $('maya-why').hidden=!needsHelp(next);
    const onBoard=next&&stage.contains(destination(next.fault?.pins[0]||next.target));
    $('maya-locate').hidden=!next?.target||next.pose==='cheer';
    pose(next?.pose==='point'&&!onBoard?'watch':next?.pose||'watch');
    reflow();
  }
  function activity(){
    clearTimeout(idleTimer);
    if(!active||quiet||esp)return;
    if(actor.dataset.pose==='coffee'){pose(tip?.pose||'watch');reflow();}
    idleTimer=setTimeout(()=>{
      if(dragging||dialog.open||document.hidden||read().running||reduced.matches)return;
      pose('coffee');reflow();
      poseTimer=setTimeout(()=>{pose('watch');reflow();},5200);
    },28000);
  }
  // Run once at the end of the interaction, after both pins and the new net
  // have been committed. Never select pins, modify code or award progress.
  function react(event){
    if(!active||esp)return;
    if(quiet){unmark();return;}
    cancelAnimationFrame(reactFrame);
    reactFrame=requestAnimationFrame(()=>{
      if(!active||esp||quiet)return;
      unmark();activity();
      if(level==='observe'){
        say(null);
        return;
      }
      const state=read();
      const failed=event==='error'||event==='inspect'||(event==='run'&&state.error);
      if(level==='request'&&!failed&&event!=='wire'){say(null);return;}
      const next=mentorHint(state,failed&&!state.meter?'error':'next');
      if(next.fault&&!state.meter&&event!=='success'&&event!=='passed'){
        say(next);
        const reveal=compact&&!dragging&&['wire','run','error'].includes(event);
        if(reveal)layout();
        mark(next.target,reveal,next.fault);
        return;
      }
      if(failed&&needsHelp(next)&&!state.meter){
        say(next);
        mark(next.target,false,null,next.finding);
        return;
      }
      if(level==='request'){say(null);return;}
      if(event==='success'||event==='passed'){
        say({target:'check',pose:'cheer',text:event==='passed'?'Работает! Возвращаемся к делу.':'Есть нужный сигнал! Нажми «Проверить», чтобы сдать работу.'});
        poseTimer=setTimeout(()=>pose('watch'),1600);
        return;
      }
      if(level==='ask'&&event!=='open'&&event!=='error'){say(null);return;}
      if(event==='error'&&level==='ask'){
        say({target:'check',pose:'think',text:'Что получилось иначе, чем ты ожидал? Нажми на меня, разберёмся.'});
        return;
      }
      say(next);
      // The last wire often ends at GND on the left edge of a phone. Keep
      // the external LED in view so the first blink is visible immediately.
      if(event==='run'&&compact&&!dragging&&next.target==='trace'){
        const led=destination('led').getBoundingClientRect();
        const bounds=board.getBoundingClientRect();
        if(led.left<bounds.left||led.right>bounds.right){
          const left=led.left-stage.getBoundingClientRect().left+(led.width-board.clientWidth)/2;
          board.scrollTo({left,behavior:reduced.matches?'instant':'smooth'});
        }
      }
      if(level==='guide'&&next.pose==='point'&&pins.has(next.target)&&!state.selected)mark(next.target,false);
    });
  }
  function close(){
    active=false;dragging=false;position=null;tip=null;
    clearTimeout(idleTimer);clearTimeout(poseTimer);
    cancelAnimationFrame(layoutFrame);cancelAnimationFrame(reactFrame);
    unmark();endWalk();
    layer.hidden=true;layer.classList.remove('busy');
    dialog.close();
  }
  function open(){
    close();
    if(!document.body.classList.contains('workbench-open'))return;
    active=true;
    const state=read();
    esp=state.esp;level=mentorLevel(state);
    $(esp?'esp-messages':'feedback').parentElement.prepend(call);
    pose('watch');
    react('open');
  }

  function page(title,description){
    $('maya-title').textContent=title;
    const p=document.createElement('p');p.textContent=description;
    content.replaceChildren(p);
    dialog.scrollTop=0;
  }
  function action(label,fn,style=''){
    const button=document.createElement('button');
    button.type='button';button.textContent=label;button.onclick=fn;button.className=style;
    content.append(button);
    return button;
  }
  function show(next){
    dialog.close();
    if(!quiet&&!esp)say(next);
    mark(next.target,true,next.fault,next.finding);
    activity();
  }
  function showFinding(finding){
    const {line,fragment,actual,expected,checks,exit,measured,route,unusedButton}=finding;
    const box=document.createElement('div');
    box.className='maya-analysis';
    const add=(parent,tag,text,style='')=>{
      const el=document.createElement(tag);
      el.textContent=text;el.className=style;parent.append(el);return el;
    };
    if(route)add(box,'div','✓  '+route,'maya-route');
    if(unusedButton)add(box,'div','Кнопка на D2 в этом цикле не участвует.','maya-unused');
    if(line){
      const row=add(box,'div','','maya-source');
      add(row,'span','Строка '+line);
      add(row,'code',fragment);
    }
    if(actual){
      const row=add(box,'div','','maya-comparison');
      for(const [label,value] of [[measured?'Измерено на LED':'По коду',actual],['По заданию',expected]]){
        const col=add(row,'div','');
        add(col,'span',label);
        add(col,'strong',value);
      }
    }else if(!finding.ok)add(box,'strong',finding.message,'maya-problem');
    if(checks){
      const row=add(box,'div','','maya-counter');
      for(const check of checks)add(row,'code',check+' ✓');
      if(finding.truncated)add(row,'span','…');
      add(row,'code',exit+' ×','maya-exit');
    }
    if(finding.observation)add(box,'div',finding.observation,'maya-unused');
    content.prepend(box);
  }
  function explain(title,next){
    page(next.finding?.title||title,next.explain);
    if(next.finding)showFinding(next.finding);
    if(next.fault){
      const {pins,indices}=next.fault;
      const wires=read().wires;
      const detail=document.createElement('div');
      detail.className='maya-evidence';
      const label=document.createElement('strong');
      label.textContent=next.text;
      detail.append(label);
      const pairs=indices.length?indices.flatMap(i=>wires[i]?[[wires[i].a,wires[i].b]]:[]):[pins];
      for(const pair of pairs){
        const row=document.createElement('div');
        row.textContent=pair.map(displayPin).join(indices.length?' ↔ ':' ⋯ ');
        detail.append(row);
      }
      if(next.reference){
        const row=document.createElement('code');
        row.textContent='Строка '+next.reference.line+' · '+next.reference.fragment;
        detail.append(row);
      }
      content.prepend(detail);
      if(indices.length){
        const edit=document.createElement('small');
        edit.textContent='Чтобы переставить провод, нажми на него, выбери «Удалить провод» и соедини контакты заново.';
        content.append(edit);
      }
    }
    action(locateLabel(next),()=>show(next),'primary').focus({preventScroll:true});
    if(next.reference)action('Сверить со строкой '+next.reference.line,()=>show({...next,target:'code',fault:null,finding:next.reference}));
    action('← Другой вопрос',menu,'muted');
  }
  function tour(){
    page('Где что находится','Выбери, что показать. Подсвечу это прямо на рабочем столе.');
    const grid=document.createElement('div');grid.className='maya-tour';
    content.append(grid);
    for(const [target,title,text] of toolsTour){
      const item=action(title,()=>explain(title,{target,text,explain:text,pose:'point'}));
      grid.append(item);
    }
    action('← Другой вопрос',menu,'muted');
    grid.firstElementChild.focus();
  }
  function menu(){
    if(!active)return;
    const state=read();
    const inspect=!esp&&!state.meter&&!state.selected&&state.wires.length;
    const next=mentorHint(state,inspect?'error':'next');
    page(next.finding?.title||'Мая',next.text);
    if(level!=='observe'){
      const diagnose=()=>explain('Ищем причину',mentorHint(read(),'error'));
      if(needsHelp(next)){
        action('Помоги найти ошибку',diagnose,'maya-hint primary');
        action(locateLabel(next),()=>show(next));
      }else{
        action('Покажи, где это',()=>show(next),'primary');
        action('Объясни, как это работает',()=>explain('Как это работает',next),'maya-hint');
        action('Помоги найти ошибку',diagnose,'maya-hint');
      }
      if(!esp)action('Экскурсия по верстаку',tour);
    }else action('Как проверить себя?',()=>explain('Самопроверка',next));
    if(!esp)action(quiet?'Вернуть Маю на стол':'Попробую самостоятельно',()=>{
      quiet=!quiet;
      try{localStorage.setItem(quietKey,quiet?'1':'0');}catch{}
      dialog.close();unmark();say(null);activity();
      if(!quiet)react('open');else call.focus({preventScroll:true});
    },'muted');
    if(!dialog.open)dialog.showModal();
    content.querySelector('button').focus({preventScroll:true});
  }
  actor.onclick=$('maya-ask').onclick=e=>{e.stopPropagation();menu();};
  $('maya-why').onclick=codeNote.onclick=e=>{
    e.stopPropagation();
    dialog.showModal();
    explain('Разберём цепь',mentorHint(read(),'error'));
  };
  $('maya-locate').onclick=()=>{if(tip)mark(tip.target,true,tip.fault,tip.finding);};
  call.onclick=menu;
  $('maya-close').onclick=()=>dialog.close();
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  $('maya-dismiss').onclick=e=>{e.stopPropagation();unmark();say(null);};
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
  dialog.addEventListener('close',activity);
  window.addEventListener('nexora:mission-change',open);
  window.addEventListener('nexora:program-run',()=>react('run'));
  window.addEventListener('nexora:mission-complete',()=>react('passed'));
  window.addEventListener('nexora:transfer-complete',()=>react('passed'));
  board.addEventListener('scroll',reflow,{passive:true});
  new ResizeObserver(reflow).observe(board);
  board.addEventListener('pointerdown',e=>{
    if(layer.contains(e.target))return;
    dragging=true;layer.classList.add('busy');if(!fault)unmark();
  },true);
  function release(){
    if(!dragging)return;
    dragging=false;layer.classList.remove('busy');reflow();
  }
  window.addEventListener('pointerup',release);
  window.addEventListener('pointercancel',release);
  window.addEventListener('blur',release);
  document.addEventListener('pointerdown',activity,{passive:true});
  document.addEventListener('keydown',e=>{
    activity();
    if(!active||esp||dialog.open)return;
    if(e.target.matches('.part-title'))reflow();
    if(e.key==='Escape'&&!e.target.closest('.cm-editor'))react('pin');
  });
  $('meter-toggle').addEventListener('click',()=>react('meter'));
  $('stop').addEventListener('click',()=>react('stop'));
  return {close,react,reflow,paintWires};
}
