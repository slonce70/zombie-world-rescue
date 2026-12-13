import { openBrowserTest, makeCheck } from './_browser.mjs';

const { BASE, page, errors, closeTest } = await openBrowserTest();
let failed = 0;
const check = makeCheck(() => failed++);

try {
  await page.goto(`${BASE}/?test&fresh&country=UKR`, { waitUntil: 'commit', timeout: 60_000 });
  await page.waitForFunction(() => window.__game?.state === 'level', null, { timeout: 30_000 });

  const result = await page.evaluate(async () => {
    const { HostNet } = await import('/src/net/host.js');
    const { Zombies } = await import('/src/zombies.js');
    const g = window.__game;
    const level = g.level;
    const Z = level.zombies;
    const world = level.world;
    const clearZombies = () => {
      for (const zombie of Z.list) {
        zombie.gone = true;
        Z.scene.remove(zombie.rig.group);
        Z.byNidMap.delete(zombie.nid);
      }
      Z.list = [];
    };

    clearZombies();
    const hitZombie = g.test.spawnZombie('walker', 18, 18);
    const hitOrigin = hitZombie.rig.group.position.clone().set(
      hitZombie.x,
      hitZombie.y + hitZombie.rig.height * 0.88,
      hitZombie.z + 6,
    );
    const hitDir = hitZombie.rig.group.position.clone().set(
      hitZombie.x,
      hitZombie.y + hitZombie.rig.height * 0.88,
      hitZombie.z,
    ).sub(hitOrigin).normalize();
    const hit = Z.hitTest(hitOrigin, hitDir, 10);
    const hpBefore = hitZombie.hp;
    hitZombie.damage(10, hitDir, false, {
      weaponId: 'magnum', hitZone: 'body', impactForce: 5, staggerTime: 0.35,
    });
    const shot = {
      hit: !!hit,
      hitZone: hit?.hitZone,
      impactSide: hit?.impactSide,
      damaged: hitZombie.hp < hpBefore,
      state: hitZombie.state,
      staggerT: hitZombie.staggerT,
      flinchSide: hitZombie.rig.anim.flinchSide,
    };

    clearZombies();
    const attacker = g.test.spawnZombie('walker', 28, 28);
    const player = level.player;
    player.pos.set(attacker.x, attacker.y + 2.5, attacker.z - 1);
    player.health = player.maxHealth;
    player.armor = 0;
    player.respawnProtect = 0;
    attacker.state = 'attack';
    attacker.aggroed = true;
    attacker.attackT = 0.44;
    attacker.didHit = false;
    attacker.rig.group.rotation.y = 0;
    const healthBefore = player.health;
    Z.update(0.1);
    const floorAttack = { healthBefore, healthAfter: player.health };

    clearZombies();
    const stuck = g.test.spawnZombie('walker', 42, 42);
    stuck.state = 'chase';
    stuck.aggroed = true;
    stuck.flankLane = 0;
    const originalSide = stuck.avoidSide;
    const originalCollide = world.collide;
    const blockedAt = { x: stuck.x, z: stuck.z };
    world.collide = () => blockedAt;
    Z._buildSepGrid();
    const target = { x: stuck.x, y: stuck.y, z: stuck.z - 12 };
    for (let i = 0; i < 7; i++) Z._moveAndAnimateZombie(stuck, 0.1, 12, 0, -12, target);
    const beforeThreshold = stuck.avoidT || 0;
    for (let i = 0; i < 2; i++) Z._moveAndAnimateZombie(stuck, 0.1, 12, 0, -12, target);
    const sideStep = stuck.avoidT || 0;
    for (let i = 0; i < 11; i++) Z._moveAndAnimateZombie(stuck, 0.1, 12, 0, -12, target);
    world.collide = originalCollide;
    const recovery = {
      beforeThreshold,
      sideStep,
      originalSide,
      side: stuck.avoidSide,
      flankLane: stuck.flankLane,
    };

    // Волоцюга пам'ятає останній чутний звук, навіть коли джерело зникло.
    clearZombies();
    player.pos.set(6, world.groundH(6, 168), 168);
    player.invisibleT = 30;
    const listener = Z.spawn('walker', 6, 146);
    const outside = Z.spawn('walker', 6, 144.9);
    Z.hearShot(6, 165, 20);
    const first = listener.state === 'investigate' && outside.state === 'wander';
    Z.hearShot(6, 158, 15);
    Z.hearShot(6, 180, 7);
    const latest = listener.investigateZ;
    // Понад чотири секунди до точки. Раніше стан скидався посеред дороги.
    for (let i = 0; i < 145; ++i) Z.update(0.05);
    const distance = Math.hypot(listener.x - 6, listener.z - 158);
    for (let i = 0; i < 60; ++i) Z.update(0.05);
    const noise = { first, latest, distance, finished: listener.state === 'wander' };

    // Поза здорованя має дійсно з'явитися на моделі до першого контакту.
    clearZombies();
    player.invisibleT = 0;
    player.respawnProtect = 0;
    player.health = player.maxHealth;
    const tank = Z.spawn('tank', 6, 166.2);
    tank.aggroed = true;
    tank.state = 'chase';
    tank.rig.group.rotation.y = Math.PI;
    const hp = player.health;
    let warning = 0, firstHit = null, synced = false;
    for (let i = 0; i < 32; ++i) {
      Z.update(0.05);
      if (tank.telegraph > 0 && tank.rig.parts.armL.rotation.x > 2.2 && tank.rig.parts.armR.rotation.x > 2.2) warning += 0.05;
      if (i === 4) {
        const host = Object.assign(Object.create(HostNet.prototype), {
          level, game: g, remotes: new Map(), seq: 0,
        });
        const packet = JSON.parse(JSON.stringify(host.captureState()));
        const guest = new Zombies({ ...level, mirror: true });
        const copy = guest.spawnPuppet(...packet.zoms.find(([nid]) => nid === tank.nid));
        guest.update(0.05);
        const rejoined = copy.state === tank.state && copy.rig.parts.armL.rotation.x > 2.2;
        guest.applySnapshot(host._snapshot().z);
        guest.update(0.05);
        synced = rejoined && Math.abs(copy.rig.parts.armL.rotation.x - tank.rig.parts.armL.rotation.x) < 0.05;
        guest.clearAllPuppets();
      }
      if (player.health < hp) { firstHit = i * 0.05; break; }
    }
    const windup = { warning, firstHit, synced };
    const door = world.destructibles.find((item) => item.type === 'door' && item.collider);
    const colliderBefore = !!door && world.colliders.includes(door.collider);
    const destroyedNow = !!door && world.damageDestructible(door, door.hp);
    const destruction = {
      exists: !!door,
      colliderBefore,
      destroyedNow,
      destroyed: !!door?.destroyed,
      colliderAfter: !!door && world.colliders.includes(door.collider),
    };

    return { shot, floorAttack, recovery, destruction, noise, windup };
  });

  console.log('COMBAT REBORN:', JSON.stringify(result));
  check(result.shot.hit && result.shot.hitZone === 'head', 'математичний head hit-zone працює');
  check(['front', 'back', 'left', 'right'].includes(result.shot.impactSide), 'напрямок удару визначено');
  check(result.shot.damaged && result.shot.state === 'stagger' && result.shot.staggerT > 0,
    'Magnum завдає шкоди й перериває звичайного зомбі');
  check(!!result.shot.flinchSide, 'анімація реакції отримує напрямок удару');
  check(result.floorAttack.healthAfter === result.floorAttack.healthBefore, 'зомбі не бʼє через поверх');
  check(result.recovery.beforeThreshold === 0 && result.recovery.sideStep > 0,
    'застряглий зомбі починає обхід після 0.8 с');
  check(result.recovery.side !== result.recovery.originalSide && result.recovery.flankLane !== 0,
    'після 1.8 с зомбі змінює бік і локальний маршрут');
  check(result.destruction.exists && result.destruction.colliderBefore,
    'двері зареєстровані як руйнівний обʼєкт із колайдером');
  check(result.destruction.destroyedNow && result.destruction.destroyed && !result.destruction.colliderAfter,
    'зруйновані двері одразу прибирають колайдер');
  check(result.noise.first && result.noise.latest === 158 && result.noise.distance < 1 && result.noise.finished,
    'волоцюга досліджує останній чутний шум і повертається до блукання');
  check(result.windup.warning >= 0.5 && result.windup.firstHit >= 0.5 && result.windup.firstHit < 1.5,
    'здоровань піднімає руки щонайменше за 0,5 с до контакту');
  check(result.windup.synced, 'гість відновлює попереджувальну позу з повного стану і снапшота');
  check(errors.length === 0, 'без JS-помилок', JSON.stringify(errors));
} finally {
  await closeTest();
}

console.log(failed === 0 ? '\n✅ COMBAT REBORN GATE PASSED' : `\n❌ COMBAT REBORN GATE FAILED: ${failed}`);
process.exit(failed === 0 ? 0 : 1);
