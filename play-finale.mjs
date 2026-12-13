import assert from 'node:assert/strict';

// Exercise the same controls in the public demo, a resumed case and a full
// workbench run. Each call ends only after the scene has acknowledged success.
export async function playFinale(page,id,{touch=false,shot=async()=>{},reload=false}={}){
  const root=page.locator('[data-finale="'+id+'"]:visible');
  await root.waitFor({timeout:150000});
  const get=sel=>root.locator(sel);
  const click=async selector=>touch?get(selector).tap():get(selector).click();
  const start=()=>click('[data-act]');
  const check=async label=>{
    await root.evaluate(n=>document.fonts.ready);
    const fit=await root.evaluate(panel=>{
      const rect=panel.getBoundingClientRect();
      return document.documentElement.scrollWidth<=innerWidth+1&&panel.scrollWidth<=panel.clientWidth+1&&
        [...panel.querySelectorAll('button:not([hidden]),input,output')].every(c=>{
          const b=c.getBoundingClientRect();
          return !b.width||(b.left>=rect.left-1&&b.right<=rect.right+1&&c.scrollWidth<=c.clientWidth+2);
        });
    });
    if(!fit)await shot('overflow-'+label);
    assert.ok(fit,id+' fits '+label);
    await shot(label);
  };
  await check('start');
  if(id==='002'){
    await start();
    await get('.fx-wave .sent').first().waitFor();
    await get('.fx-wave .sent').nth(2).waitFor();
    await shot('signal');
  }
  if(id==='003'){
    await click('[data-ms="500"]');
    assert.equal(await get('.fx-lock .set').count(),0);
    await click('[data-ms="100"]');
    if(reload){await page.reload();await root.waitFor();assert.equal(await get('.fx-lock .set').count(),1);}
    await click('[data-ms="250"]');await click('[data-ms="500"]');
    await get('.fx-device.is-open').waitFor();
  }
  if(id==='004'){
    await click('[data-blink="600"]');await get('.online').waitFor();
    await click('[data-blink="200"]');
  }
  if(id==='005'){
    await get('input').fill('35');
    await get('.running').waitFor();await shot('fan');
    await get('input').fill('34');
  }
  if(id==='006'){
    await click('[data-press]');
    assert.equal(await get('output').textContent(),'1 || 0 → 1');
    await click('[data-heat]');
  }
  if(id==='007'){
    await start();
    await get('[data-act="pass"]').waitFor();await shot('pass');await start();
  }
  if(id==='008'){
    if(touch)await start();
    else{
      await get('[data-act]').focus();
      await page.keyboard.down('Space');
      assert.match(await get('output').textContent(),/LED HIGH/);
      await page.keyboard.up('Space');
    }
    assert.match(await get('output').textContent(),/LED LOW/);
  }
  if(id==='009'){
    await click('[data-volts="359"]');assert.match(await get('output').textContent(),/ШИМ 0/);
    await click('[data-volts="410"]');assert.match(await get('output').textContent(),/ШИМ 180/);
    await click('[data-volts="360"]');
  }
  if(id==='010'){
    await get('input').first().fill('-15');
    await get('input').last().fill('79');assert.match(await get('output').textContent(),/ШИМ 0/);
    await get('input').last().fill('80');assert.match(await get('output').textContent(),/ШИМ 180/);
  }
  if(id==='011'){
    await start();await get('[data-shot="2"]:enabled').waitFor();
    assert.equal(await get('.exposed').count(),3);
    await click('[data-shot="1"]');await shot('review');
    assert.match(await get('output').textContent(),/Кровля/);
    await click('[data-shot="2"]');
  }
  if(id==='012'){
    await start();await get('.blocked').waitFor();
    await shot('blocked');assert.equal(await get('.exposed').count(),0);
    if(reload){await page.reload();await get('.blocked').waitFor();}
    await start();await start();await get('[data-act]').filter({hasText:'Передать отчёт'}).waitFor();
    assert.equal(await get('.exposed').count(),3);await shot('frames');await start();
  }
  await get('.fx-replay').waitFor();
  await check('done');
}
