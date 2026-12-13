// Запити завершуємо вручну, а reload() одразу генерує події відходу зі сторінки.
// Жодного мережевого виклику, справжнього сховища чи очікування дебаунсу.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/net/cloudsave.js', import.meta.url), 'utf8')
  .replace("import { apiBase } from './transport.js';", "const apiBase = () => 'http://localhost';")
  .replace("import { ensureCid } from './league.js';", 'const ensureCid = game => game.save.cid;');
const { CloudSave, SAVE_KEY } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));

const snapshot = (coins, ts = 10) => ({ data: JSON.stringify({ cid: 'test-player', coins }), ts });
const response = (data, status = 200) => ({ ok: status === 200, status, json: async () => data });

function page(t, local = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const storage = new Map();
  const events = {};
  const writes = [];
  const game = {
    save: { cid: 'test-player', coins: 100, cloudTs: 5, ...local },
    testMode: true, params: new URLSearchParams('cloud'),
  };
  const leave = () => { events.visibilitychange(); events.pagehide(); };
  const read = (key = SAVE_KEY) => JSON.parse(storage.get(key) || 'null');
  const persist = () => {
    game.save._cloudDirty = true;
    storage.set(SAVE_KEY, JSON.stringify(game.save));
    game.cloud.schedulePush();
  };
  storage.set(SAVE_KEY, JSON.stringify(game.save));
  const remote = {
    posts: [],
    get: async () => response(snapshot(900)),
    claim: async () => response(snapshot(900)),
    put: async () => response({ ts: 20 }),
    reloads: 0,
  };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    setItem: (k, v) => storage.set(k, v),
    getItem: (k) => storage.get(k) ?? null,
    removeItem: (k) => storage.delete(k),
  } });
  globalThis.location = { origin: 'http://localhost', reload() { remote.reloads++; leave(); } };
  globalThis.document = { visibilityState: 'hidden' };
  globalThis.addEventListener = (type, cb) => { events[type] = cb; };
  globalThis.navigator.sendBeacon = (url, body) => { writes.push(body); return true; };
  globalThis.fetch = async (url, opts) => {
    if (url.includes('/save/get?')) return remote.get();
    if (url.endsWith('/save/claim')) return remote.claim();
    assert.match(url, /\/save\/put$/);
    remote.posts.push(JSON.parse(opts.body));
    writes.push(JSON.parse(JSON.parse(opts.body).data));
    return remote.put();
  };
  game.cloud = new CloudSave(game);
  return { game, cloud: game.cloud, read, remote, writes, persist, leave };
}

test('під час звірки й після прийняття хмари старий сейв не відправляється', async (t) => {
  const { cloud, remote, read, writes, leave } = page(t);
  const pending = Promise.withResolvers();
  remote.get = () => pending.promise;
  const boot = cloud.bootSync();
  leave();
  const panel = cloud.push();
  pending.resolve(response(snapshot(900)));
  await Promise.all([boot, panel]);
  cloud.schedulePush();
  t.mock.timers.tick(26_000);
  assert.equal(remote.reloads, 1);
  assert.equal(read().coins, 900);
  assert.equal(read().cloudTs, 10);
  assert.deepEqual(writes, []);
});

test('конфлікт блокує дебаунс, відкриття панелі й відхід, ручний імпорт лишається доступним', async (t) => {
  const { cloud, read, writes, persist, leave } = page(t);
  persist();
  await cloud.bootSync();
  persist();
  t.mock.timers.tick(26_000);
  await cloud.push();
  leave();
  assert.equal(cloud.lastFailStatus, 409);
  assert.equal(read().coins, 100);
  assert.equal(read('zr-save-conflict-v1').save.coins, 900);
  assert.deepEqual(writes, []);
  assert.equal(cloud.adopt(snapshot(450).data, { justImported: true }), true);
  assert.equal(read().coins, 450);
  assert.equal(read()._justImported, true);
  assert.deepEqual(writes, []);
});

test('першу нагороду, отриману під час завантаження хмари, не стирає запізніла відповідь', async (t) => {
  const { game, cloud, persist, remote, read, writes } = page(t, { coins: 50 });
  const boot = cloud.bootSync();
  game.save.coins += 100;
  persist();
  await boot;
  assert.equal(remote.reloads, 0);
  assert.equal(read().coins, 150);
  assert.equal(cloud.lastFailStatus, 409);
  assert.deepEqual(writes, []);
});

test('пізнє підтвердження запису не повертає попередній сейв поверх імпорту', async (t) => {
  const { cloud, remote, read } = page(t);
  const reply = Promise.withResolvers();
  remote.put = () => reply.promise;
  const push = cloud.push();
  assert.equal(cloud.adopt(snapshot(400).data, { justImported: true }), true);
  reply.resolve(response({ ts: 12 }));
  await push;
  assert.equal(read().coins, 400);
  assert.equal(read()._justImported, true);
});

test('підтвердження попереднього знімка не скидає ознаку незбереженої нагороди', async (t) => {
  const { game, cloud, remote, read, persist, writes } = page(t);
  const reply = Promise.withResolvers();
  remote.put = () => reply.promise;
  persist();
  const push = cloud.push();
  game.save.coins = 300;
  persist();
  reply.resolve(response({ ts: 12 }));
  await push;
  assert.equal(writes[0].coins, 100);
  assert.equal(read().coins, 300);
  assert.equal(read()._cloudDirty, true);
  assert.equal(game.save._cloudDirty, true);
  assert.equal(read().cloudTs, 12);
  remote.put = async () => response({ ts: 15 });
  assert.equal(await cloud.push(), true);
  assert.equal(writes.at(-1).coins, 300);
  assert.equal(read().cloudTs, 15);
  assert.equal(read()._cloudDirty, undefined);
});

test('відповіді у зворотному порядку не відмотують серверний час', async (t) => {
  const { game, cloud, remote, read, persist } = page(t);
  const reply = Promise.withResolvers();
  remote.put = () => reply.promise;
  const older = cloud.push();
  game.save.coins = 400;
  persist();
  remote.put = async () => response({ ts: 20 });
  await cloud.push();
  reply.resolve(response({ ts: 11 }));
  await older;
  assert.equal(read().cloudTs, 20);
  assert.equal(read()._cloudDirty, undefined);
  assert.equal(read().coins, 400);
});

test('недоступна хмара не дорівнює порожній, повторна звірка після 404 дозволяє запис', async (t) => {
  const { cloud, remote, writes, leave, persist } = page(t);
  remote.get = async () => response({}, 503);
  persist();
  await cloud.bootSync();
  leave();
  assert.deepEqual(writes, []);
  remote.get = async () => response({ error: 'none', rev: 0 }, 404);
  await cloud.push();
  assert.equal(writes.length, 1);
  assert.equal(writes[0].coins, 100);
  persist();
  leave();
  assert.ok(writes.at(-1) instanceof Blob, 'вихід із незбереженим прогресом відправляє маячок');
});

test('підтверджений маячок попереднього сеансу не створює конфлікт із самим собою', async (t) => {
  const { game, cloud, remote, read, persist, writes, leave } = page(t, { _cloudDirty: true });
  remote.get = async () => response({ data: JSON.stringify(game.save), ts: 11 });
  await cloud.bootSync();
  assert.equal(cloud.lastFailStatus, 0);
  assert.equal(read().cloudTs, 11);
  assert.equal(read()._cloudDirty, undefined);
  leave();
  assert.deepEqual(writes, [], 'не дублюємо вже збережений знімок');
  game.save.coins++;
  persist();
  await cloud.push();
  assert.equal(writes.at(-1).coins, 101, 'нові здобутки можуть синхронізуватися');
});

test('імпорт, підтверджений до відповіді хмари, не підміняється автоматично', async (t) => {
  const { cloud, remote, read, writes } = page(t);
  const boot = cloud.bootSync();
  assert.equal(cloud.adopt(snapshot(420).data, { justImported: true }), true);
  await boot;
  assert.equal(remote.reloads, 1);
  assert.equal(read().coins, 420);
  assert.equal(read()._justImported, true);
  assert.deepEqual(writes, []);
});

test('після ручного імпорту файлу нова сторінка синхронізує його без підміни', async (t) => {
  const { cloud, read, writes, remote } = page(t, { _justImported: true, coins: 350 });
  await cloud.bootSync();
  assert.equal(remote.reloads, 0);
  assert.equal(read()._justImported, undefined);
  assert.equal(read().coins, 350);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].coins, 350);
});

test('відновлення за кодом зберігає час сховища й не успадковує локальні позначки', async (t) => {
  const { cloud, remote, read, writes } = page(t);
  remote.claim = async () => response({
    data: JSON.stringify({ cid: 'from-tablet', coins: 720, _cloudDirty: true, cloudTs: 3 }),
    ts: 15, cid: 'from-tablet',
  });
  const result = await cloud.claim('TESTCODE');
  assert.equal(cloud.adopt(result.data), true);
  assert.equal(read().cid, 'from-tablet');
  assert.equal(read().coins, 720);
  assert.equal(read().cloudTs, 15);
  assert.equal(read()._cloudDirty, undefined);
  assert.deepEqual(writes, []);
});

test('перша з двох відповідей не робить актуальний знімок хибно застарілим', async (t) => {
  const { game, cloud, remote, read, persist } = page(t);
  const reply1 = Promise.withResolvers();
  const reply2 = Promise.withResolvers();
  remote.put = () => reply1.promise;
  persist();
  const first = cloud.push();
  game.save.coins = 200;
  persist();
  remote.put = () => reply2.promise;
  const second = cloud.push();
  reply1.resolve(response({ ts: 12 }));
  await first;
  assert.equal(read()._cloudDirty, true);
  reply2.resolve(response({ ts: 18 }));
  await second;
  assert.equal(read().cloudTs, 18);
  assert.equal(read()._cloudDirty, undefined);
  assert.equal(read().coins, 200);
});

test('запис і маячок передають останню підтверджену ревізію', async (t) => {
  const { cloud, game, remote, persist, leave, writes } = page(t);
  persist();
  await cloud.push();
  assert.equal(remote.posts[0].baseRev, 5);
  game.save.coins++;
  persist();
  leave();
  const beacon = JSON.parse(await writes.at(-1).text());
  assert.equal(beacon.baseRev, 20);
  assert.equal(JSON.parse(beacon.data).coins, 101);
});

test('повторний конфлікт не підміняє вибір, 429 не стирає копії, локальна перемога відновлює запис', async (t) => {
  const { cloud, game, remote, read, persist } = page(t);
  persist();
  remote.put = async () => response(snapshot(300, 11), 409);
  assert.equal(await cloud.push(), false);
  const first = cloud.conflict;
  assert.equal(first.save.coins, 300);
  assert.equal(read().coins, 100);
  remote.put = async () => response(snapshot(400, 12), 409);
  assert.equal(await cloud.resolveConflict('local', first), false);
  assert.equal(remote.posts[1].baseRev, 11);
  assert.equal(cloud.conflict.save.coins, 400);
  assert.equal(await cloud.resolveConflict('local', first), false, 'кнопка старої версії більше не діє');
  assert.equal(remote.posts.length, 2);
  remote.put = async () => response({}, 429);
  assert.equal(await cloud.resolveConflict('local', cloud.conflict), false);
  assert.equal(cloud.lastFailStatus, 429);
  assert.equal(read('zr-save-conflict-v1').save.coins, 400);
  remote.put = async () => response({ rev: 13, ts: 13 });
  assert.equal(await cloud.resolveConflict('local', cloud.conflict), true);
  assert.equal(remote.posts.at(-1).baseRev, 12);
  assert.equal(read().cloudTs, 13);
  assert.equal(read()._cloudDirty, undefined);
  assert.equal(read('zr-save-conflict-v1'), null);
  assert.equal(cloud.conflict, null);
  game.save.coins++;
  persist();
  remote.put = async () => response({ rev: 14, ts: 14 });
  assert.equal(await cloud.push(), true);
  assert.equal(remote.posts.at(-1).baseRev, 13);
});

test('вибір хмари перевіряє нові зміни перед заміною локальної гри', async (t) => {
  const { cloud, remote, read, persist, game } = page(t);
  persist();
  await cloud.bootSync();
  remote.get = async () => response(snapshot(950, 11));
  assert.equal(await cloud.resolveConflict('cloud', cloud.conflict), false);
  assert.equal(cloud.conflict.save.coins, 950);
  assert.equal(remote.reloads, 0);
  const pending = cloud.resolveConflict('cloud', cloud.conflict);
  game.save.coins++;
  persist();
  assert.equal(await pending, false);
  assert.equal(read().coins, 101);
  assert.equal(await cloud.resolveConflict('cloud', cloud.conflict), true);
  assert.equal(read().coins, 950);
  assert.equal(read().cloudTs, 11);
  assert.equal(read('zr-save-conflict-v1'), null);
  assert.equal(remote.reloads, 1);
  assert.equal(remote.posts.length, 0);
});

test('старий сервер без rev підтримує запис за ts, перед повторним записом звіряємо зміни', async (t) => {
  const { cloud, game, remote, read, writes, leave, persist } = page(t);
  remote.get = async () => response(snapshot(100, 5));
  remote.put = async () => response({ ok: true, ts: 15 });
  await cloud.bootSync();
  game.save.coins = 190;
  persist();
  assert.equal(await cloud.push(), true);
  assert.equal(read().cloudTs, 15);
  remote.get = async () => response(snapshot(500, 35));
  game.save.coins = 210;
  persist();
  leave();
  assert.equal(writes.length, 1, 'старому серверу не надсилається неперевірений маячок');
  assert.equal(await cloud.push(), false);
  assert.equal(cloud.lastFailStatus, 409);
  assert.equal(read().coins, 210);
  assert.equal(cloud.conflict.save.coins, 500);
  assert.equal(writes.length, 1, 'зміни з іншого пристрою не перезаписані');
  remote.put = async () => response({ ok: true, ts: 42 });
  assert.equal(await cloud.resolveConflict('local', cloud.conflict), true);
  assert.equal(read().cloudTs, 42);
  assert.equal(writes.at(-1).coins, 210);
});

for (const legacy of [true, false]) {
  test(`автоматичне доповнення профілю після імпорту за кодом, сервер ${legacy ? 'без rev' : 'з rev'}`, async (t) => {
    const { cloud, game, remote, read, persist } = page(t);
    const original = {
      cid: 'tablet-111', data: JSON.stringify({ cid: 'tablet-111', coins: 300, liberated: { UKR: true }, cloudTs: 3 }),
      ts: 15, ...(legacy ? {} : { rev: 15 }),
    };
    remote.get = remote.claim = async () => response(original);
    const claimed = await cloud.claim('TESTCODE');
    assert.equal(cloud.adopt(claimed.data), true);
    // Після перезавантаження гра видає зірку за раніше звільнену країну та створює фронт.
    game.save = { ...read(), stars: { UKR: 1 }, front: { generation: 1 } };
    game.cloud = new CloudSave(game);
    persist();
    remote.put = async () => response({ ok: true, ts: 20, ...(legacy ? {} : { rev: 20 }) });
    await game.cloud.bootSync();
    assert.equal(game.cloud.conflict, null);
    assert.equal(game.cloud.lastFailStatus, 0);
    assert.equal(remote.posts[0].baseRev, 15);
    assert.equal(read().cloudTs, 20);
    assert.equal(read().stars.UKR, 1);
    assert.equal(read().coins, 300);
    assert.equal(remote.reloads, 1);
  });
}
