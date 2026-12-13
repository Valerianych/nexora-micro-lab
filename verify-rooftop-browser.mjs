import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {chromium,webkit} from 'playwright';

const port=process.env.NEXORA_TEST_PORT||'8098';
const url=process.argv[2]||'http://127.0.0.1:'+port+'/';
const out=process.env.NEXORA_TEST_ARTIFACTS;
if(out)await mkdir(out,{recursive:true});
let server;
if(!process.argv[2]){
  server=spawn(process.execPath,['serve.mjs'],{env:{...process.env,PORT:port},stdio:['ignore','pipe','pipe']});
  await new Promise((ok,fail)=>{server.stdout.once('data',ok);server.once('error',fail);server.once('exit',code=>fail(Error('server exit '+code)));});
}

// Start at the hand-off after the five real AVR measurements. The complete
// wire/compile/check path is exercised separately by verify-electricity-browser.
async function verify(width,height){
  const mobile=width<760;
  const browser=mobile&&process.env.NEXORA_WEBKIT?await webkit.launch():await chromium.launch({executablePath:process.env.NEXORA_BROWSER_PATH||undefined});
  const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:width===320?'reduce':'no-preference'});
  page.setDefaultTimeout(12000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const el=sel=>page.locator(sel),tap=sel=>mobile?el(sel).tap():el(sel).click();
  const shot=async label=>{if(out)await page.screenshot({path:out+'/rooftop-'+width+'-'+label+'.png'});};
  const progress=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('nexora-progress-v1')).game);
  const root='.rooftop-scene .rooftop',action=root+'-action',lamp=root+'-switch';
  const fit=async selector=>assert.ok(await el(selector).evaluate(node=>node.scrollWidth<=node.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1),selector);
  try{
    await page.goto(new URL('rooftop.html',url).href,{timeout:60000});
    await el('#demo .rooftop-city').evaluate(img=>img.decode());
    await fit('#demo .rooftop');await shot('demo');
    await tap('.rooftop-switch');await tap('.rooftop-action');
    await el('#demo .is-done').waitFor();
    assert.equal(await page.evaluate(()=>localStorage.getItem('nexora-progress-v1')),null);
    await page.addInitScript(()=>{
      if(sessionStorage.seeded)return;
      sessionStorage.seeded='yes';
      localStorage.setItem('nexora-progress-v1',JSON.stringify({version:1,game:{
        started:true,activeCase:'001',introDone:true,room:'roof',unlocked:['briefing','workshop','server','roof'],
        skills:['circuit','variables','types','conditions'],completed:[0,1,2],score:100,
        caseOne:{checks:['power','program','circuit'],verdict:'circuit',transferDone:true,beacon:{input:2,output:12,pressHigh:false,branch:'if'}}
      }}));
    });
    await page.goto(url,{timeout:60000});
    await el(action).waitFor();
    await fit(root);
    await shot('initial');
    assert(await el('.rooftop-result').isHidden());
    assert(await el('#story-action-bar').isHidden());
    await el(action).focus();
    await page.keyboard.down('Enter');
    await el('.room[data-room="roof"]').focus();
    await page.keyboard.up('Enter');
    assert.equal((await progress()).caseOne.flashes.length,0,'cancelled key press');
    if(await el('.rooftop-sound').isVisible())await tap('.rooftop-sound');
    const position=()=>el(action).evaluate(node=>node.offsetTop);
    const before=await position();
    await tap(lamp);
    assert.ok(Math.abs((await position())-before)<1,'keep controls in place between flashes');
    assert.equal((await progress()).caseOne.flashes.length,1);
    await page.reload({timeout:60000});
    await el(action).waitFor();
    assert.match(await el('.rooftop-dialogue').innerText(),/Есть одна/);
    if(mobile)await tap(action);
    else{
      await el(action).hover();await page.mouse.down();
      await el('.is-held').waitFor();
      assert.equal(await el('.rooftop-input').textContent(),'D2 LOW');
      assert.equal(await el('.rooftop-branch').textContent(),'if');
      assert.equal(await el('.rooftop-output').textContent(),'LED D12 HIGH');
      await page.waitForTimeout(620);await shot('held');
      await page.mouse.move(10,10);await page.mouse.up();
    }
    await el('.rooftop.is-waiting').waitFor();
    assert.equal(await el('.rooftop-input').textContent(),'D2 HIGH');
    assert.equal(await el('.rooftop-branch').textContent(),'else');
    assert.equal(await el('.rooftop-output').textContent(),'LED D12 LOW');
    assert.equal((await progress()).final,false);
    assert.equal(await el(action).getAttribute('aria-disabled'),'true');
    await el(action).evaluate(node=>node.click());
    await page.waitForFunction(()=>document.querySelector('.rooftop.is-receiving .answered + .answered'));
    await shot('reply');
    await el('.is-done .rooftop-result').waitFor();
    await fit(root);await shot('done');
    const saved=await progress();
    assert.equal(saved.score,150);
    assert(saved.final&&saved.completedCases.includes('001')&&saved.unlockedCases.includes('002'));
    assert.equal(saved.caseOne.flashes.length,2);
    assert.equal(saved.reports['001'].filter(entry=>entry.title.includes('Ответ с башни')).length,1);
    await page.reload({timeout:60000});
    await el('.is-done .rooftop-result').waitFor();
    await tap(action);await tap(action);await tap(action);
    await el('.rooftop.is-done').waitFor();
    assert.equal((await progress()).score,saved.score);
    assert.deepEqual((await progress()).journal,saved.journal);
    await tap('#site-menu-toggle');await tap('#case-archive');
    await tap('.case-report-action');
    await el('#report-entries .rooftop').waitFor();
    await fit('#report-entries .rooftop');await shot('archive');
    await tap('#report-entries .rooftop-action');
    await tap('#report-entries .rooftop-action');
    await tap('#close-report');
    await tap('#close-archive');
    assert.deepEqual((await progress()).caseOne,saved.caseOne);
    assert.deepEqual(errors,[]);
    console.log('PASS '+width+'px '+browser.browserType().name()+': input, save, reply, replay, archive');
  }catch(error){console.error(errors);await shot('failure');throw error;}
  finally{await browser.close();}
}
try{for(const [width,height] of [[1366,768],[390,844],[320,640]])await verify(width,height);}
finally{server?.kill();}
