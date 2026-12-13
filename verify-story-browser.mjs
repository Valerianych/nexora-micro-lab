import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {chromium,webkit} from 'playwright';
import {stories} from './story-beats.js';
import {notePrefix} from './story-live.js';

const port=process.env.NEXORA_TEST_PORT||'8110';
const url=process.argv[2]||'http://127.0.0.1:'+port+'/';
const out=process.env.NEXORA_TEST_ARTIFACTS;
if(out)await mkdir(out,{recursive:true});
let server;
if(!process.argv[2]){
  server=spawn(process.execPath,['serve.mjs'],{env:{...process.env,PORT:port},stdio:['ignore','pipe','pipe']});
  await new Promise((ok,fail)=>{server.stdout.once('data',ok);server.once('error',fail);server.once('exit',code=>fail(Error('server exit '+code)));});
}

async function inspect(width){
  const mobile=width<760;
  const browser=mobile&&process.env.NEXORA_WEBKIT?await webkit.launch():await chromium.launch({executablePath:process.env.NEXORA_BROWSER_PATH||undefined});
  const page=await browser.newPage({viewport:{width,height:mobile?794:864},isMobile:mobile,hasTouch:mobile,reducedMotion:width===320?'reduce':'no-preference'});
  page.setDefaultTimeout(14000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()]);});
  const shot=async label=>{if(out)await page.screenshot({path:out+'/'+width+'-'+label+'.png'});};
  const get=sel=>page.locator(sel);
  const hit=async loc=>mobile?loc.tap():loc.click();
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('nexora-progress-v1')).game);
  const messages=async()=>(await read()).journal?.filter(n=>n.title.startsWith(notePrefix))||[];
  const key='nexora-progress-v1';
  const inspectScene=async(id,i,cue)=>{
    const label=id+'-'+i;
    await get('.nv-comms p').filter({hasText:cue.prompt}).waitFor();
    await get('.is-new').evaluate(panel=>Promise.all(panel.getAnimations().map(anim=>anim.finished)));
    const spots=get('.nv-stage .nv-spot');
    assert.equal(await spots.count(),cue.spots.length);
    await shot(label);
    const valid=await get('.nv-stage').evaluate(stage=>{
      const image=stage.querySelector('.nv-image').getBoundingClientRect();
      return document.documentElement.scrollWidth<=innerWidth+1&&Math.abs(image.width/image.height-16/9)<.02&&
        [...stage.querySelectorAll('.nv-spot')].every(b=>{
          const rect=b.getBoundingClientRect(),txt=b.querySelector('span').getBoundingClientRect();
          return rect.width>=44&&rect.height>=44&&txt.left>=image.left-1&&txt.right<=image.right+1&&txt.bottom<=image.bottom+1&&txt.top>=image.top-1;
        });
    });
    assert.ok(valid,label+' fits');
    for(const [j,spot] of cue.spots.entries()){
      const button=spots.nth(j);
      for(const [k,[value,line]] of spot.readings.entries()){
        if(id==='001'&&i===0&&!mobile){await button.focus();await page.keyboard.press('Enter');}
        else await hit(button);
        assert.equal(await get('.nv-reading strong').textContent(),value,label);
        assert.equal(await get('.nv-comms p').textContent(),line,label);
        assert.equal((await messages()).filter(n=>n.title===notePrefix+value).length,1);
        await shot(label+'-'+j+'-'+k);
      }
    }
    const before=(await messages()).length;
    await hit(spots.first());
    assert.equal((await messages()).length,before,'reading repeated without duplicating journal');
  };
  try{
    await page.goto(url+'novel.html#001',{timeout:60000});
    const picker=get('select');
    await picker.waitFor();
    assert.equal(await picker.locator('option').count(),12);
    for(const [id,beats] of Object.entries(stories)){
      await picker.selectOption(id);
      for(const [i,cue] of beats.entries()){
        if(i)await hit(get('#advance'));
        await get('.nv-comms p').filter({hasText:cue.prompt}).waitFor();
        await get('.nv-image img').evaluate(img=>img.decode());
        await hit(get('.nv-spot').first());
        assert.equal(await get('.nv-reading strong').textContent(),cue.spots[0].readings[0][0]);
        assert.equal(await get('#ending').getAttribute('href'),'finales.html#'+id);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
        if(['001','010','011'].includes(id))await shot('preview-'+id+'-'+i);
      }
    }
    await hit(get('#next'));
    await get('.nv-comms p').filter({hasText:stories['001'][0].prompt}).waitFor();
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),null);
    assert.deepEqual(errors,[]);
    console.log('PASS '+width+': 37 preview frames, artwork, navigation and demo isolation');
    if(process.env.NEXORA_PREVIEW_ONLY)return;
    await page.goto(url,{timeout:60000});
    await hit(get('#start-game'));
    for(const [i,cue] of stories['001'].entries()){
      await inspectScene('001',i,cue);
      await hit(get('.is-new [data-intro-action]'));
    }
    await get('.case-diagnosis').waitFor();
    await shot('diagnosis');
    assert.ok((await messages()).length>=4);
    console.log('PASS '+width+': incoming call, four illustrated frames, journal and diagnosis');
    for(const [id,beats] of Object.entries(stories).slice(1)){
      // Install an isolated unlocked folder before the game reads its state.
      await page.goto(url+'finales.html#002',{timeout:60000});
      await page.evaluate(({key,id})=>{
        localStorage.setItem(key,JSON.stringify({version:1,game:{
          started:true,activeCase:id,introDone:true,room:'briefing',unlockedCases:['001',id],score:100,journal:[]
        }}));
      },{key,id});
      await page.goto(url,{timeout:60000});
      await inspectScene(id,0,beats[0]);
      assert.equal((await read()).score,100);
      assert(!(await read()).completedCases.includes(id));
      await hit(get('[data-story-action]'));
      await inspectScene(id,1,beats[1]);
      if(id==='002')continue;
      if(id==='009'){
        const count=(await messages()).length;
        await page.reload({timeout:60000});
        await get('.nv-spot.nv-seen').first().waitFor();
        assert.equal((await messages()).length,count);
      }
      await hit(get('[data-story-action]'));
      if(+id<7){
        await get('#case-model').waitFor();
        assert(await get('[data-story-action]').isDisabled());
        await hit(get('[data-model-value]').first());
        await get('.nv-reading').waitFor();
        await shot(id+'-exercise');
        continue;
      }
      await inspectScene(id,2,beats[2]);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS '+width+' '+browser.browserType().name()+': illustrated scenes in all twelve cases, optional notes, no duplicate awards, reload and touch targets');
  }catch(e){await shot('failure');console.log('Errors',errors);throw e;}
  finally{await browser.close();}
}
try{for(const width of (process.env.NEXORA_WIDTHS||'1366,390,320').split(',').map(Number))await inspect(width);}
finally{server?.kill();}
