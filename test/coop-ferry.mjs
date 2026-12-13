// Справжній пізній вхід через локальне реле. Час рейсу просуваємо звичайним
// обробником місії вручну, щоб перший перехід не скінчився за час завантаження.
import assert from 'node:assert/strict';
import { openCoopTest } from './_browser.mjs';

const { BASE, RELAY, A, B, errors, closeTest } = await openCoopTest({
  relayPort: 8915, context: { viewport: { width: 640, height: 360 }, hasTouch: true, serviceWorkers: 'block' },
});
const wait = (page, fn) => page.waitForFunction(fn, null, { polling: 150, timeout: 90000 });

try {
  for (const page of [A, B]) {
    await page.goto(`${BASE}/?test&fresh&touch&mute&lang=uk&relay=${RELAY}`, { waitUntil: 'domcontentloaded' });
    await wait(page, () => window.__game?.state === 'globe');
  }
  const code = await A.evaluate(() => window.__game.test.coopCreate('Капітан'));
  await A.evaluate(() => {
    window.__game.test.coopSetCountry('TUR');
    window.__game.test.coopStartLevel();
  });
  await wait(A, () => window.__game.level?.countryId === 'TUR' && window.__game.state === 'level');
  const outgoing = await A.evaluate(() => {
    const g = window.__game, l = g.level, ms = l.missions, m = ms.get('shiprescue');
    g.test.god();
    const update = ms._up_shiprescue.bind(ms);
    ms._up_shiprescue = () => {};
    window.stepFerry = (dt, active = false) => update(m, dt, {
      justPressed: new Set(), pressed: () => active, down: () => active,
    }, true);
    g.test.teleport(m.boards.x, m.boards.z);
    window.stepFerry(0.05, true);
    l.player.pos.set(m.dock.x + 3.6, m.waterY + 1.1, m.dock.z);
    window.stepFerry(0.05);
    window.stepFerry(30, true);
    window.stepFerry(0.05, true);
    window.stepFerry(4);
    return [m.phase, m.sailT, m.riderMask];
  });
  assert.deepEqual(outgoing, ['sailing', 0.5, 2]);
  await B.evaluate(code => window.__game.test.coopJoin(code, 'Гість'), code);
  await wait(B, () => window.__game?.level?.net?._ready && window.__game.level.missions.get('shiprescue')?.phase === 'sailing');
  const joined = await B.evaluate(() => {
    const g = window.__game, m = g.level.missions.get('shiprescue');
    g.test.god();
    return [m.sailT, m.riderMask, Math.abs(m.ship.position.z - (m.shore.z + m.dock.z) / 2),
      g.level.player.pos.distanceTo(m.ship.position) > 10];
  });
  assert.deepEqual(joined, [0.5, 2, 0, true], 'пізній гість бачить пором посеред рейсу й не сідає без дозволу');
  await A.evaluate(() => { window.stepFerry(4); window.stepFerry(2, true); });
  await wait(B, () => window.__game.level.missions.get('shiprescue').phase === 'return-board');
  await B.evaluate(() => {
    const l = window.__game.level, m = l.missions.get('shiprescue');
    l.player.pos.set(m.shore.x + 3.6, m.waterY + 1.1, m.shore.z);
  });
  await wait(A, () => {
    const l = window.__game.level, m = l.missions.get('shiprescue');
    const pos = l.net.remotes.get(2)?.pos;
    return pos && Math.hypot(pos.x - m.shore.x, pos.z - m.shore.z) < 4.5;
  });
  await B.evaluate(() => window.__game.level.net.sendUse('ship', { a: 'return' }));
  await wait(A, () => window.__game.level.missions.get('shiprescue').phase === 'returning');
  await A.evaluate(() => window.stepFerry(4));
  await wait(B, () => {
    const l = window.__game.level, m = l.missions.get('shiprescue');
    return m.phase === 'returning' && m.sailT === 0.5 && m.riderMask === 6 &&
      Math.hypot(l.player.pos.x - m.ship.position.x, l.player.pos.z - m.ship.position.z) < 0.2 &&
      m.people.every(r => r.group.position.distanceTo(m.ship.position) < 3);
  });
  await A.evaluate(() => window.stepFerry(4));
  await wait(B, () => window.__game.level.missions.get('shiprescue').phase === 'unload');
  await A.evaluate(() => window.stepFerry(2, true));
  await wait(B, () => window.__game.level.missions.get('shiprescue').state === 'done');
  for (const page of [A, B]) {
    const result = await page.evaluate(() => {
      const { missions, player, world } = window.__game.level, m = missions.get('shiprescue');
      const dry = m.people.filter(({ group: { position: p } }) => !world.inWater(p.x, p.z)
        && p.y > m.waterY && Math.abs(p.z - m.dock.z) <= 2).length;
      return [m.state, dry, Math.abs(player.pos.y - world.floorAt(player.pos.x, player.pos.z, player.pos.y)) < 0.1];
    });
    assert.deepEqual(result, ['done', 3, true]);
  }
  assert.deepEqual(errors, []);
  console.log('✅ Босфор удвох, приєднання на половині рейсу, гість запускає повернення, три сухі місця');
} finally {
  await closeTest();
}
