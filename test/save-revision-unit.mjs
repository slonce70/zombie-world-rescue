// node --experimental-sqlite --test test/save-revision-unit.mjs
// Дійсний SaveVault і SQLite в пам'яті. Годинник контрольований, обмеження
// частоти те саме, що у воркері. Два POST запускаються без очікування першого.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const workerDir = new URL('../worker/', import.meta.url);
const src = readFileSync(new URL('relay-worker.js', workerDir), 'utf8')
  .replace(/ from '\.\//g, ` from '${workerDir}`);
const { SaveVault } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));

function setup(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  let now = 1_800_000_000_000;
  t.mock.method(Date, 'now', () => now);
  const storage = {
    sql: { exec(q, ...args) {
      const rows = db.prepare(q).all(...args);
      return { toArray: () => rows };
    } },
    transactionSync(fn) {
      db.exec('BEGIN');
      try { const result = fn(); db.exec('COMMIT'); return result; }
      catch (e) { db.exec('ROLLBACK'); throw e; }
    },
  };
  let vault = new SaveVault({ storage });
  const cid = 'test-profile-111';
  async function send(path, payload) {
    const res = await vault.fetch(new Request('https://local.test/save/' + path,
      payload ? { method: 'POST', body: JSON.stringify(payload) } : {}));
    return { status: res.status, ...await res.json() };
  }
  const get = () => send('get?cid=' + cid);
  const put = (coins, baseRev, cloudTs) => send('put', { cid, data: JSON.stringify({ cid, coins, cloudTs }), baseRev });
  return { db, cid, get, put, send, tick: () => { now += 16_000; }, restart: () => { vault = new SaveVault({ storage }); } };
}

test('дві вкладки на одній ревізії, конфлікт після 15 с і повторний вибір', async (t) => {
  const { get, put, tick, cid, send } = setup(t);
  const one = await put(100, 0);
  assert.equal(one.status, 200);
  const a = await get(), b = await get();
  assert.ok(a.rev > 0 && a.rev === b.rev && a.rev === one.rev);
  assert.equal((await put(200, a.rev)).status, 429);
  tick();
  const next = await put(200, a.rev);
  assert.ok(next.status === 200 && next.rev > a.rev);
  tick();
  const stale = await put(300, b.rev);
  assert.equal(stale.status, 409);
  assert.equal(stale.rev, next.rev);
  assert.equal(JSON.parse(stale.data).coins, 200);
  assert.equal((await get()).data, stale.data);
  const chosen = await put(300, stale.rev);
  assert.ok(chosen.status === 200 && chosen.rev > stale.rev, 'конфлікт не витрачає ліміт запису профілю');
  const { code } = await send('link', { cid });
  const restored = await send('claim', { code });
  assert.equal(restored.rev, chosen.rev);
  assert.equal(restored.ts, chosen.ts);
  assert.equal(JSON.parse(restored.data).coins, 300);
});

test('рівно один із двох одночасних запитів створює профіль або змінює ревізію', async (t) => {
  const { put, get, tick } = setup(t);
  let base = 0;
  for (const n of [100, 200]) {
    const results = await Promise.all([put(n, base), put(n + 50, base)]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    const winner = results.findIndex((r) => r.status === 200);
    const saved = await get();
    assert.equal(JSON.parse(saved.data).coins, n + 50 * winner);
    assert.equal(saved.rev, results[winner].rev);
    assert.equal(saved.rev, results[1 - winner].rev);
    assert.equal(saved.data, results[1 - winner].data);
    base = saved.rev;
    tick();
  }
});

test('профіль попередньої версії та старий клієнт із cloudTs', async (t) => {
  const { db, cid, get, put, tick, restart } = setup(t);
  const legacy = JSON.stringify({ cid, coins: 111 });
  db.prepare('INSERT INTO saves (cid, data, ts) VALUES (?, ?, ?)').run(cid, legacy, 12345);
  restart();
  const before = await get();
  assert.equal(before.data, legacy);
  assert.equal(before.rev, 12345);
  const first = await put(222, undefined, before.ts);
  assert.equal(first.status, 200);
  tick();
  assert.equal((await put(333, undefined, before.ts)).status, 409, 'застарілий cloudTs');
  assert.equal((await put(333)).status, 409, 'без відомої ревізії старий клієнт не перезаписує прогрес');
  assert.equal((await put(333, before.rev, first.ts)).status, 409, 'явна ревізія пріоритетніша за поле у файлі');
  assert.equal(JSON.parse((await get()).data).coins, 222);
  assert.equal((await put(444, first.rev)).status, 200);
});

test('ревізія не повторюється при перезапуску сховища в ту саму мілісекунду', async (t) => {
  const { restart, get, put } = setup(t);
  const one = await put(111);
  restart();
  const two = await put(222, one.rev);
  assert.ok(two.rev > one.rev && two.ts > one.ts);
  restart();
  assert.equal((await put(333, one.rev)).status, 409);
  assert.equal(JSON.parse((await get()).data).coins, 222);
});

test('невалідна ревізія не створює рядка', async (t) => {
  const { get, put } = setup(t);
  for (const invalid of [-1, 0.1, null, false, '0', 2 ** 53]) {
    assert.equal((await put(100, invalid)).status, 400);
  }
  assert.equal((await get()).status, 404);
});

test('повтор без ігрових змін не створює хибного конфлікту іншому пристрою', async (t) => {
  const { cid, put, send, get, tick } = setup(t);
  const initial = await send('put', { cid, baseRev: 0, data: JSON.stringify({ cid, coins: 123, _cloudDirty: true }) });
  tick();
  const idle = await put(123, undefined, initial.ts); // попередній клієнт оновлює лише мітку
  assert.equal(idle.status, 200);
  assert.equal(idle.rev, initial.rev);
  assert.equal((await get()).rev, initial.rev);
  const active = await put(300, initial.rev);
  assert.equal(active.status, 200);
  assert.equal(JSON.parse((await get()).data).coins, 300);
});
