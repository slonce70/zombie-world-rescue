// Кадри для художньої перевірки. Прискорений перехід на арену тут
// навмисний. Прохід без переміщення командами перевіряє sunny-route.mjs.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { openBrowserTest } from './_browser.mjs';
const { BASE, page, errors, closeTest } = await openBrowserTest({
  viewport: { width: 1080, height: 608 }, context: { serviceWorkers: 'block' },
});
const out = 'shots/v800';
mkdirSync(out, { recursive: true });
async function capture(scene) {
  assert.equal(await page.locator('.sunny-scene').getAttribute('data-scene'), scene);
  await page.screenshot({ path: out + '/sunny-' + scene + '.png', style: '#fps { display:none !important }' });
}
try {
  await page.goto(BASE + '/?test&fresh&lang=uk');
  await page.waitForFunction(() => window.__game?.state === 'globe');
  await page.evaluate(() => window.__game.startLevel('UKR'));
  await page.waitForFunction(() => window.__game?.state === 'level');
  await page.evaluate(() => {
    const g = window.__game, L = g.level;
    g.renderer.setAnimationLoop(null);
    g._ticker?.terminate();
    g.test.teleport(L.world.barnDoorCollider.x, L.world.barnDoorCollider.z - 1.6);
    g.test.key('KeyE', true);
    g._step(0.05, true);
    g.test.key('KeyE', false);
    for (let i = 0; i < 20; i++) g._step(0.05, true);
    g._step(0.05, false);
  });
  await capture('rescue');
  await page.evaluate(() => {
    const g = window.__game, L = g.level, s = L.missions;
    s.sunny.stop();
    for (const obj of s.objectives) s._completeObjective(obj.id);
    g.test.teleport(L.world.layout.arena.x, L.world.layout.arena.z + 15);
    for (let i = 0; i < 10; i++) g._step(0.05, true);
    g._step(0.05, false);
  });
  await capture('boss');
  const lighting = await page.evaluate(() => {
    const {level, renderer} = window.__game;
    level.world.setNight(1);
    const {hemi,sun} = level.world;
    const base = [hemi.intensity, sun.intensity];
    level.missions.sunny.render(renderer);
    return {base, after:[hemi.intensity,sun.intensity]};
  });
  assert.deepEqual(lighting.base, lighting.after);
  await page.screenshot({path:out+'/sunny-boss-night.png',style:'#fps {display:none!important}' });
  assert.deepEqual(errors, []);
  console.log('Кадри Сонячного в ' + out);
} finally { await closeTest(); }
