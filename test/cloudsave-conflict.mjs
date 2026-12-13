// Два незалежні сховища Chromium, один справжній dev relay. Реально чекаємо
// завершення обох 15-секундних лімітів, щоб 429 не маскував втрату прогресу.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { openBrowserTest } from './_browser.mjs';
import { spawnRelay } from './_relay.mjs';

const port = 8864;
const api = `http://localhost:${port}`;
const cid = 'two-player-devices';
const send = async (data, baseRev) => {
  const res = await fetch(api + '/save/put', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cid: data.cid, data: JSON.stringify(data), baseRev }),
  });
  return { status: res.status, ...await res.json() };
};
const get = (key = cid) => fetch(api + '/save/get?cid=' + key).then((r) => r.json());
const afterLimit = (ts) => sleep(Math.max(0, ts + 15_100 - Date.now()));

// Справжні класи та DOM панелі, без старту світу й запитів до інших сервісів.
const start = `
  import { CloudSave, SAVE_KEY } from './net/cloudsave.js';
  import { SaveUI } from './ui/saveui.js';
  const g = {
    params: new URLSearchParams(location.search), testMode: true, audio: { click() {} },
    save: JSON.parse(localStorage.getItem(SAVE_KEY)),
    _showOverlay(id) { document.getElementById(id).classList.add('show'); },
    saveGame() {
      this.save._cloudDirty = true;
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
      this.cloud.schedulePush();
    },
  };
  document.getElementById('overlay-loading').classList.remove('show');
  g.cloud = new CloudSave(g);
  g.saveui = new SaveUI(g);
  await g.cloud.bootSync();
  window.__testProfile = g;
`;
const ready = (p) => p.waitForFunction(() => !!window.__testProfile);
const play = (p, value) => p.evaluate(async (coins) => {
  const g = window.__testProfile;
  g.save.coins = coins;
  g.saveGame();
  const ok = await g.cloud.push();
  return { ok, ts: g.save.cloudTs, status: g.cloud.lastFailStatus };
}, value);
const show = (p) => p.evaluate(() => document.getElementById('btn-progress').click());
const saved = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('zr-save-v1')));
const download = async (p, side) => {
  const wait = p.waitForEvent('download');
  await p.click('#btn-copy-' + side);
  const file = await wait;
  assert.equal(file.suggestedFilename(), 'zr-' + side + '.json');
  return JSON.parse(await readFile(await file.path(), 'utf8'));
};

const { BASE, browser, page: a, errors, closeTest } = await openBrowserTest({
  captureConsole: false, context: { serviceWorkers: 'block' },
});
const writes = [];
let relay;
try {
  process.env.SAVE_PUT_COOLDOWN = '15000';
  relay = await spawnRelay(port);
  const initial = await send({ cid, coins: 100 }, 0);
  assert.equal(initial.status, 200);
  assert.ok(initial.rev > 0);
  const old = 'legacy-client-test';
  const created = await send({ cid: old, coins: 100 });
  assert.equal(created.status, 200);
  const race = 'parallel-write-test';
  const results = await Promise.all([send({ cid: race, coins: 101 }, 0), send({ cid: race, coins: 202 }, 0)]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  assert.equal(results.find((r) => r.status === 409).data, (await get(race)).data);

  const b = await browser.newPage({ viewport: { width: 375, height: 812 }, hasTouch: true, serviceWorkers: 'block' });
  b.on('pageerror', (err) => errors.push(err.message));
  await Promise.all([a, b].map(async (p) => {
    p.on('response', (res) => { if (res.url() === api + '/save/put') writes.push(res.status()); });
    p.on('console', (m) => {
      if (m.type() !== 'error') return;
      // Chromium дублює очікуваний HTTP 409 у консолі. Самі відповіді перевіряємо нижче.
      if (m.location().url === api + '/save/put' && /Failed to load resource.*409/.test(m.text())) return;
      errors.push(m.text());
    });
    const remote = await get();
    assert.equal(remote.rev, initial.rev);
    await p.addInitScript((save) => {
      if (!localStorage.getItem('zr-save-v1')) localStorage.setItem('zr-save-v1', JSON.stringify(save));
    }, { ...JSON.parse(remote.data), cloudTs: remote.rev });
    await p.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== BASE && url.origin !== api) return route.abort();
      if (url.pathname === '/src/main.js') return route.fulfill({ contentType: 'application/javascript', body: start });
      return route.continue();
    });
    await p.goto(`${BASE}/?test&cloud&lang=uk&relay=ws://localhost:${port}`);
    await ready(p);
  }));
  await afterLimit(created.ts);
  const legacy = await send({ cid: old, coins: 110, cloudTs: created.ts });
  assert.equal(legacy.status, 200);
  const unchanged = await send({ cid, coins: 100, cloudTs: initial.ts });
  assert.equal(unchanged.status, 200);
  assert.equal(unchanged.rev, initial.rev, 'старий клієнт без змін не блокує гру іншому пристрою');
  const first = await play(a, 250);
  assert.equal(first.ok, true);
  assert.ok(first.ts > initial.rev);
  await afterLimit(first.ts);
  assert.equal((await send({ cid: old, coins: 200, cloudTs: created.ts })).status, 409);
  assert.equal((await send({ cid: old, coins: 200 })).status, 409);
  assert.equal(JSON.parse((await get(old)).data).coins, 110);
  assert.equal((await play(b, 450)).status, 409);
  assert.equal((await get()).rev, first.ts);
  assert.equal((await saved(b)).coins, 450);
  console.log('✅ Після закінчення ліміту застарілі записи повертають 409. Копії містять 250 та 450 монет.');

  // Після повторного запуску конфлікт усе ще можна розв’язати.
  await b.reload();
  await ready(b);
  await show(b);
  assert.match(await b.textContent('#conflict-local'), /450/);
  assert.match(await b.textContent('#conflict-cloud'), /250/);
  assert.equal(await b.evaluate(() => {
    const el = document.getElementById('progress-conflict');
    return el.scrollWidth <= el.clientWidth;
  }), true, 'обидва вибори мають вміщатися на телефоні');
  assert.equal((await download(b, 'local')).coins, 450);
  assert.equal((await download(b, 'cloud')).coins, 250);
  await b.click('#btn-conflict-cloud');
  assert.match(await b.textContent('#progress-warn-list'), /450/);
  await b.click('#btn-progress-keep');
  assert.equal((await get()).rev, first.ts);
  await b.click('#btn-conflict-local');
  assert.match(await b.textContent('#progress-warn-list'), /250/);
  assert.match(await b.textContent('#progress-warn-ask'), /хмарі/);
  await b.click('#btn-progress-replace');
  await b.waitForSelector('#progress-conflict', { state: 'detached' });
  const chosen = await get();
  assert.ok(chosen.rev > first.ts);
  assert.equal(JSON.parse(chosen.data).coins, 450);
  await b.reload();
  await ready(b);
  assert.equal((await saved(b)).cloudTs, chosen.rev);
  assert.equal((await saved(b)).coins, 450);

  // Тепер застарів перший пристрій. Вибір хмари не створює нової ревізії.
  assert.equal((await play(a, 350)).status, 409);
  await show(a);
  await a.click('#btn-conflict-cloud');
  assert.match(await a.textContent('#progress-warn-list'), /350/);
  await Promise.all([a.waitForNavigation(), a.click('#btn-progress-replace')]);
  await ready(a);
  assert.equal((await saved(a)).coins, 450);
  assert.equal((await saved(a)).cloudTs, chosen.rev);
  assert.equal((await get()).rev, chosen.rev);
  for (const p of [a, b]) {
    assert.equal(await p.evaluate(() => localStorage.getItem('zr-save-conflict-v1')), null);
    assert.equal((await saved(p))._cloudDirty, undefined);
  }
  assert.deepEqual(writes, [200, 409, 200, 409]);
  assert.deepEqual(errors, []);
  console.log('✅ Експорт обох копій, скасування, вибір з пристрою і з хмари, повторне завантаження двох профілів.');
} finally {
  await closeTest();
  relay?.kill();
}
