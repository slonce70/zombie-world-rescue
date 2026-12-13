import { mkdir } from 'node:fs/promises';
import { openBrowserTest } from './_browser.mjs';

const { BASE: base, page, closeTest } = await openBrowserTest({ launch: { args: ['--use-angle=swiftshader', '--no-sandbox'] }, context: { viewport: { width: 1280, height: 800 } }, captureErrors: false });

try {
  await page.goto(`${base}/?test&fresh&country=UKR`);
  await page.waitForFunction(() => window.__game?.state === 'level', null, { timeout: 30000 });
  const movement = await page.evaluate(() => {
    const g = window.__game, Z = g.level.zombies, world = g.level.world;
    const originalCollide = world.collide;
    const types = ['walker', 'runner', 'tank', 'shield', 'gladiator'];
    const result = types.map((type, i) => {
      const z = g.test.spawnZombie(type, i * 3, 0);
      z.state = 'chase'; z.aggroed = true; z.rig.group.rotation.y = 0;
      const sx = z.x, sz = z.z;
      world.collide = () => ({ x: sx + 0.5, z: sz });
      Z._moveAndAnimateZombie(z, 0.5, 10, 0, -10, { x: z.x, y: z.y, z: z.z - 10 });
      return { type, yaw: z.rig.group.rotation.y, moving: z._netMoving };
    });
    const stopped = g.test.spawnZombie('walker', 20, 0);
    stopped.state = 'chase'; stopped.aggroed = true;
    const sx = stopped.x, sz = stopped.z;
    world.collide = () => ({ x: sx, z: sz });
    Z._moveAndAnimateZombie(stopped, 0.5, 10, 0, -10, { x: stopped.x, y: stopped.y, z: stopped.z - 10 });
    world.collide = originalCollide;
    return { result, stopped: { moving: stopped._netMoving, anim: stopped.rig.anim.mode, yaw: stopped.rig.group.rotation.y } };
  });
  if (!movement.result.every((z) => z.moving && Math.abs(z.yaw) < 0.2)) {
    throw new Error(`зомбі не дивляться на гравця під час руху: ${JSON.stringify(movement.result)}`);
  }
  // dampAngle може збігатися як до 0, так і до 2π залежно від повороту при спавні.
  const yaw = movement.stopped.yaw;
  if (movement.stopped.moving || movement.stopped.anim !== 'idle' || !Number.isFinite(yaw)
      || Math.abs(Math.atan2(Math.sin(yaw), Math.cos(yaw))) > 0.2) {
    throw new Error(`заблокований зомбі втрачає ціль: ${JSON.stringify(movement.stopped)}`);
  }

  const recovery = await page.evaluate(() => {
    const g = window.__game, Z = g.level.zombies, world = g.level.world;
    const originalCollide = world.collide;
    const z = g.test.spawnZombie('walker', 0, 0);
    z.state = 'chase'; z.aggroed = true; z.flankLane = 0; z.rig.group.rotation.y = 0;
    const target = { x: 0, y: z.y, z: -8 };
    // Кругла перешкода на прямому шляху: її можна обійти зліва або справа.
    world.collide = (x, zz) => {
      const dx = x, dz = zz + 1.5, minD = 1.35;
      const d = Math.hypot(dx, dz);
      if (d >= minD) return { x, z: zz };
      return { x: (dx / Math.max(d, 0.001)) * minD, z: -1.5 + (dz / Math.max(d, 0.001)) * minD };
    };
    for (let i = 0; i < 240; i++) {
      const dx = target.x - z.x, dz = target.z - z.z;
      Z._moveAndAnimateZombie(z, 1 / 60, Math.hypot(dx, dz), dx, dz, target);
    }
    world.collide = originalCollide;
    const dx = target.x - z.x, dz = target.z - z.z, d = Math.hypot(dx, dz);
    const fx = -Math.sin(z.rig.group.rotation.y), fz = -Math.cos(z.rig.group.rotation.y);
    return { x: z.x, z: z.z, distance: d, facing: (fx * dx + fz * dz) / Math.max(0.001, d), avoidSide: z.avoidSide };
  });
  if (!(recovery.z < -1 && recovery.distance < 5 && recovery.facing > 0.9)) {
    throw new Error(`зомбі не обійшов перешкоду: ${JSON.stringify(recovery)}`);
  }

  const paths = await page.evaluate(() => {
    const level = window.__game.level, Z = level.zombies, w = level.world;
    Z.clearAllPuppets();
    const lanes = [];
    for (const free of [-1, 0, 1]) {
      const runner = Z.spawn('runner', 6, 166);
      runner.state = 'chase';
      runner.flankLane = free === 0 ? 1 : 0;
      for (const lane of [-1, 0, 1]) {
        if (lane !== free) Z.spawn('walker', 6 + lane * 1.8, 162);
      }
      Z._buildSepGrid();
      Z._moveAndAnimateZombie(runner, 0.05, 12, 0, -12, { x: 6, y: runner.y, z: 154 });
      lanes.push({ free, selected: runner.flankLane, direction: Math.sign(runner.x - 6) });
      Z.clearAllPuppets();
    }

    // Справжні колайдери, 20 різних підходів до кожного прорізу.
    const door = w.barnDoorCollider;
    const blocked = w.collide(door.x, door.z - 0.2, 0.4);
    const closed = w.colliders.includes(door) && blocked.z < door.z - 1;
    w.openBarn();
    w.update(1, level.player.pos);
    const open = !w.colliders.includes(door) && w.barnDoors.every(d => d.open >= 1);
    const house = w.map.houses.find(h => h.enterable);
    const floor = w.floors.find(f => f.x === house.x && f.z === house.z && !f.slope);
    const c = Math.cos(floor.ry), s = Math.sin(floor.ry);
    const front = -(floor.d - 0.5) / 2;
    const x = floor.x + 0.9 * c + front * s, z = floor.z - 0.9 * s + front * c;
    const trials = (x, z, c, s, obstacle, rear = false) => {
      let success = 0, maxStall = 0;
      const prop = { x: x - 3.2 * s, z: z - 3.2 * c, r: 0.74 };
      if (obstacle) { w.colliders.push(prop); w._buildGrid(); }
      for (let i = 0; i < 20; i++) {
        const offset = i === 10 ? 0 : (i - 9.5) * 0.34;
        const start = rear ? 8.5 : -6.5;
        const actor = Z.spawn(i % 2 ? 'walker' : 'runner', x + start * s + offset * c, z + start * c - offset * s);
        actor.state = 'chase';
        actor.aggroed = true;
        Z._buildSepGrid();
        // Ціль зміщена від осі дверей. З тилу треба обійти обидва кути будинку.
        const goal = { x: x + 2.4 * s - 1.4 * c, y: actor.y, z: z + 2.4 * c + 1.4 * s };
        let stalled = 0, longest = 0;
        for (let j = 0; j < 200; j++) {
          const dx = goal.x - actor.x, dz = goal.z - actor.z;
          Z._moveAndAnimateZombie(actor, 0.05, Math.hypot(dx, dz), dx, dz, goal);
          stalled = actor._netMoving ? 0 : stalled + 0.05;
          longest = Math.max(longest, stalled);
          const depth = (actor.x - x) * s + (actor.z - z) * c;
          if (depth > 0.6 && Math.hypot(actor.x - goal.x, actor.z - goal.z) < 0.7) {
            if (longest <= 2) success++;
            break;
          }
        }
        maxStall = Math.max(maxStall, longest);
        Z.clearAllPuppets();
      }
      if (obstacle) { w.colliders.pop(); w._buildGrid(); }
      return { success, maxStall };
    };
    return { lanes, closed, open, barn: trials(door.x, door.z, 1, 0, false),
      obstacle: trials(door.x, door.z, 1, 0, true), house: trials(x, z, c, s, false),
      rearBarn: trials(door.x, door.z, 1, 0, false, true), rearHouse: trials(x, z, c, s, false, true) };
  });
  console.log('Рух крізь двері та вибір підходу', paths);
  if (!paths.lanes.every(v => v.free === v.selected && v.free === v.direction)) {
    throw new Error('Бігун не вибрав вільний підхід');
  }
  const checks = [paths.barn, paths.obstacle, paths.house, paths.rearBarn, paths.rearHouse];
  if (!paths.closed || !paths.open || checks.some(t => t.success < 19 || t.maxStall > 2)) {
    throw new Error('Потрібні принаймні 19 проходів з 20 без застрягання довше двох секунд');
  }

  await page.evaluate(() => { window.__game.endLevel(); window.__game.startLevel('POL'); });
  await page.waitForFunction(() => window.__game?.level?.countryId === 'POL', null, { timeout: 30000 });
  const towers = await page.evaluate(() => {
    const g = window.__game, m = g.level.missions.delegate.get('castle');
    g.level.missions.delegate._spawnCastleGuards(m);
    const before = m.archers.map((z) => ({ x: z.x, y: z.y, z: z.z }));
    g.level.zombies.update(0.1);
    return m.archers.map((z, i) => ({
      drift: Math.hypot(z.x - before[i].x, z.z - before[i].z),
      y: z.y,
      towerY: g.level.world.castleTowerSpawns[i].y,
    }));
  });
  if (towers.length !== 4 || !towers.every((z) => z.drift < 0.01 && z.y === z.towerY)) {
    throw new Error(`лучники падають із башт: ${JSON.stringify(towers)}`);
  }

  const flank = await page.evaluate(() => {
    const g = window.__game, Z = g.level.zombies, world = g.level.world;
    const originalCollide = world.collide;
    world.collide = (x, z) => ({ x, z });
    const target = { x: 60, y: 0, z: -20 };
    const left = g.test.spawnZombie('walker', 60, 0);
    const right = g.test.spawnZombie('walker', 60, 0);
    left.state = right.state = 'chase';
    left.aggroed = right.aggroed = true;
    left.flankLane = -1; right.flankLane = 1;
    for (const z of [left, right]) Z._moveAndAnimateZombie(z, 0.5, 20, 0, -20, target);
    world.collide = originalCollide;
    return { leftX: left.x, rightX: right.x };
  });
  if (!(flank.leftX < 60 && flank.rightX > 60)) {
    throw new Error(`зграя не розходиться на фланги: ${JSON.stringify(flank)}`);
  }

  await page.evaluate(() => {
    const g = window.__game, p = g.level.player.pos;
    g.test.god();
    g.hud.clearBanners();
    for (const lane of [-1, 0, 1]) {
      const z = g.test.spawnZombie('walker', p.x + lane * 4, p.z - 8);
      z.state = 'chase'; z.aggroed = true; z.flankLane = lane;
    }
  });
  await page.waitForTimeout(900);
  await mkdir('test-results', { recursive: true });
  await page.screenshot({ path: 'test-results/zombie-movement-direction.png' });
  console.log('✅ Зомбі дивляться на гравця, обходять перешкоди, заходять із флангів, а лучники лишаються на баштах');
} finally {
  await closeTest();
}
