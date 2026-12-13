// Відтворювані кадри з клієнта, включно з повторним входом у гардероб.
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { openBrowserTest } from './_browser.mjs';
const classic = process.argv.includes('--classic');
const { BASE, ctx, page, errors, closeTest } = await openBrowserTest({
  context: {serviceWorkers:'block'}, viewport: {width:1366, height:768}, captureConsole:false,
});
try {
  await ctx.route('**/*', route => new URL(route.request().url()).origin === BASE ? route.continue() : route.abort());
  await ctx.routeWebSocket('**/*', ws => ws.close());
  await page.addInitScript(() => {
    let n = 1377;
    Math.random = () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
  });
  await page.goto(BASE + '/?test&fresh&lang=uk&mute&seed=1377' + (classic ? '&models=classic' : ''));
  await page.waitForFunction(() => window.__game?.state === 'globe', null, {timeout:60000});
  const dest = 'shots/v' + await page.evaluate(() => window.__APP_VERSION);
  await mkdir(dest, {recursive:true});
  async function shot(key) {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await page.screenshot({path:dest + '/' + key + (classic ? '-classic' : '') + '.png'});
  }
  await shot('globe');
  await page.click('#btn-menu');
  await page.click('#btn-wardrobe');
  const stage = page.locator('.ward-stage');
  await stage.locator('canvas').waitFor();
  await stage.locator('canvas').press('ArrowRight');
  await stage.locator('button').click();
  assert.equal(await stage.locator('button').getAttribute('aria-pressed'),'true');
  await page.click('.ward-tab[data-tab="dance"]');
  await page.click('.ward-tab[data-tab="skins"]');
  assert.equal(await page.evaluate(() => !!window.__game._skinStage),true);
  assert.equal(await stage.locator('button').getAttribute('aria-pressed'),'false');
  await shot('wardrobe');
  await page.setViewportSize({width:844,height:390});
  await shot('wardrobe-phone');
  await page.click('[data-close="overlay-wardrobe"]');
  assert.equal(await page.evaluate(() => !!window.__game._skinStage),false);
  await page.setViewportSize({width:1366,height:768});
  await page.evaluate(() => {
    const g = window.__game;
    g._hideOverlay('overlay-menu');
    g.startLevel('UKR');
  });
  await page.waitForFunction(() => window.__game?.state === 'level', null, {timeout:60000});
  await page.evaluate(() => {
    const g = window.__game;
    g.test.god();
    const p = g.level.player;
    p.firstPerson = false;
    p._applyView();
    g._step(1/60,false);
  });
  assert.equal(await page.evaluate(() => !!window.__game.save.hints.secondary1), false);
  assert.match(await page.evaluate(() => window.__game.level.country.banner(window.__game.level)),/🆘/);
  await shot('rescue');
  const cast = await page.evaluate(async () => {
    const g = window.__game;
    const {setRigDetail} = await import('/src/cast.js');
    const {updateRig, setAnim} = await import('/src/characters.js');
    const {player, zombies, world, scene} = g.level;
    g.renderer.setAnimationLoop(null);
    const {x,z} = player.pos;
    const types = ['walker', 'runner', 'tank'];
    for (let i=0;i<36;i++) {
      const row = Math.floor(i / 12);
      const enemy = zombies.spawn(types[(i+row)%3], x+(i%12-5.5)*1.64, z-11-row*3, {horde:true});
      const r = enemy.rig;
      r.group.rotation.y = Math.PI - Math.atan2(enemy.x-x, z-enemy.z);
      r.group.position.set(enemy.x, world.groundH(enemy.x, enemy.z), enemy.z);
      r.anim.phase = i * 0.67;
      r.anim.speed = 3.2;
      setAnim(r,'run');
      updateRig(r,0);
      setRigDetail(r,player.camera.position);
    }
    g.renderer.shadowMap.needsUpdate=true;
    g.renderer.render(scene,player.camera);
    return [player.rig.cast, ...zombies.list.slice(-3).map(z => z.rig.cast)];
  });
  await shot('horde');
  console.log(dest, cast);
  if (!classic) assert.deepEqual(cast,['hero','tank','walker','runner']);
  assert.deepEqual(errors,[]);
} finally { await closeTest(); }
