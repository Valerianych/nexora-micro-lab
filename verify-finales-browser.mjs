import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {chromium,webkit} from 'playwright';
import {playFinale} from './play-finale.mjs';
import {finaleIds} from './finales.js';

const port=process.env.NEXORA_TEST_PORT||'8102';
const url=process.argv[2]||'http://127.0.0.1:'+port+'/';
const out=process.env.NEXORA_TEST_ARTIFACTS;
if(out)await mkdir(out,{recursive:true});
let server;
if(!process.argv[2]){
  server=spawn(process.execPath,['serve.mjs'],{env:{...process.env,PORT:port},stdio:['ignore','pipe','pipe']});
  await new Promise((ok,fail)=>{server.stdout.once('data',ok);server.once('error',fail);server.once('exit',code=>fail(Error('server exit '+code)));});
}
async function inspect(width){
  const touch=width<760;
  const browser=touch&&process.env.NEXORA_WEBKIT?await webkit.launch():await chromium.launch({executablePath:process.env.NEXORA_BROWSER_PATH||undefined});
  const page=await browser.newPage({viewport:{width,height:touch?740:850},isMobile:touch,hasTouch:touch,reducedMotion:width===320?'reduce':'no-preference'});
  page.setDefaultTimeout(10500);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()]);});
  const shot=async label=>{if(out)await page.screenshot({path:out+'/'+width+'-'+label+'.png'});};
  try{
    await page.goto(url+'finales.html#002',{timeout:60000});
    const picker=page.locator('select');
    await picker.waitFor();
    assert.equal(await picker.locator('option').count(),12);
    for(const id of finaleIds){
      await picker.selectOption(id);
      await page.locator('[data-finale="'+id+'"]').waitFor();
      await page.evaluate(async()=>{
        const els=[...document.querySelectorAll('.fx-art,.fx-shots i')];
        await Promise.all(els.map(el=>{
          const image=new Image();
          image.src=getComputedStyle(el).backgroundImage.slice(5,-2);
          return image.decode();
        }));
      });
      await playFinale(page,id,{touch,shot:label=>shot(id+'-'+label)});
      await page.locator('.fx-replay').click();
      assert.equal(await page.locator('.fx-complete').count(),0);
    }
    await page.locator('#next').click();await page.locator('.rooftop-action').waitFor();
    assert.equal(await page.evaluate(()=>localStorage.getItem('nexora-progress-v1')),null);
    console.log('PASS '+width+'px '+browser.browserType().name()+': eleven interactive finales, artwork, replay and demo isolation');

    for(const id of ['002','003','012']){
      if(id!=='002')await page.goto(url+'finales.html#002',{timeout:60000});
      await page.evaluate(id=>{
        const mission=Number(id)+1;
        localStorage.setItem('nexora-progress-v1',JSON.stringify({version:1,game:{
          started:true,activeCase:id,introDone:true,final:false,room:'roof',unlocked:['briefing','workshop','server','roof'],
          unlockedCases:[id],completed:[mission],case2Stage:5,case2Reached:5,caseStage:4,caseReached:4,score:100
        }}));
      },id);
      await page.goto(url,{timeout:60000});
      const progress=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('nexora-progress-v1')).game);
      await page.locator('[data-finale="'+id+'"]').waitFor();
      assert.equal((await progress()).final,false);
      assert.ok(await page.locator('.rooftop-result').isHidden());
      await playFinale(page,id,{touch,reload:true,shot:label=>shot('case-'+id+'-'+label)});
      const closed=await progress();
      assert.equal(closed.score,135);assert(closed.final&&closed.completedCases.includes(id));
      assert.equal(closed.reports[id].filter(r=>r.title==='Результат испытания').length,1);
      await page.reload({timeout:60000});
      await page.locator('.rooftop-result').waitFor();
      assert.equal(await page.locator('.rooftop-tools output').textContent(),'Испытание пройдено');
      await page.locator('.fx-replay').click();
      assert.equal(await page.locator('.fx-complete').count(),0);
      if(id==='002'){
        await playFinale(page,id,{touch});
        assert.equal((await progress()).reports[id].filter(r=>r.title==='Результат испытания').length,1);
      }
      await page.locator('#site-menu-toggle').click();
      await page.locator('#case-archive').click();
      await page.locator('.case-report-action').click();
      await page.locator('#report-entries .finale').waitFor();
      await shot('archive-'+id);
      assert.equal((await progress()).score,135);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS '+width+'px: story handoff, checkpoints, report and legacy access');
  }catch(error){await shot('failure');console.log('Errors:',errors);throw error;}
  finally{await browser.close();}
}
try{for(const width of (process.env.NEXORA_WIDTHS||'1366,390,320').split(',').map(Number))await inspect(width);}
finally{server?.kill();}
