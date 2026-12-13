// Потрібна історія Git з v782 (у CI checkout з fetch-depth: 0).
// Обидва клієнти справжні. Локальний relay спільний, дані браузерів ізольовані.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { openBrowserTest } from './_browser.mjs';
import { spawnRelay } from './_relay.mjs';

const oldDir = await mkdtemp(join(tmpdir(), 'zr-version-'));
const current = JSON.parse(await readFile('version.json', 'utf8')).v;
// Справжній localhost і для v782. Документ, підставлений через route.fulfill,
// Chromium вважає зовнішнім і забороняє йому підключатися до локального реле.
const legacy = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html';
  const mime = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html',
    '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.m4a': 'audio/mp4' };
  try {
    assert.ok(!path.includes('..') && /^[\w./-]+$/.test(path));
    const body = await readFile(join(oldDir, path));
    res.writeHead(200, { 'Content-Type': mime[extname(path)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
let clients, relay;
try {
  const archive = execFileSync('git', ['archive', '9fd1c99', 'index.html', 'sw.js', 'src', 'styles.css',
    'assets', 'vendor', 'worker/nick.mjs', 'worker/community-schema.mjs', 'manifest.json', 'version.json'],
  { maxBuffer: 128 << 20 });
  execFileSync('tar', ['-xf', '-', '-C', oldDir], { input: archive });
  legacy.listen(0, '127.0.0.1');
  await once(legacy, 'listening');
  const prior = 'http://127.0.0.1:' + legacy.address().port;
  const context = { viewport: { width: 1024, height: 720 }, serviceWorkers: 'block' };
  clients = await openBrowserTest({ captureErrors: false, context });
  const { BASE, page: old, browser } = clients;
  const next = await browser.newPage(context);
  const RELAY = 'ws://localhost:8865';
  relay = await spawnRelay(8865);
  const errors = [];
  const frames = new Map();
  for (const [page, version] of [[old, 782], [next, current]]) {
    page.setDefaultTimeout(25_000);
    page.on('pageerror', (e) => { console.error(e.message); errors.push(e.message); });
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    frames.set(page, []);
    page.on('websocket', (ws) => {
      ws.on('socketerror', e => errors.push(e));
      if (new URL(ws.url()).origin !== RELAY) errors.push('Стороннє з’єднання');
      ws.on('framereceived', ({ payload }) => {
        const frame = JSON.parse(payload);
        for (const d of frame.b || [frame.d]) {
          if (d && ['hello', 'reject', 'welcome', 'start'].includes(d.t)) frames.get(page).push(d);
        }
      });
    });
    await page.route('**/*', (route) => {
      const u = new URL(route.request().url());
      if (u.origin === RELAY || u.origin === RELAY.replace('ws:', 'http:')) return route.continue();
      return u.origin === (page === old ? prior : BASE) ? route.continue() : route.abort();
    });
    await page.addInitScript((v) => {
      localStorage.setItem('zr-nick', 'Player' + v);
      if (!localStorage.getItem('zr-save-v1')) localStorage.setItem('zr-save-v1', JSON.stringify({
        cid: 'profile-' + v, coins: v + 101, crystals: 31, eggs: 4, xp: 340,
        liberated: { UKR: true }, stars: { UKR: 2 }, missionRuns: { UKR: 1 },
        settlement: { level: 1, wood: 120, stone: 50, survivors: 3 },
      }));
    }, version);
  }

  async function load(page, extra = '') {
    await page.bringToFront();
    await page.goto(`${page === old ? prior : BASE}/?test&mute&lang=uk&relay=${RELAY}${extra}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__game?.state === 'globe');
    const info = await page.evaluate(async () => {
      const game = window.__game;
      game.renderer.setAnimationLoop(null);
      const { PROTO_VERSION } = await import('/src/net/protocol.js');
      return { v: window.__APP_VERSION, proto: PROTO_VERSION };
    });
    assert.equal(info.v, page === old ? 782 : current);
    console.log('Глобус', info);
    return info;
  }
  const progress = (page) => page.evaluate(() => {
    const view = (s) => ({
      cid: s.cid, coins: s.coins, crystals: s.crystals, eggs: s.eggs, xp: s.xp,
      liberated: s.liberated, stars: s.stars, runs: s.missionRuns, settlement: s.settlement,
      expedition: s.expedition, wins: s.coopWins,
    });
    return { live: view(window.__game.save), disk: view(JSON.parse(localStorage.getItem('zr-save-v1'))) };
  });
  const state = (page) => page.evaluate(() => {
    const g = window.__game, s = g.coop.session;
    return { screen: g.state, level: !!g.level, role: s.role, roster: s.roster.size, room: s.room,
      connected: s.transport.connected, session: s.state, lobby: document.querySelector('#overlay-lobby').classList.contains('show') };
  });

  const vOld = await load(old);
  const vNext = await load(next);
  assert.equal(vOld.proto, 28);
  assert.notEqual(vNext.proto, vOld.proto);
  assert.notEqual(current, 782);
  async function incompatible(host, guest, invite = false) {
    const hostVersion = host === old ? vOld : vNext;
    const guestVersion = guest === old ? vOld : vNext;
    const [beforeHost, beforeGuest] = await Promise.all([progress(host), progress(guest)]);
    frames.get(host).length = frames.get(guest).length = 0;
    if (!invite) {
      await host.bringToFront();
      await host.evaluate(() => window.__game.test.coopCreate('Player' + window.__APP_VERSION));
      await host.waitForSelector('#overlay-lobby.show');
    }
    const code = await host.textContent('#lobby-code');
    assert.match(code, /^[A-Z0-9]{4}$/);
    if (invite) await load(guest, '&coopjoin=' + code + '&from=Player782');
    else {
      await guest.bringToFront();
      await guest.click('#btn-coop');
      await guest.fill('#coop-code', code);
      await guest.click('#btn-coop-join');
    }
    await guest.waitForSelector('#overlay-coop.show #coop-error', { timeout: 15_000 });
    const text = await guest.textContent('#coop-error');
    assert.match(text, /різні версії гри.*онови/i);
    assert.deepEqual(frames.get(host).map((d) => [d.t, d.build, d.proto]), [['hello', guestVersion.v, guestVersion.proto]]);
    assert.deepEqual(frames.get(guest).map((d) => [d.t, d.why, d.hostBuild]), [['reject', 'build', hostVersion.v]]);
    const h = await state(host), g = await state(guest);
    assert.deepEqual(h, { screen: 'globe', level: false, role: 'host', roster: 1, room: code,
      connected: true, session: 'lobby', lobby: true });
    assert.equal(g.screen, 'globe');
    assert.equal(g.level || g.connected || g.lobby, false);
    assert.equal(g.roster, 0);
    // В архівному клієнті після відмови залишався стан lobby. У новому
    // клієнті гість має одразу отримати можливість почати інший забіг.
    if (guest === next) assert.deepEqual([g.session, g.role, g.room], ['idle', null, null]);
    assert.deepEqual(await progress(host), beforeHost, 'прогрес хоста змінився');
    assert.deepEqual(await progress(guest), beforeGuest, 'прогрес гостя змінився');
    console.log(`✅ Хост v${hostVersion.v}, гість v${guestVersion.v}, ${invite ? 'посилання' : 'код'} · ${text}`);
  }
  await incompatible(old, next);
  await incompatible(old, next, true);
  await old.click('#btn-lobby-leave');
  await next.click('[data-close="overlay-coop"]');
  await incompatible(next, old);
  assert.deepEqual(errors, []);
} finally {
  relay?.kill();
  legacy.close();
  legacy.closeAllConnections();
  await clients?.closeTest();
  await rm(oldDir, { recursive: true, force: true });
}
