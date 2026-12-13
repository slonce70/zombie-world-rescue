// Усі актори, реальна місія, відмова одного набору, примусовий класичний режим.
import assert from 'node:assert/strict';
import { openBrowserTest } from './_browser.mjs';

const { BASE, ctx, page, errors, closeTest } = await openBrowserTest({
  context: { serviceWorkers: 'block' }, viewport: { width: 1100, height: 680 }, captureConsole: false,
});
const requests = [];
const failed = [];
page.on('response', r => { if (r.status() >= 400) failed.push(r.url()); });
page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|SwiftShader/i.test(m.text())) console.log(m.text()); });
let broken = false;
try {
  await ctx.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== BASE) return route.abort();
    if (url.pathname.endsWith('.glb')) {
      requests.push(url.pathname);
      if (broken && url.pathname.endsWith('walker-1.glb')) return route.fulfill({ body: 'GLB' });
      if (broken && url.pathname.endsWith('runner-0.glb')) return route.fulfill({ status: 404 });
      if (broken && url.pathname.endsWith('vendor-1.glb')) return route.fulfill({ body: 'GLB' });
      if (broken && url.pathname.endsWith('pasha-2.glb')) return route.fulfill({ body: 'GLB' });
      if (broken && url.pathname.endsWith('bosphorus.glb')) return route.fulfill({ body:'GLB' });
      if (broken && url.pathname.endsWith('cats-0.glb')) return route.fulfill({ status: 404 });
    }
    return route.continue();
  });
  async function boot(params = '') {
    await page.goto(BASE + '/?test&fresh&lang=uk&mute&seed=1377' + params, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__game?.state === 'globe', null, { timeout: 60000 });
    return page.evaluate(async () => {
      const g = window.__game;
      const { makeZombie } = await import('/src/characters.js');
      const { RNG } = await import('/src/utils.js');
      const rng = new RNG(3);
      return [g.globe.hero?.cast, ...['walker', 'runner'].map(t => makeZombie(t, rng).cast)];
    });
  }
  assert.deepEqual(await boot(), ['hero', 'walker', 'runner']);
  await page.evaluate(() => window.__game.startLevel('UKR'));
  await page.waitForFunction(() => window.__game?.state === 'level', null, { timeout: 60000 });
  const result = await page.evaluate(async () => {
    const { attachHeroGear, updateRig, setAnim } = await import('/src/characters.js');
    const { setRigDetail, prepareCast } = await import('/src/cast.js');
    await prepareCast();
    const g = window.__game;
    g.renderer.setAnimationLoop(null);
    const { player, zombies } = g.level;
    const { x, z } = player.pos;
    const walkers = Array.from({ length: 36 }, (_, i) =>
      zombies.spawn('walker', x + (i % 12 - 5.5) * 1.65, z - 11 - Math.floor(i / 12) * 3, { horde: true }).rig);
    function check(ok, err) { if (!ok) throw new Error(err); }
    check(player.rig.cast === 'hero', 'Не той герой');
    for (const kind of ['vest', 'sneakers', 'helmet', 'spacesuit']) attachHeroGear(player.rig, kind);
    check(player.rig.skeleton.getBoneByName('head').scale.x < 0.01 && player.rig.parts.head.children.length, 'Скафандр');
    check(walkers.every(r => r.cast === 'walker' && r.radius === 0.42 && r.height === 2.1), 'Зміна розмірів');
    check(new Set(walkers.map(r => r.skeleton)).size === 36 && new Set(walkers.map(r => r.anim)).size === 36,
      'Спільний скелет або анімація');
    const drawn = new Set();
    walkers.forEach((rig, i) => { rig.skinned.onAfterRender = () => drawn.add(i); });
    g._step(1 / 60, false);
    check(drawn.size === 36 && walkers.every(r => r.lod === 1), 'Деталізація в кадрі ' + drawn.size);
    for (const r of walkers) {
      check(r.lods === walkers[0].lods && r.skinned.material === walkers[0].skinned.material, 'Копії буферів');
      const eye = r.group.position.clone();
      eye.y += r.height / 2;
      const { skeleton, skinned, anim } = r, phase = anim.phase;
      for (let n = 0; n < 10; n++) for (const [d, lod] of [[2,0],[8.9,0],[10,1],[7.1,1],[23.9,1],[40,2],[20.1,2],[19.9,1],[6.9,0]]) {
        eye.x = r.group.position.x + d;
        setRigDetail(r, eye);
        check(r.lod === lod && skinned.geometry === r.lods[lod], 'LOD ' + d);
        check(r.skeleton === skeleton && skinned.skeleton === skeleton && r.skinned === skinned && r.anim.phase === phase, 'Заміна скелета');
      }
    }
    const r = walkers[0];
    for (const mode of ['walk','run','die']) {
      setAnim(r, mode);
      for (const distance of [2, 10, 20, 40]) for (let i = 0; i < 4; ++i) {
        r.group.rotation.y = Math.PI * 0.5 * i;
        updateRig(r, 1 / 16);
        const eye = r.group.position.clone();
        eye.z += distance;
        setRigDetail(r, eye);
        r.group.updateMatrixWorld(true);
        r.skeleton.update();
        check(r.skeleton.boneMatrices.every(Number.isFinite), 'Помилка пози ' + mode);
      }
    }
    return { drawn: drawn.size, triangles: r.lods.map(geo => geo.index.count / 3), buffers: r.lods.map(geo =>
      [geo.index, ...Object.values(geo.attributes)].reduce((acc, a) => acc + a.array.byteLength, 0)) };
  });
  console.log(result);
  assert.ok(result.buffers.reduce((sum, n) => sum + n) <= 314952);
  const cast=requests.filter(path=>path.startsWith('/assets/cast/'));
  assert.equal(cast.length,15);
  assert.equal(new Set(cast).size,15);
  assert.deepEqual(requests.filter(path=>!cast.includes(path)).sort(),[
    '/assets/fauna/chickens-0.glb','/assets/fauna/chickens-1.glb','/assets/scenery/mill.glb',
  ]);
  const checkCast=id=>page.evaluate(async id=>{
    const g=window.__game;
    if(g.level)g.endLevel();
    await g.startLevel(id);
    const l=g.level;
    const special=l.zombies.spawn(l.country.extraZombie,0,0);
    if(id==='TUR'&&special.rig.cast)throw Error('Пошкоджену сітку не відкинуто');
    if(id==='POL'&&special.rig.cast!=='conductor')throw Error('Сніговик без нової моделі');
    const boss=l.zombies.spawnBoss();
    const ferry=(l.missions.delegate||l.missions).get('shiprescue')?.ship;
    if(id==='TUR'&&(!ferry||!ferry.children[0]?.geometry?.index))throw Error('Немає резервного порома');
    return [boss.rig.cast||null,l.fauna?.kind||null,l.effects.animals.length,boss.rig.group.children.length>0,l.scenery?.name||null];
  },id);
  requests.length=0;
  assert.deepEqual(await checkCast('POL'),['frost','hares',6,true,'railway']);
  assert.deepEqual(requests.sort(),['/assets/cast/conductor-0.glb','/assets/cast/conductor-1.glb',
    '/assets/cast/conductor-2.glb','/assets/cast/frost-0.glb','/assets/cast/frost-1.glb','/assets/cast/frost-2.glb',
    '/assets/fauna/hares-0.glb','/assets/fauna/hares-1.glb','/assets/scenery/railway.glb']);
  assert.deepEqual(failed, []);
  broken = true;
  assert.deepEqual(await boot(), ['hero', undefined, undefined]);
  assert.deepEqual(await checkCast('TUR'),[null,null,6,true,null]);
  assert.ok(requests.includes('/assets/scenery/bosphorus.glb'));
  requests.length = 0;
  assert.deepEqual(await boot('&models=classic'), [undefined, undefined, undefined]);
  assert.deepEqual(await checkCast('TUR'),[null,null,6,true,null]);
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
  console.log('✅ 36 клонів, 10 циклів LOD, відсутній і пошкоджений GLB, класичний режим');
} finally {
  await closeTest();
}
