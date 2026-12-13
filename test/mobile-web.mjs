// Вебклієнт з чистим браузерним профілем, без параметрів test, touch, country.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { openBrowserTest } from './_browser.mjs';
const { BASE, ctx, page, errors, closeTest } = await openBrowserTest({
  viewport: {width:390,height:844}, context:{isMobile:true,hasTouch:true,deviceScaleFactor:2},
  captureConsole:false,
});
try {
  const localErrors = [];
  page.on('response', r => { if (r.url().startsWith(BASE+'/') && r.status() >= 400) localErrors.push(r.url()); });
  await ctx.route('**/*', route => new URL(route.request().url()).origin === BASE ? route.continue() : route.abort());
  await ctx.routeWebSocket('**/*', ws => ws.close());
  await page.goto(BASE + '/?lang=uk&mute', {waitUntil:'domcontentloaded'});
  await page.waitForFunction(() => window.__game?.state === 'globe',null,{timeout:60000});
  const dest = 'shots/v' + await page.evaluate(() => window.__APP_VERSION);
  await mkdir(dest,{recursive:true});
  async function screen(name) {
    await page.screenshot({path:dest+'/mobile-'+name+'.png',scale:'css'});
  }
  async function size(width,height) {
    await page.setViewportSize({width,height});
    await page.waitForFunction(([w,h]) => innerWidth === w && innerHeight === h, [width,height]);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  }
  await screen('portrait');
  const beacon = page.locator('#globe-beacon');
  for(const [w,h] of [[320,568],[667,375],[844,390]]) {
    await size(w,h);
    const fits = await beacon.evaluate(el => {
      const r = el.getBoundingClientRect();
      return r.width>=44 && r.height>=44 && r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight
        && el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    });
    assert.ok(fits,'Маяк недоступний на '+w+' × '+h);
  }
  await screen('start');
  await beacon.tap();
  await page.locator('#touch-coach.show').waitFor({timeout:60000});
  await screen('coach');
  await page.touchscreen.tap(420,198);
  await page.locator('#touch-coach').waitFor({state:'hidden'});
  await page.locator('#tb-camera').tap();
  await page.waitForFunction(() => window.__game?.level?.player?.firstPerson === false);
  await page.waitForFunction(() => window.__game.level.stats.time > 4.7, null, {timeout:90000});
  await screen('play');
  const toggle = page.locator('#mission-toggle');
  assert.equal(await page.locator('#mission-step').innerText(),'1/4');
  assert.equal(await page.locator('#mission-list .locked:visible').count(),0);
  await toggle.tap();
  assert.equal(await page.locator('#mission-list .locked:visible').count(),3);
  await toggle.tap();
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  await size(390,844);
  await page.locator('#rotate-hint').waitFor({timeout:10000});
  await size(844,390);
  await page.locator('#rotate-hint').waitFor({state:'hidden'});
  await page.locator('#tb-pause').tap();
  await page.locator('#overlay-pause.show').waitFor({timeout:10000});
  const state = await page.evaluate(() => {
    const g=window.__game;
    return [g.level.countryId,g.level.player.rig.cast,g.input.touchMode,g.paused,localStorage.getItem('zr-touch-coached')];
  });
  assert.deepEqual(state,['UKR','hero',true,true,'1']);
  assert.deepEqual(errors,[]);
  assert.deepEqual(localErrors,[]);
  console.log('✅ Мобільний браузер, маяк, навчання, зміна камери, поворот та пауза',state);
} finally { await closeTest(); }
