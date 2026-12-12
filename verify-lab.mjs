import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {readFile,mkdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {lessons} from './lab/lessons.js';

const url=process.argv.slice(2).find(arg=>arg.startsWith('http'));
const useWebkit=process.argv.includes('--webkit');
const browser=useWebkit ? await webkit.launch() : await chromium.launch({executablePath:process.env.NEXORA_BROWSER_PATH});
const dest='.sites-runtime/verify-lab/';
const port=process.env.NEXORA_TEST_PORT||'8102';
let server;
try {
  if (!url) {
    server=spawn(process.execPath,['serve.mjs'],{cwd:import.meta.dirname,env:{...process.env,PORT:port},stdio:['ignore','pipe','inherit']});
    await new Promise((ok,fail)=>{server.stdout.once('data',ok);server.once('error',fail);server.once('exit',code=>fail(Error('Server: '+code)));});
  }
  await mkdir(dest,{recursive:true});
  const page=await browser.newPage({viewport:{width:1366,height:768}});
  const errors=[];
  page.on('pageerror',err=>{errors.push(err.message);console.error(err.message);});
  page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()]);});
  page.setDefaultTimeout(12000);
  const el=id=>page.locator('#'+id);
  const click=id=>el(id).click();
  const grab=async name=>{
    await page.mouse.move(8,8);
    await page.waitForTimeout(100);
    await page.screenshot({path:dest+name+'.png',fullPage:true});
  };
  const nav=async key=>{
    await page.locator('nav [data-lesson='+key+']').click();
    await page.locator('body[data-lesson='+key+']').waitFor();
  };
  async function edit(text) {
    await page.locator('.cm-content').focus();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.insertText(text);
    await el('status').filter({hasText:'Изменения'}).waitFor();
  }
  async function run() {
    await click('run');
    await page.waitForFunction(()=>document.querySelector('#status').dataset.kind==='error'||
      document.querySelector('#pause').disabled===false,null,{timeout:185000});
    assert.notEqual(await el('status').getAttribute('data-kind'),'error',await el('message').innerText());
  }
  async function passed() {
    await el('next').waitFor({timeout:30000});
    assert.equal(await el('status').getAttribute('data-kind'),'pass');
  }
  async function freeze(className,seconds) {
    await page.waitForFunction(([name,t])=>document.querySelector('#assembly').classList.contains(name)&&
      parseFloat(document.querySelector('#clock').textContent.replace(',','.'))>=t,[className,seconds],{timeout:25000});
    await el('pause').evaluate(button=>button.click());
  }
  try {
    const response=await page.goto(url||'http://127.0.0.1:'+port+'/lab/',{timeout:45000});
    console.log(response.status(),page.url());
    assert.ok(response.ok());
    await el('run').filter({hasText:'Запустить'}).waitFor();
    await page.locator('#run:enabled').waitFor();
    await grab('first');
    await run();
    await el('message').filter({hasText:'Вспышек в серии — 2'}).waitFor();
    assert.ok(await el('next').isHidden());
    await freeze('lit',2.15);
    assert.equal(await page.locator('#assembly .wire-flow:visible').count(),3);
    assert.equal(await page.locator('#assembly .flow-arrow').first().evaluate(n=>getComputedStyle(n).animationPlayState),'paused');
    await grab('loop');
    await click('pause');
    await edit(lessons[0].code.replace('i < 2','i < 3'));
    await run();
    await passed();
    await freeze('lit',2.2);
    assert.ok((await el('led-path').getAttribute('d')).includes('V'));
    await grab('three');
    console.log('PASS compiled for-loop and three pulses');
    await click('next');
    await page.locator('body[data-lesson=port]').waitFor();
    await run();
    await freeze('builtin',1.12);
    assert.equal(await el('ddr').locator('td').last().innerText(),'0x20');
    assert.equal(await el('port').locator('td').last().innerText(),'0x20');
    assert.equal(await el('assembly').evaluate(n=>n.classList.contains('lit')),false);
    assert.equal(await page.locator('#assembly .wire-flow:visible').count(),0);
    await grab('port');
    await click('pause');
    await el('port').locator('td').last().filter({hasText:'0x00'}).waitFor();
    await edit(lessons[1].code.replace('= 13','= 12'));
    await run();
    await passed();
    await freeze('lit',2.1);
    assert.equal(await el('ddr').locator('td').last().innerText(),'0x10');
    assert.equal(await el('assembly').evaluate(n=>n.classList.contains('builtin')),false);
    await grab('repaired');
    console.log('PASS D12, D13, DDRB, PORTB and physical LED states');
    await click('next');
    await page.locator('body[data-lesson=mask]').waitFor();
    await run();
    await el('message').filter({hasText:'D12 (PB4)'}).waitFor();
    await edit(lessons[3].code.replace('0b00010000','0b00000001'));
    await run();
    await passed();
    await freeze('lit',2.12);
    assert.equal(await el('ddr').locator('td').last().innerText(),'0x01');
    await grab('mask');
    await click('next');
    await page.locator('body[data-lesson=pair]').waitFor();
    await run();
    await el('message').filter({hasText:'ритм примера'}).waitFor({timeout:30000});
    assert.ok(await el('next').isHidden());
    await edit(lessons[2].code.replace('flash(200);','flash(600);'));
    await run();
    await passed();
    await grab('project');
    await click('next');
    await click('play');
    await page.locator('#keys:not([hidden])').waitFor();
    await click('dot');
    await click('check');
    assert.match(await el('reply').innerText(),/не совпадает/);
    await click('back');
    for (const id of ['dash','dash','dot','check']) await click(id);
    assert.match(await el('reply').innerText(),/принят/);
    await grab('decode');
    await page.locator('.close').click();
    await click('hardware');
    if (!useWebkit) {
      const file=page.waitForEvent('download');
      await el('content').locator('button').click();
      const ino=await file;
      assert.equal(ino.suggestedFilename(),'password.ino');
      const code=await readFile(await ino.path(),'utf8');
      assert.equal(code.trim(),lessons[2].code.replace('flash(200);','flash(600);'));
    }
    await page.locator('.close').click();
    console.log('PASS editable register mask, custom password and decode');
    await click('open-journal');
    await el('content').locator('textarea').first().fill('Мой вывод про цикл');
    if (!useWebkit) {
      const transfer=page.waitForEvent('download');
      await el('content').locator('button').click();
      const text=await readFile(await (await transfer).path(),'utf8');
      for(const token of ['Мой вывод про цикл','i < 3','DDRB 0x20','DDRB 0x10','0b00000001','600, 600, 200'])assert.ok(text.includes(token),token);
    }
    await page.locator('.close').click();
    await page.reload();
    await page.locator('body[data-lesson=pair]').waitFor();
    assert.ok((await page.locator('.cm-content').innerText()).includes('flash(600)'));
    await page.locator('[data-pin="8"]').click();
    await run();
    await el('message').filter({hasText:'D8 (PB0)'}).waitFor();
    await click('run');
    await edit(lessons[2].code.replace('OUTPUT','BAD_MODE'));
    await click('run');
    await page.locator('#status[data-kind=error]').waitFor({timeout:185000});
    assert.match(await el('status').innerText(),/строке/);
    await grab('error');
    await nav('loop');
    for (const [width,height] of [[320,568],[390,844],[768,1024],[1024,768],[1280,720],[1366,768],[1536,864],[1920,1080]]) {
      await page.setViewportSize({width,height});
      await page.waitForTimeout(100);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1), 'horizontal overflow '+width);
      const rect=await el('assembly').boundingBox();
      const box=await el('canvas').boundingBox();
      assert.ok(rect.width<=box.width+1 && rect.height<=box.height+1);
      if (width===390||width===1536) await grab('layout-'+width);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS notebook, reload, moving wire independently, compiler error, responsive layout');
  } catch (error) {
    await grab('failure');
    console.log(errors,await el('message').textContent(),await el('clock').innerText());
    throw error;
  }
} finally {
  await browser.close();
  server?.kill();
}
