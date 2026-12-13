// npm run build && node test/pwa-upgrade.mjs. Потрібна історія Git з v782.
// Реальні ServiceWorker і CacheStorage. На одному локальному origin міняємо
// корінь сайту. Версія відкату існує тільки в тестовому HTTP-сервері.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { chromium } from 'playwright';

const old = await mkdtemp(join(tmpdir(), 'zr-upgrade-'));
const current = JSON.parse(await readFile('dist/version.json', 'utf8')).v;
const rollback = current + 1;
let mode = 'old';
const mime = {
  '.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css',
  '.json':'application/json', '.png':'image/png', '.m4a':'audio/mp4', '.webp':'image/webp',
  '.glb':'model/gltf-binary',
};
let corrupt = 0;
const server = createServer(async (req, res) => {
  const name = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html';
  const legacy = mode === 'old' || mode === 'rollback';
  try {
    assert.match(name, /^[a-zA-Z0-9._/-]+$/);
    assert.ok(!name.includes('..'));
    let bytes = await readFile(join(legacy ? old : 'dist', name));
    if (mode === 'broken' && name === 'assets/cast/walker-1.glb') {
      corrupt++;
      bytes = bytes.subarray(0, 60); // HTTP 200 із пошкодженим тілом
    }
    if (mode === 'rollback') {
      if (name === 'src/main.js') bytes = bytes.toString().replace('APP_VERSION = 782', 'APP_VERSION = ' + rollback);
      if (name === 'sw.js') bytes = bytes.toString().replace('zr-cache-v782', 'zr-cache-v' + rollback);
      if (name === 'version.json') bytes = JSON.stringify({ v: rollback });
    }
    res.writeHead(200, { 'Content-Type': mime[extname(name)] || 'application/octet-stream', 'Cache-Control':'no-store' });
    res.end(bytes);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
let browser;
try {
  execFileSync('tar', ['-xf', '-', '-C', old], { input: execFileSync('git', ['archive', '9fd1c99',
    'index.html', 'sw.js', 'src', 'styles.css', 'assets', 'vendor', 'worker/nick.mjs', 'worker/community-schema.mjs',
    'manifest.json', 'version.json'], { maxBuffer: 128 << 20 }) });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  const url = origin + '/?test&lang=uk&mute';
  browser = await chromium.launch(process.env.ZR_GPU === '1' ? { channel:'chrome', args:['--enable-gpu'] } : {args:['--use-angle=swiftshader']});
  const context = await browser.newContext({ viewport: { width: 720, height: 420 } });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', ws => ws.close());
  const errors = [];
  let page;
  async function boot(version, coins) {
    const next = await context.newPage();
    next.on('pageerror', e => errors.push(e.message));
    await next.goto(url, { waitUntil: 'domcontentloaded' });
    await next.waitForFunction(() => window.__game?.state === 'globe' && !!navigator.serviceWorker.controller, null, {timeout: 90000});
    const result = await next.evaluate(() => {
      const g = window.__game;
      g.renderer.setAnimationLoop(null);
      return { v:window.__APP_VERSION, coins:g.save.coins, saved:g.save.liberated.UKR };
    });
    console.log(mode, result);
    assert.equal(result.v, version);
    if (coins) {
      assert.equal(result.coins, coins);
      assert.equal(result.saved, true);
    }
    await page?.close();
    page = next;
  }
  async function change(next) {
    mode = next;
    const state = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      await reg.update();
      const worker = reg.installing || reg.waiting;
      if (!worker) return reg.active.state;
      return new Promise(resolve => {
        function done() {
          if (['activated', 'redundant'].includes(worker.state)) resolve(worker.state);
        }
        worker.onstatechange = done;
        done();
      });
    });
    console.log(next, state);
    return state;
  }
  await boot(782);
  await page.evaluate(async () => {
    const g = window.__game;
    g.save.coins = 78213;
    g.save.liberated.UKR = true;
    g.saveGame();
    await (await caches.open('another-app')).put('/untouched', new Response('ok'));
  });
  assert.equal(await change('broken'), 'redundant');
  assert.ok(corrupt);
  assert.equal(await page.evaluate(async v => (await (await caches.open('zr-cache-v' + v)).keys()).length, current), 0);
  await context.setOffline(true);
  await boot(782, 78213);
  await context.setOffline(false);
  assert.equal(await change('new'), 'activated');
  await context.setOffline(true);
  await boot(current, 78213);
  const stats = await page.evaluate(async v => {
    const names = await caches.keys();
    const cache = await caches.open('zr-cache-v' + v);
    const files = await cache.keys();
    const { makeZombie } = await import('/src/characters.js');
    const { RNG } = await import('/src/utils.js');
    const rig = makeZombie('walker', new RNG(3));
    const g = window.__game;
    g.save.coins += 7;
    g.saveGame();
    return { names, cast:rig.cast, glb:files.filter(f => f.url.endsWith('.glb')).length,
      voice:files.filter(f => f.url.endsWith('.m4a')).length, total:files.length };
  }, current);
  console.log(stats);
  assert.ok(stats.names.includes('another-app') && !stats.names.includes('zr-cache-v782'));
  assert.equal(stats.cast, 'walker');
  assert.equal(stats.glb, 15 + 11 * 3 + 11 * 3 + 12 * 2 + 12);
  assert.equal(stats.voice, 84);
  // Гра й тривимірний переглядач дійсно стартують з установленого пакета.
  await page.evaluate(async () => {
    const {openBestiary} = await import('/src/ui/bestiary.js');
    const card = openBestiary([{id:'walker', name:'Волоцюга', desc:'', count:1}], 0);
    if (!card.querySelector('canvas')?.width || card.querySelector('canvas').hidden) throw new Error('Бестіарій');
    card.close();
    window.__game.globe.update(0);
  });
  // У ветерана маяк веде до наступної операції Фронту. Для повторного
  // проходження звільненої України обираємо її зі списку кампанії.
  await page.locator('#btn-solo').click();
  const campaignMode = page.locator('.solo-mode[data-mode="campaign"]');
  if (!(await campaignMode.isVisible())) await page.locator('details.solo-category:has(.solo-mode[data-mode="campaign"]) > summary').click();
  await campaignMode.click();
  await page.locator('#country-list .country-item[data-id="UKR"]').click();
  await page.waitForFunction(() => window.__game?.state === 'level', null, {timeout: 60000});
  const offline = await page.evaluate(() => {
    const { level } = window.__game;
    return [level.countryId, level.player.rig.cast, level.zombies.list.some(z => z.rig.cast === 'walker'),
      level.scenery?.name,level.scenery?.items.length,level.fauna?.kind];
  });
  assert.deepEqual(offline, ['UKR','hero',true,'mill',2,'chickens']);
  // Перевіряємо реальне декодування всіх локальних комплектів у
  // браузері без мережі. Кількість записів у кеші цього не гарантує.
  const countries=await page.evaluate(async()=>{
    const {CAMPAIGN_ORDER}=await import('/src/countries.js');
    const {COUNTRY_ACTORS,REGIONAL_ACTORS}=await import('/src/cast.js');
    const g=window.__game,ids=[];
    g.renderer.setAnimationLoop(null);
    g._ticker?.terminate();
    for(const id of CAMPAIGN_ORDER.slice(1)){
      g.endLevel();
      await g.startLevel(id);
      const l=g.level;
      const region=l.zombies.spawn(l.country.extraZombie,l.player.pos.x+5,l.player.pos.z);
      if(l.countryId!==id||l.countryActor?.cast!==COUNTRY_ACTORS[id]||
        !region.rig.cast||region.rig.cast!==REGIONAL_ACTORS[id]||
        !l.scenery?.name||!l.fauna?.kind)throw Error('Офлайн-моделі '+id);
      g._step(.016,false);
      ids.push(id);
    }
    return ids;
  });
  assert.equal(countries.length,11);
  console.log('Офлайн після України',countries);
  // Імітуємо втрату лише одного GLB після інсталяції.
  await page.evaluate(async v => {
    const cache = await caches.open('zr-cache-v' + v);
    await cache.delete('./assets/cast/walker-1.glb');
  }, current);
  await boot(current, 78220);
  assert.ok(await page.evaluate(async () => {
    const {makeZombie} = await import('/src/characters.js');
    const {RNG} = await import('/src/utils.js');
    return !makeZombie('walker',new RNG(9)).cast && makeZombie('runner',new RNG(9)).cast === 'runner';
  }));
  await context.setOffline(false);
  assert.equal(await change('rollback'), 'activated');
  await context.setOffline(true);
  await boot(rollback, 78220);
  assert.deepEqual(errors, []);
  console.log('✅ v782 → помилка контрольної суми → офлайн v782 → новий кеш → відкат зі збереженням прогресу');
} finally {
  server.close();
  server.closeAllConnections();
  await browser?.close();
  await rm(old, {recursive:true, force:true});
}
