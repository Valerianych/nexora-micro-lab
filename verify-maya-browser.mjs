import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {chromium,webkit} from 'playwright';

const port=process.env.NEXORA_TEST_PORT||'8096';
const url=process.argv[2]||'http://127.0.0.1:'+port+'/';
const out=process.env.NEXORA_TEST_ARTIFACTS;
const fixture={version:1,game:{started:true,activeCase:'001',introDone:true,room:'workshop',unlocked:['briefing','workshop'],
  tookResistor:true,inspectedResistor:true,view:'workbench',workbenchIndex:0,caseOne:{checks:['power','program','circuit'],verdict:'circuit'}},
  electricity:{seen:[['open','5v','gnd'],['reverse','before','after'],['0','220','1000'],['5v','d12','d13']],solved:[true,true,true,true]},
  workshop:{activeIndex:0,mode:'repair',drafts:{}}};
let server;
if(!process.argv[2]){
  server=spawn(process.execPath,['serve.mjs'],{env:{...process.env,PORT:port},stdio:['ignore','pipe','pipe']});
  await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);server.once('exit',code=>reject(Error('server exit '+code)));});
}
if(out)await mkdir(out,{recursive:true});

async function verify(width){
  const mobile=width<600;
  const browser=mobile&&process.env.NEXORA_WEBKIT?await webkit.launch():await chromium.launch({executablePath:process.env.NEXORA_BROWSER_PATH||undefined});
  const page=await browser.newPage({isMobile:mobile,hasTouch:mobile,viewport:{width,height:mobile?844:900},reducedMotion:width===320?'reduce':'no-preference'});
  const errors=[];
  let compilerRequests=0,interrupted=false;
  const interruptedPath='/avr/assets/fs/arduino/core/new.h';
  page.on('request',r=>{if(r.url().includes('/avr/worker.js'))compilerRequests++;});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{
    if(interrupted&&r.status()===503&&r.url().endsWith(interruptedPath))return;
    if(r.status()>=400)errors.push([r.status(),r.url()]);
  });
  page.setDefaultTimeout(10000);
  const el=sel=>page.locator(sel),tap=locator=>mobile?locator.tap():locator.click();
  const pin=id=>el('.pin[data-pin="'+id+'"]');
  const menuItem=label=>tap(el('#maya-content button').filter({hasText:label}).first());
  const line=text=>el('#maya-line').filter({hasText:text}).waitFor();
  const shot=async label=>{if(out)await page.screenshot({path:out+'/mentor-'+width+'-'+label+'.png'});};
  const state=()=>page.evaluate(()=>window.nexoraWorkshop.getState());
  const hints=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('nexora-progress-v1')).study?.cases?.['001']?.hints||0);
  async function clearPins(){
    await page.waitForFunction(()=>!document.querySelector('#maya-actor').classList.contains('is-walking'));
    assert.equal(await page.evaluate(()=>document.body.scrollWidth<=innerWidth+1),true);
    const collisions=await page.evaluate(()=>{
      const actors=['#maya-actor','#maya-speech'].map(sel=>document.querySelector(sel).getBoundingClientRect());
      return [...document.querySelectorAll('.part:not([hidden]) :is(.pin,.pin-label,.part-title,.press-button)')].filter(n=>{
        const b=n.getBoundingClientRect();
        return actors.some(a=>b.left<a.right&&b.right>a.left&&b.top<a.bottom&&b.bottom>a.top);
      }).map(n=>n.textContent);
    });
    assert.deepEqual(collisions,[]);
  }
  try{
    await page.addInitScript(data=>{
      if(!localStorage.getItem('nexora-progress-v1'))localStorage.setItem('nexora-progress-v1',JSON.stringify(data));
    },fixture);
    await page.goto(url,{timeout:60000});
    await line('D13');
    if(mobile)await el('#board').evaluate(el=>el.scrollIntoView({block:'center'}));
    await clearPins();await shot('start');
    const before=await state();
    await tap(el('#maya-actor'));await menuItem('Экскурсия');
    await menuItem('Мультиметр');await menuItem('Показать на верстаке');
    await el('#meter-toggle.maya-target').waitFor();
    assert.deepEqual(await state(),before);
    assert.equal(await hints(),0);
    await tap(pin('uno:5V'));await line('постоянно');
    assert.equal(await el('#maya-actor').getAttribute('data-pose'),'think');
    await tap(el('#maya-call'));await menuItem('Объясни');
    assert.match(await el('#maya-content p').innerText(),/напряжение/);
    await tap(el('#maya-close'));assert.equal(await hints(),1);
    await tap(pin('uno:5V'));await line('D13');
    const x=(await el('#maya-actor').boundingBox()).x;
    if(mobile){
      await tap(pin('uno:13'));await line('ограничит');
      await tap(el('#maya-locate'));
      await page.waitForFunction(()=>document.querySelector('#board').scrollLeft>100);
      assert.equal(await pin('uno:13').getAttribute('aria-pressed'),'true');
      assert.equal((await state()).wires.length,0);
      await tap(pin('r:1'));
    }else{
      await pin('uno:13').dragTo(pin('r:1'));
    }
    await line('светодиод');
    await clearPins();await shot('wired');
    if(mobile)assert.ok(await page.evaluate(()=>document.querySelector('#maya-layer').getBoundingClientRect().top>=document.querySelector('.bench-bar').getBoundingClientRect().bottom),'full mobile guide stays below the controls');
    if(!mobile)assert.ok(Math.abs((await el('#maya-actor').boundingBox()).x-x)>100);
    if(width===320)assert.equal(await el('#maya-actor').evaluate(n=>n.getAnimations({subtree:true}).length),0);
    // An unfinished circuit is not a mistake. Putting C on the positive
    // side is. The marked lead must stay selectable after a redraw.
    const markers=el('.maya-fault-pin,.maya-fault-wire,.maya-fault-line');
    assert.equal(await markers.count(),0);
    await tap(pin('r:2'));await tap(pin('led:C'));await line('катод C');
    const wrong=await state();
    assert.equal(await hints(),1);
    assert.equal(await el('.pin.maya-fault-pin').getAttribute('data-pin'),'led:C');
    assert.match(await el('#wire-list .maya-fault-wire').textContent(),/Резистор 2.*Светодиод C/);
    if(mobile)await tap(el('#maya-locate'));
    else await el('[data-part="r"] .part-title').press('ArrowDown');
    await clearPins();await shot('fault');
    const lead=el('#wires .maya-fault-wire');
    assert.equal(await lead.locator('.maya-fault-line').getAttribute('d'),await lead.locator('.wire-hit').getAttribute('d'));
    await tap(el('#maya-why'));await el('.maya-evidence').waitFor();
    assert.match(await el('.maya-evidence').innerText(),/Резистор 2 ↔ Светодиод C/);
    assert.match(await el('#maya-content p').innerText(),/анода A/);
    await shot('why');await menuItem('Показать на верстаке');
    assert.deepEqual((await state()).wires,wrong.wires);
    assert.equal(await hints(),2);
    await clearPins();
    const point=await lead.locator('.wire-hit').evaluate(path=>{
      for(const ratio of [.5,.65,.8,.35,.2]){
        const {x,y}=path.getPointAtLength(path.getTotalLength()*ratio).matrixTransform(path.getScreenCTM());
        if(document.elementFromPoint(x,y)===path)return {x,y};
      }
    });
    assert.ok(point,'a tap must hit the original wire through the marker');
    if(mobile)await page.touchscreen.tap(point.x,point.y);else await page.mouse.click(point.x,point.y);
    await tap(el('#delete-selected-wire'));await line('светодиод');
    assert.equal(await markers.count(),0);
    assert.equal((await state()).wires.length,1);
    await tap(pin('r:2'));await line('анод');
    if(mobile)await tap(el('#maya-locate'));
    await tap(pin('led:A'));await line('GND');
    assert.equal(await markers.count(),0);
    await tap(el('#check'));await line('разомкнута');
    assert.deepEqual((await el('.pin.maya-gap').evaluateAll(ns=>ns.map(n=>n.dataset.pin))).sort(),['led:C','uno:GND.2']);
    assert.equal(await el('.maya-fault-wire').count(),0);
    if(mobile)assert.ok(await page.evaluate(()=>document.querySelector('#maya-layer').getBoundingClientRect().top>=document.querySelector('.bench-bar').getBoundingClientRect().bottom),'Maya is visible below long diagnostics');
    await clearPins();
    await shot('gap');
    await tap(pin('led:C'));await line('катод');
    if(mobile)await tap(el('#maya-locate'));
    await tap(pin('uno:GND.2'));await line('замкнута');
    assert.equal(await markers.count(),0);
    assert.deepEqual((await state()).wires.map(w=>[w.a,w.b]),[['uno:13','r:1'],['r:2','led:A'],['led:C','uno:GND.2']]);
    await clearPins();
    await tap(el('#run'));
    await el('#feedback.success').waitFor({timeout:20000});
    assert.equal(compilerRequests,0,'the first sketch runs with no compiler downloads');
    await line('Есть нужный сигнал');
    await page.waitForFunction(()=>!document.querySelector('.led-readout.lit')&&!document.querySelector('#wires.has-current'));
    await page.waitForFunction(()=>document.querySelector('.led-readout.lit')&&document.querySelector('#wires.has-current'));
    const arrows=await page.evaluate(async()=>{
      const flows=[...document.querySelectorAll('#wires .wire-flow')];
      const arrow=flows[0].querySelector('.flow-arrow');
      const getDistance=()=>getComputedStyle(arrow).offsetDistance;
      const first=getDistance();
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      return {
        moving:first!==getDistance(),
        matches:flows.every(g=>getComputedStyle(g).display!=='none'&&getComputedStyle(g).pointerEvents==='none'&&
          g.querySelector('.flow-rail').getAttribute('d')===g.parentElement.querySelector('.wire-visible').getAttribute('d')),
        count:flows.length
      };
    });
    assert.deepEqual(arrows,{moving:width!==320,matches:true,count:3});
    await shot('signal');
    if(mobile)assert.ok(await page.evaluate(()=>{
      const led=document.querySelector('[data-part="led"]').getBoundingClientRect();
      const board=document.querySelector('#board').getBoundingClientRect();
      return led.left>=board.left&&led.right<=board.right&&led.bottom<=innerHeight;
    }),'the external LED is in view after starting on a phone');
    await tap(el('#stop'));await line('замкнута');
    assert.equal(await el('#wires .wire-flow:visible').count(),0);
    if(!mobile){
      if(server){
        // Simulate the Pages outage we saw on the first cold compiler load.
        await page.context().route('**'+interruptedPath,route=>{
          interrupted=true;
          return route.fulfill({status:503,body:'Temporarily unavailable'});
        },{times:1});
        await el('#code-editor .cm-content').fill(before.code.replaceAll('delay(500)','delay(250)'));
        await tap(el('#run'));
        await el('#feedback.error').filter({hasText:'250 мс'}).waitFor({timeout:30000});
        assert.ok(interrupted&&compilerRequests===2,'retry one network failure and execute the edited sketch');
        await tap(el('#stop'));
      }
      await tap(el('#undo'));await line('GND');
      await tap(el('#maya-call'));await menuItem('Помоги найти');
      assert.match(await el('#maya-content p').innerText(),/земли|возвращается/);
      await page.keyboard.press('Escape');
      assert.equal(await hints(),3);
    }
    await tap(el('#maya-call'));await menuItem('Попробую самостоятельно');
    await el('#maya-layer').waitFor({state:'hidden'});
    await page.reload();await el('#maya-call').waitFor();
    assert.ok(await el('#maya-layer').isHidden());
    await tap(el('#maya-call'));await menuItem('Вернуть Маю');await el('#maya-line').waitFor();
    if(!mobile){
      for(const index of [1,3,8,9,13,0]){
        await page.evaluate(i=>window.nexoraWorkshop.open(i),index);
        await el('#maya-call').waitFor();
        if(index===1)await el('#maya-line').waitFor();
        if(index===3||index===8)await el('#maya-speech').waitFor({state:'hidden'});
        if(index===8||index===13){
          await tap(el('#maya-call'));
          assert.equal(await el('#maya-help .maya-hint,.maya-tour').count(),0);
          await menuItem('проверить себя');
          await page.keyboard.press('Escape');
        }
      }
      await page.evaluate(()=>window.nexoraWorkshop.close());
      assert.equal(await el('#maya-help').isVisible(),false);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS Maya, '+width+'px, '+browser.browserType().name()+': guidance, manual wiring, help, progress and opt-out');
  }catch(e){console.error(errors);await shot('failure');throw e;}
  finally{await browser.close();}
}
try{for(const width of [1536,390,320])await verify(width);}
finally{server?.kill();}
