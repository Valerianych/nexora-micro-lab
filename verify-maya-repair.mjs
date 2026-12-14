import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {chromium,webkit} from 'playwright';
import {missions} from './lessons.js';
import {buttonConnections,ledConnections} from './circuit-labels.js';

// Reproduce the handoff from the button circuit to the three-pulse repair.
const port=process.env.NEXORA_TEST_PORT||'8108';
const url=process.argv[2]||'http://127.0.0.1:'+port+'/';
const out=process.env.NEXORA_TEST_ARTIFACTS;
if(out)await mkdir(out,{recursive:true});
const wires=[...ledConnections,...buttonConnections].map(([a,b])=>({a,b,color:'#e04f50'}));
const fixture={version:1,game:{started:true,activeCase:'002',unlockedCases:['001','002'],completedCases:['001'],
  skills:['circuit','variables','types','conditions'],introDone:true,case2Stage:4,case2Reached:4,traceComplete:true,
  room:'server',unlocked:['briefing','workshop','server'],score:145},
  workshop:{completed:[0,1,2],drafts:{3:{wires,code:missions[3].code}}}};
let server;
if(!process.argv[2]){
  server=spawn(process.execPath,['serve.mjs'],{env:{...process.env,PORT:port},stdio:['ignore','pipe','pipe']});
  await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);server.once('exit',code=>reject(Error('server exit '+code)));});
}

async function verify(width){
  const mobile=width<600;
  const browser=mobile&&process.env.NEXORA_WEBKIT?await webkit.launch():await chromium.launch({executablePath:process.env.NEXORA_BROWSER_PATH||undefined});
  const page=await browser.newPage({isMobile:mobile,hasTouch:mobile,viewport:{width,height:mobile?800:900},reducedMotion:'reduce'});
  page.setDefaultTimeout(15000);
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  const el=sel=>page.locator(sel);
  const tap=target=>mobile?target.tap():target.click();
  const ask=async()=>{
    await tap(el('#maya-call'));
    await tap(el('#maya-content button').filter({hasText:'Помоги найти ошибку'}));
    await el('.maya-analysis').waitFor();
  };
  const state=()=>page.evaluate(()=>window.nexoraWorkshop.getState());
  const shot=async label=>{if(out)await page.screenshot({path:out+'/diagnosis-'+width+'-'+label+'.png'});};
  const source=async code=>{
    await el('#code-editor .cm-content').focus();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.insertText(code);
    assert.equal((await state()).code,code);
  };
  const run=async seconds=>{
    await tap(el('#run'));
    await page.waitForFunction(t=>window.nexoraWorkshop.getState().running&&parseFloat(document.querySelector('#sim-time').textContent)>=t,seconds,{timeout:100000});
  };
  try{
    await page.addInitScript(data=>localStorage.setItem('nexora-progress-v1',JSON.stringify(data)),fixture);
    await page.goto(url,{timeout:60000});
    await tap(el('[data-story-action]').filter({hasText:'Исправить код на верстаке'}));
    await el('#maya-call').waitFor();
    const before=await state();
    assert.equal(before.mission,3);assert.deepEqual(before.wires,wires);
    await ask();
    assert.match(await el('.maya-analysis').innerText(),/D13.*резистор.*LED.*GND/);
    assert.match(await el('.maya-unused').innerText(),/D2/);
    assert.equal(await el('.maya-source code').innerText(),'i < 2');
    assert.match(await el('.maya-comparison').innerText(),/По коду.*2 вспышки.*3 вспышки/s);
    assert.equal(await el('.maya-exit').innerText(),'2 < 2 ×');
    assert.ok(await el('#maya-help').evaluate(n=>n.scrollWidth<=n.clientWidth+1&&n.scrollTop===0));
    assert.ok(await el('#maya-close').evaluate(n=>n.getBoundingClientRect().top<document.querySelector('#maya-title').getBoundingClientRect().bottom),'close button stays beside title');
    await shot('prediction');
    await tap(el('#maya-help .primary').filter({hasText:'Показать строку 6'}));
    await el('.cm-maya-reference').first().waitFor();
    assert.equal((await el('.cm-maya-reference').allTextContents()).join(''),'i < 2');
    await page.waitForFunction(()=>{
      const node=document.querySelector('.cm-maya-reference');
      const box=node?.getBoundingClientRect();
      return box&&box.top>0&&box.bottom<innerHeight&&node.contains(document.elementFromPoint(box.x+1,box.y+2));
    });
    assert.deepEqual(await state(),before);
    await shot('line');
    await tap(el('#maya-code-note'));await el('.maya-counter').waitFor();await tap(el('#maya-close'));
    if(!mobile){
      await run(4.2);await tap(el('#check'));
      await el('#feedback.error').waitFor();
      await el('#maya-why').waitFor();await tap(el('#maya-why'));
      assert.match(await el('.maya-comparison').innerText(),/Измерено на LED.*2 вспышки.*3 вспышки/s);
      await shot('measured');await tap(el('#maya-close'));
      await source(before.code.replace('i < 2','i <= 2'));
      await el('#maya-code-note').waitFor({state:'hidden'});
      assert.equal(await el('.cm-maya-reference').count(),0);
      await ask();
      assert.equal(await el('.maya-exit').count(),0);
      assert.doesNotMatch(await el('#maya-content').innerText(),/Измерено|2 вспышки вместо/);
      await tap(el('#maya-close'));
      await run(5.1);await ask();
      assert.match(await el('#maya-title').innerText(),/Ритм совпадает/);
      await tap(el('#maya-close'));
      await source(before.code.replace('ledPin = 13','ledPin = 12'));
      await tap(el('#maya-call'));
      await tap(el('#maya-content button').filter({hasText:'Помоги найти ошибку'}));
      assert.match(await el('.maya-evidence').innerText(),/D13.*D12/s);
      assert.match(await el('.maya-evidence code').innerText(),/Строка 1.*ledPin = 12/);
      await tap(el('#maya-help .primary'));
      await el('.pin.maya-fault-pin[data-pin="uno:13"]').waitFor();
      assert.equal(await el('#wires .maya-fault-wire').count(),1);
      await tap(el('#maya-why'));await tap(el('#maya-content button').filter({hasText:'Сверить со строкой 1'}));
      assert.equal((await el('.cm-maya-reference').allTextContents()).join(''),'ledPin = 12');
      await source(before.code.replace('delay(200);','delay(200)')+'\n');
      await ask();
      assert.match(await el('.maya-source').innerText(),/Строка 8/);
      await tap(el('#maya-close'));
      assert.deepEqual((await state()).wires,before.wires);
      assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('nexora-progress-v1')).game.completedCases.includes('002')),false);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS Maya in case 002, '+width+'px, '+browser.browserType().name()+': '+(mobile?'counter and visible source highlight':'prediction, actual AVR measurements, correction, wire mismatch and syntax'));
  }catch(e){console.error(errors,await el('#feedback').textContent().catch(()=>''));await shot('failed');throw e;}
  finally{await browser.close();}
}
try{for(const width of [1536,390,320])await verify(width);}
finally{server?.kill();}
