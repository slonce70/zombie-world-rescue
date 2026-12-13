// Два незалежні клієнти, локальне реле та новий спостерігач на кожному етапі.
// Годинник місій керований, мережа й реконект справжні. Переміщення в цьому
// сценарії допоміжні, фізичний маршрут окремо перевіряє sunny-route.mjs.
import assert from 'node:assert/strict';
import { openCoopTest } from './_browser.mjs';
const context = { viewport: { width: 720, height: 390 }, serviceWorkers: 'block' };
const { BASE, RELAY, A, B, errors, closeTest } = await openCoopTest({ relayPort: 8896, context });
const wait = (page, fn, arg) => page.waitForFunction(fn, arg, { polling: 100, timeout: 24000 });
const go = async page => {
  await page.goto(BASE + '/?test&fresh&lang=uk&relay=' + RELAY);
  await wait(page, () => window.__game?.state === 'globe');
  await page.evaluate(() => {
    const g = window.g = window.__game;
    g.renderer.setAnimationLoop(null);
    g._ticker?.terminate();
    setInterval(() => g.level?.net?.update(0.08), 80);
    window.step = (n = 1) => {
      for (let i = 0; i < n; i++) {
        g.level.stats.time += 0.05;
        g.level.missions.update(0.05, g.input, !g.level.missions.sunny.camera);
        g.input.postUpdate();
      }
    };
  });
};
const join = async (page, code, name) => {
  await page.evaluate(([code, name]) => g.test.coopJoin(code, name), [code, name]);
  await wait(page, () => g.state === 'level' && g.level.net._ready && g.level.net.remotes.size);
};
const state = page => page.evaluate(() => {
  const s = g.level.missions, d = s.delegate, b = d.get('rebuild');
  return {
    active: s._activeId, stages: s.objectives.map(o => o.state),
    open: !!d.get('rescue').opened, safe: s.sunny.safe, count: s.civilians.length,
    repair: Math.round(d.get('repair').progress * 100), defense: Math.round(d.get('defense').timer * 10),
    tools: b.tools.map(t => t.taken), nodes: b.points.map(n => n.hp), materials: [b.wood, b.stone],
    phase: b.phase, progress: Math.round(b.buildProgress * 1000), waves: b.buildWaves,
    center: b.rebuilt?.userData.settlementTier || 0, unlocked: s.bossUnlocked, arena: s.bossStarted,
  };
});
const credit = page => page.evaluate(() => {
  const { level, survivors, wood, stone, coop } = g.save.settlement;
  return { coins: g.save.coins, level, survivors, wood, stone, mask: coop.claims[g.level.net.spec.rid] || 0 };
});
let code;
async function sync(stage, observer = false) {
  const host = await state(A);
  assert.equal(host.active, stage);
  await wait(B, id => g.level.missions._activeId === id, stage);
  const before = await credit(B);
  await B.evaluate(() => {
    const n = g.level.net;
    window.was = n.session.transport.ws;
    window.received = false;
    const apply = n._applyState;
    n._applyState = function (st) {
      apply.call(n, st);
      window.received = true;
      n._applyState = apply;
    };
    was.close();
  });
  await wait(B, () => {
    const n = g.level.net;
    return received && n.session.transport.ws !== was && n.session.transport.connected
      && n._ready && !n.waiting && !n.lost;
  });
  assert.deepEqual(await state(B), host);
  assert.deepEqual(await credit(B), before);
  if (observer) {
    const ctx = await B.context().browser().newContext(context);
    try {
      const c = await ctx.newPage();
      c.on('pageerror', e => errors.push(e.message));
      await go(c);
      const coins = await c.evaluate(() => g.save.coins);
      await join(c, code, 'Ліна');
      assert.deepEqual(await state(c), host);
      assert.equal((await credit(c)).mask, 0);
      assert.equal((await credit(c)).coins, coins);
      await c.evaluate(() => g.coop.session.leave());
    } finally { await ctx.close(); }
    await wait(A, () => g.level.net.remotes.size === 1);
  }
  console.log('✅ ' + (stage || 'арена') + ' · пізній вхід і повернення гостя');
}
async function guestAt(place, hold = false) {
  const target = await B.evaluate(([place, hold]) => {
    const d = g.level.missions.delegate, b = d.get('rebuild');
    const door = g.level.world.barnDoorCollider;
    const { x, z } = ({
      door: { x: door.x, z: door.z - 1.8 }, tower: d.get('repair').repairPoint,
      square: d.get('defense').zone, tool: b.tools[1], node: b.points[0], site: b.dest,
    })[place];
    g.test.teleport(x, z);
    g.test.key('KeyE', hold);
    if (place === 'node') g.level.player.switchWeapon('axe');
    step();
    g.level.net._sendP();
    return { x, z, hold, place };
  }, [place, hold]);
  await wait(A, ({ x, z, hold, place }) => {
    const p = g.level.net.remotes.get(2);
    return p && Math.hypot(p.pos.x - x, p.pos.z - z) < 0.35 && (!hold || p.holdE)
      && (place !== 'node' || p.curWeapon === 'axe');
  }, target);
}
const press = page => page.evaluate(() => { g.test.key('KeyE', true); step(); g.test.key('KeyE', false); });
try {
  await Promise.all([go(A), go(B)]);
  code = await A.evaluate(() => g.test.coopCreate('Дарина'));
  await A.evaluate(() => g.test.coopStartLevel());
  await wait(A, () => g.state === 'level');
  await join(B, code, 'Іван');
  await sync('ukr-rescue');
  await guestAt('door');
  await press(B);
  await wait(B, () => g.level.missions.sunny.camera);
  await B.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true })));
  assert.equal(await B.evaluate(() => !!g.level.missions.sunny.camera), false);
  assert.equal(await A.evaluate(() => !!g.level.missions.sunny.camera), true);
  // Порятунок закінчується під час обриву. Виплата має дійти разом із
  // повним станом кімнати, хоча гість пропустив початкове підтвердження.
  await B.evaluate(() => g.coop.session.transport.ws.close());
  await wait(A, () => !g.level.net.remotes.size);
  await A.evaluate(() => step(43));
  await wait(B, () => g.level.missions._activeId === 'ukr-signal');
  assert.equal((await credit(B)).mask, 1);
  await guestAt('tower', true);
  await A.evaluate(() => step(96));
  await sync('ukr-signal', true);
  await guestAt('tower', true);
  await A.evaluate(() => step(660));
  await wait(B, () => g.level.missions.sunny.safe === 3);
  await guestAt('square');
  await A.evaluate(() => step(110));
  await sync('ukr-defense', true);
  await guestAt('square');
  await A.evaluate(() => step(340));
  await wait(B, () => g.level.missions._activeId === 'ukr-rebuild');
  await A.evaluate(() => {
    const tool = g.level.missions.delegate.get('rebuild').tools[0];
    g.test.teleport(tool.x, tool.z);
  });
  await press(A);
  await wait(B, () => g.level.missions.delegate.get('rebuild').tools[0].taken);
  await guestAt('tool');
  await press(B);
  await wait(B, () => g.level.missions.delegate.get('rebuild').phase === 'resources');
  await guestAt('node');
  const hp = await B.evaluate(() => {
    const d = g.level.missions.delegate, node = d.get('rebuild').points[0];
    d.damageResource(node, node.mesh.position, g.level.player.cur);
    return node.hp;
  });
  assert.equal(hp, 4);
  await wait(B, () => g.level.missions.delegate.get('rebuild').points[0].hp === 3);
  await sync('ukr-rebuild', true);
  await A.evaluate(() => {
    const d = g.level.missions.delegate, b = d.get('rebuild');
    for (const n of b.points) {
      g.test.teleport(n.x, n.z);
      g.level.player.switchWeapon(n.kind === 'wood' ? 'axe' : 'pickaxe');
      for (let i = 0; i < 4 && !n.done; i++) d.damageResource(n, n.mesh.position, g.level.player.cur);
    }
    g.test.teleport(b.dest.x, b.dest.z);
  });
  await wait(B, () => g.level.missions.delegate.get('rebuild').phase === 'build');
  await guestAt('site', true);
  await A.evaluate(() => step(200)); // перші 10 с будує тільки гість
  assert.equal((await state(A)).progress, 333);
  await sync('ukr-rebuild', true); // прогрес часткового будівництва після розриву
  await guestAt('site', true);
  await A.evaluate(() => { g.test.key('KeyE', true); step(399); });
  assert.equal((await state(A)).unlocked, false);
  await A.evaluate(() => step(2));
  await wait(B, () => g.level.missions.bossUnlocked && g.save.settlement.level === 1);
  assert.deepEqual(await state(B), await state(A));
  assert.equal((await state(B)).waves, 3);
  const aCredit = await credit(A), bCredit = await credit(B);
  for (const c of [aCredit, bCredit]) {
    assert.deepEqual([c.level, c.survivors, c.wood, c.stone], [1, 3, 120, 50]);
  }
  assert.equal(bCredit.mask, 15);
  assert.equal(aCredit.coins, bCredit.coins);
  assert.deepEqual(await B.evaluate(() => {
    const key = g.level.net.spec.rid;
    return [g._loadSave(), g._loadSave()].map(s => [s.settlement.coop.claims[key], s.coins, s.settlement.level]);
  }), [[15, bCredit.coins, 1], [15, bCredit.coins, 1]]);
  await A.evaluate(() => {
    const { x, z } = g.level.world.layout.arena;
    g.test.teleport(x, z + 15);
    step(2);
  });
  await wait(B, () => g.level.missions.bossStarted);
  await sync(null, true);
  await B.evaluate(() => g.level.net._applyEv(['md', 3, 240, 'rebuild']));
  assert.deepEqual(await credit(A), aCredit);
  assert.deepEqual(await credit(B), bCredit);
  assert.deepEqual(errors, []);
  console.log('✅ Порятунок і спільна відбудова', aCredit, bCredit);
} catch (e) {
  console.error('Клієнти', await Promise.allSettled([state(A), state(B)]), errors.slice(-4));
  throw e;
} finally { await closeTest(); }
