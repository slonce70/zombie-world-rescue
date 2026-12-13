// Дві гри й локальне реле. Час логіки вимірюємо навколо Zombies.update,
// проміжки між відмальованими кадрами — окремо від фонового тікера коопу.
import assert from 'node:assert/strict';
import { openCoopTest } from './_browser.mjs';

const { BASE, RELAY, A, B, errors, closeTest } = await openCoopTest({
  relayPort: 8914,
  context: { viewport: { width: 640, height: 360 }, hasTouch: true, serviceWorkers: 'block' },
});
const wait = (page, condition, arg) => page.waitForFunction(condition, arg, { polling: 150, timeout: 90000 });

try {
  for (const page of [A, B]) {
    await page.goto(`${BASE}/?test&fresh&touch&mute&lang=uk&seed=1377&relay=${RELAY}`, { waitUntil: 'domcontentloaded' });
    await wait(page, () => window.__game?.state === 'globe');
  }
  const room = await A.evaluate(() => window.__game.test.coopCreate('Хост'));
  await B.evaluate(code => window.__game.test.coopJoin(code, 'Гість'), room);
  await wait(A, () => window.__game.test.coopState().roster.length === 2);
  await A.evaluate(() => window.__game.test.coopStartLevel());
  await wait(B, () => window.__game?.level?.net?._ready && window.__game.level.zombies.list.length > 10);
  await wait(A, () => window.__game?.level?.net?.remotes.size === 1);
  const metrics = await A.evaluate(async () => {
    const g = window.__game, l = g.level, Z = l.zombies;
    g.test.god();
    const p = l.player.pos;
    const rows = Array.from({ length: 36 }, (_, i) => {
      const x = p.x + (i % 12 - 5.5) * 1.65, z = p.z - 11 - Math.floor(i / 12) * 3;
      const enemy = Z.spawn(i % 5 === 0 ? 'runner' : i % 7 === 0 ? 'tank' : 'walker', x, z, { horde: true });
      enemy.aggroed = true;
      return { x, z, enemy };
    });
    const times = [], frames = [];
    const update = Z.update;
    Z.update = function(dt) {
      // Зберігаємо однакову відстань від камери протягом вимірювання.
      for (const { x, z, enemy } of rows) { enemy.x = x; enemy.z = z; }
      const t = performance.now();
      update.call(this, dt);
      times.push(performance.now() - t);
    };
    const raf = () => new Promise(resolve => requestAnimationFrame(resolve));
    for (let i = 0; i < 4; i++) await raf();
    times.length = 0;
    let prev = await raf(), frame = g.renderer.info.render.frame;
    while (frames.length < 12 || times.length < 36) {
      const time = await raf();
      if (frame === g.renderer.info.render.frame) continue;
      frame = g.renderer.info.render.frame;
      frames.push(time - prev);
      prev = time;
    }
    Z.update = update;
    const summary = samples => {
      samples.sort((a, b) => a - b);
      const p = q => +samples[Math.ceil(q * samples.length) - 1].toFixed(3);
      return { count: samples.length, p50: p(0.5), p95: p(0.95) };
    };
    return { enemies: rows.filter(r => r.enemy.state !== 'dead').length, hostUpdateMs: summary(times),
      frameIntervalMs: summary(frames), first: rows[0].enemy.nid };
  });
  console.log('Хост і 36 додаткових ворогів', metrics);
  assert.equal(metrics.enemies, 36);
  await wait(B, id => !!window.__game.level.zombies.byNid(id), metrics.first);
  const ids = await A.evaluate(() => {
    const l = window.__game.level, Z = l.zombies, p = l.player.pos;
    const tank = Z.spawn('tank', p.x, p.z - 1.8);
    tank.state = 'chase';
    tank.aggroed = true;
    const walker = Z.spawn('walker', p.x, p.z - 30);
    Z.hearShot(p.x, p.z - 32, 4);
    Z.update(0.05);
    if (tank.telegraph <= 0 || walker.state !== 'investigate') throw new Error('Відсутній контрольний стан');
    // Утримуємо справжню позу лише на час перепідключення, яке триває
    // довше за весь замах. Стандартні відправлення та синхронізація працюють.
    Z.update = () => {};
    return { tank: tank.nid, walker: walker.nid };
  });
  console.log('Контрольна поза хоста', ids);
  await wait(B, ({ tank, walker }) => {
    const Z = window.__game.level.zombies;
    return Z.byNid(tank)?.rig.parts.armL.rotation.x > 2.2 && Z.byNid(walker)?.state === 'investigate';
  }, ids);
  console.log('Гість побачив обидва стани перед розривом');
  const pid = await B.evaluate(({ tank }) => {
    const g = window.__game;
    window.__beforeReconnect = g.level.zombies.byNid(tank);
    g.coop.session.transport.ws.close();
    return g.coop.session.myPid;
  }, ids);
  await wait(B, ({ tank, walker }) => {
    const g = window.__game, Z = g.level.zombies, z = Z.byNid(tank);
    return g.coop.session.transport.connected && z && z !== window.__beforeReconnect &&
      z.state === 'attack' && z.rig.parts.armL.rotation.x > 2.2 && Z.byNid(walker)?.state === 'investigate';
  }, ids);
  assert.equal(await B.evaluate(() => window.__game.coop.session.myPid), pid);
  assert.deepEqual(errors, []);
  console.log('✅ Гість після розриву отримав з хоста стан пошуку й позу здорованя');
} finally {
  await closeTest();
}
