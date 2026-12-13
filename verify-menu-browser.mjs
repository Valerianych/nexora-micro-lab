import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {chromium,webkit} from 'playwright';

const port=process.env.NEXORA_TEST_PORT||'8097';
const url=process.argv[2]||'http://127.0.0.1:'+port+'/';
const out=process.env.NEXORA_TEST_ARTIFACTS;
if(out)await mkdir(out,{recursive:true});
let server;
if(!process.argv[2]){
  server=spawn(process.execPath,['serve.mjs'],{env:{...process.env,PORT:port},stdio:['ignore','pipe','pipe']});
  await new Promise((ok,fail)=>{server.stdout.once('data',ok);server.once('error',fail);server.once('exit',code=>fail(Error('server exit '+code)));});
}

async function verify(width){
  const mobile=width<760;
  const browser=mobile&&process.env.NEXORA_WEBKIT?await webkit.launch():await chromium.launch({executablePath:process.env.NEXORA_BROWSER_PATH||undefined});
  const page=await browser.newPage({viewport:{width,height:mobile?844:900},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  page.setDefaultTimeout(12000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const el=sel=>page.locator(sel),tap=sel=>mobile?el(sel).tap():el(sel).click();
  const shot=async label=>{if(out)await page.screenshot({path:out+'/menu-'+width+'-'+label+'.png'});};
  const menu=el('#site-menu'),toggle=el('#site-menu-toggle');
  const top=()=>page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  async function checkBar(label){
    await top();await shot(label);
    const collisions=await toggle.evaluate(button=>{
      const a=button.getBoundingClientRect();
      const others='#quest-title,#case-topbar-label,#case-log,.start-copy,.sim-backbar>*,.esp-backbar>*';
      return [...document.querySelectorAll(others)].filter(node=>{
        const b=node.getBoundingClientRect();
        return b.width&&b.height&&b.right>a.left&&b.left<a.right&&b.bottom>a.top&&b.top<a.bottom;
      }).map(node=>node.textContent);
    });
    assert.deepEqual(collisions,[],label);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),label+' fits the viewport');
    assert.ok(await menu.isHidden());
    await tap('#site-menu-toggle');await menu.waitFor();
    assert.equal(await toggle.getAttribute('aria-expanded'),'true');
    assert.equal(await el('#site-menu nav button:visible').count(),5);
    assert.ok(await menu.evaluate(n=>{const b=n.getBoundingClientRect();return b.left>=0&&b.top>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1&&n.scrollWidth<=n.clientWidth+1;}));
    await shot(label+'-open');
    await tap('#menu-close');await menu.waitFor({state:'hidden'});
  }
  try{
    await page.goto(url,{timeout:60000});
    await page.waitForFunction(()=>window.nexoraWorkshop);
    await checkBar('cover');
    await toggle.press('Enter');await menu.waitFor();
    await page.keyboard.press('Escape');await menu.waitFor({state:'hidden'});
    assert.ok(await toggle.evaluate(b=>document.activeElement===b));
    await tap('#site-menu-toggle');
    await page.mouse.click(4,4);
    await menu.waitFor({state:'hidden'});
    for(const [item,dialog] of [['case-archive','archive-modal'],['study-open','study-dialog'],['electricity-open','electricity-school'],['about','modal'],['progress-settings','reset-modal']]){
      await tap('#site-menu-toggle');await tap('#'+item);
      await el('#'+dialog+'[open]').waitFor();
      assert.ok(await menu.isHidden());
      await page.keyboard.press('Escape');await el('#'+dialog).waitFor({state:'hidden'});
    }
    await page.addInitScript(()=>localStorage.setItem('nexora-progress-v1',JSON.stringify({version:1,game:{
      started:true,activeCase:'001',introDone:true,final:true,room:'roof',unlocked:['briefing','workshop','server','roof'],
      completed:[0,1,2],caseOne:{checks:['power','program','circuit'],verdict:'circuit',transferDone:true}
    }})));
    await page.reload({timeout:60000});
    const frame=el('.story-beat-panel img[src*="c1-beacon-restored"]');
    await frame.waitFor();
    await frame.evaluate(img=>img.decode());
    assert.equal(await frame.evaluate(img=>img.naturalWidth),mobile?640:1280);
    await shot('roof');await checkBar('story');
    // Closed cases from before the live rooftop keep their exit and can still signal.
    assert.ok(await el('.rooftop-result').isVisible());
    await tap('.rooftop-action');await tap('.rooftop-action');
    await el('.rooftop.is-waiting').waitFor();
    await el('.rooftop.is-done').waitFor();
    assert.equal(await el('#score').textContent(),'000');
    for(const [index,label] of [[0,'arduino'],[9,'esp']]){
      await page.evaluate(id=>window.nexoraWorkshop.open(id),index);
      await el(index?'#esp-run':'#run').waitFor();
      await checkBar(label);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS '+width+'px '+browser.browserType().name()+' menu, five sections, rooftop art, Arduino and ESP32.');
  }catch(error){console.error(errors);await shot('failure');throw error;}
  finally{await browser.close();}
}
try{for(const width of [1536,390,320])await verify(width);}
finally{server?.kill();}
