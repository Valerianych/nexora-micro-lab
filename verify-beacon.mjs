// Run with 'node verify-beacon.mjs' or 'node verify-beacon.mjs --webkit'.
// An optional URL exercises the published page, including its subdirectory paths.
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium, webkit} from 'playwright';
import {missions} from './lessons.js';
import trials from './dist/beacon/trials.js';

assert.equal(trials.program, missions[0].code, 'Rebuild trial data with node record-beacon.mjs');
const target = process.argv.slice(2).find(arg => !arg.startsWith('--'));
const engine = process.argv.includes('--webkit') ? webkit : chromium;
const port = process.env.NEXORA_TEST_PORT || '8099';
const url = target || 'http://127.0.0.1:' + port + '/beacon/';
const browser = await engine.launch(engine === webkit ? {} : {executablePath:process.env.NEXORA_BROWSER_PATH});
let server;
try {
  if (!target) {
    server = spawn(process.execPath, ['serve.mjs'], {
      cwd:import.meta.dirname, env:{...process.env,PORT:port}, stdio:['ignore','pipe','inherit'],
    });
    await new Promise((resolve,reject) => {
      server.once('error', reject);
      server.once('exit', code => reject(new Error('Server exited: ' + code)));
      server.stdout.once('data', resolve);
    });
  }
  const errors = [];
  const page = await browser.newPage({
    viewport:{width:375,height:660}, hasTouch:true, isMobile:true, reducedMotion:'reduce',
  });
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', r => { if (r.status() >= 400) errors.push([r.status(), r.url()]); });
  page.setDefaultTimeout(7500);
  const response = await page.goto(url, {timeout:45000});
  assert.ok(response.ok(), 'HTTP ' + response.status());
  console.log(engine.name(), response.status(), page.url());
  const get = selector => page.locator(selector);
  const pin = name => get('[data-pin="' + name + '"]');
  const stage = async name => assert.equal(await get('body').getAttribute('data-stage'), name);
  const inView = async selector => {
    const rect = await get(selector).boundingBox();
    const {width,height} = page.viewportSize();
    assert.ok(rect && rect.x >= 0 && rect.x + rect.width <= width + 1 &&
      rect.y >= -1 && rect.y + rect.height <= height + 1,
      [width,height,selector,JSON.stringify(rect)].join(' '));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  };
  for (const [width,height] of [[320,568],[375,660],[390,844],[412,800],[568,320],[667,375],[844,390],[768,1024]]) {
    await page.setViewportSize({width,height});
    await stage('connect');
    await inView('[data-pin=d13]');
    await pin('d13').tap();
    await inView('#move');
    assert.equal(await get('#beacon-current .wire-flow:visible').count(),2);
    await get('#move').tap();
    await stage('probe');
    assert.equal(await get('#beacon-current .wire-flow:visible').count(),0);
    const order = width % 2 ? ['d12','d13'] : ['d13','d12'];
    await pin(order[0]).tap();
    assert.ok(await get('#diagnose').isHidden());
    assert.match(await get('#question').innerText(), new RegExp(order[1].toUpperCase()));
    await pin(order[1]).tap();
    await inView('.scope');
    await inView('.hypotheses');
    assert.match(await get('#reading').innerText(), /Импульсы/);
    assert.equal(await get('#second-reading').innerText(), 'Нет сигнала');
    await get('[data-reason=signal]').tap();
    await stage('repair');
    await inView('[data-pin=d12]');
    await pin('d12').tap();
    assert.equal(await get('#pin-number').inputValue(), '12');
    assert.ok(await page.evaluate(() => document.activeElement.tagName !== 'INPUT'));
    await inView('#edit button');
    await get('#edit button').tap();
    await stage('finish');
    await inView('#review');
    await get('#review').tap();
    assert.match(await get('#connections').innerText(), /Без подсказки/);
    await get('#again').tap();
    assert.equal(await get('[aria-pressed=true]').count(), 0);
    console.log('PASS touch', width, height);
  }
  await page.setViewportSize({width:390,height:844});
  await get('#hint').tap();
  assert.ok(await get('#explain').isVisible());
  await get('#hint').tap();
  await pin('5v').tap();
  assert.equal(await get('#trace').getAttribute('d'), 'M0 4H300');
  await pin('d12').tap();
  assert.ok(await get('#move').isHidden());
  await pin('d13').tap();
  await get('#move').tap();
  await pin('5v').tap();
  assert.equal(await get('#reading').innerText(), '5 В');
  await pin('d12').tap();
  await page.setViewportSize({width:844,height:390});
  await pin('d13').tap();
  for (const choice of ['power','steady']) {
    await get('[data-reason=' + choice + ']').tap();
    await stage('probe');
    assert.ok(await get('#feedback').isVisible());
  }
  await get('[data-reason=signal]').tap();
  await page.setViewportSize({width:375,height:660});
  await get('#edit button').tap();
  await stage('repair');
  await inView('#feedback');
  await pin('d12').tap();
  await get('#edit button').tap();
  await stage('finish');
  await get('#review').tap();
  assert.match(await get('#connections').innerText(), /Открывали/);
  assert.match(await get('#change').innerText(), /с 13 на 12/);
  await get('.close').tap();
  await get('.restart').tap();
  await stage('connect');
  if (engine === chromium) {
    await page.setViewportSize({width:1366,height:768});
    await get('#plug').dragTo(pin('d12'));
    assert.equal(await pin('d12').getAttribute('aria-pressed'), 'true');
    await get('#plug').dragTo(pin('d13'));
    await get('#move').click();
    await pin('d12').press('Enter');
    await pin('d13').press('Enter');
    await get('[data-reason=signal]').press('Enter');
    const input = get('#pin-number');
    for (const value of ['','D12','012','-1','14','1.2','130']) {
      await input.fill(value);
      await input.press('Enter');
      assert.equal(await input.getAttribute('aria-invalid'), 'true');
    }
    for (let n=0; n<=13; n++) {
      if (n === 12) continue;
      await input.fill(String(n));
      await input.press('Enter');
      await stage('repair');
      assert.ok((await get('#feedback').innerText()).includes('D' + n + ','));
    }
    await input.fill('12');
    await input.press('Enter');
    await stage('finish');
    await get('#review').click();
    const download = page.waitForEvent('download');
    await get('#download').click();
    const code = await readFile(await (await download).path(), 'utf8');
    assert.equal(code.trim(), missions[0].code.replace('int ledPin = 13;', 'int ledPin = 12;').trim());
  }
  assert.deepEqual(errors, []);
  console.log('PASS beacon repair, hints, wrong attempts, rotation, replay, assets');
} finally {
  await browser.close();
  server?.kill();
}
