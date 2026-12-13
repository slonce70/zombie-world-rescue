// Проходимо Сонячне через ігровий ввід, без зміни позиції, роздачі предметів,
// завершення місій чи підміни колізій. Кадри симуляції незалежні від швидкості GPU.
import assert from 'node:assert/strict';
import { openBrowserTest } from './_browser.mjs';
const { BASE, page, errors, closeTest } = await openBrowserTest({
  viewport: { width: 844, height: 390 }, context: { serviceWorkers: 'block', reducedMotion: 'reduce' },
});
try {
  page.on('console', m => { if (m.text().startsWith('UKR ')) console.log(m.text()); });
  // Профіль гравця зі звичайними магазинними покращеннями та незвільненою Україною.
  await page.addInitScript(() => {
    if (!localStorage.getItem('zr-save-v1')) localStorage.setItem('zr-save-v1', JSON.stringify({
      upgrades: { maxhp: 4, vest: 2, helmet: 1, speed: 3, damage: 3 },
    }));
  });
  const seed=Number(process.env.ZR_SEED)||1377;
  await page.goto(BASE + '/?test&lang=uk&seed='+seed);
  await page.waitForFunction(() => window.__game?.state === 'globe');
  await page.waitForSelector('#globe-beacon:visible');
  // Зупиняємо автокадри до входу в рівень, інакше під час завантаження
  // тест втрачає 1–3 кроки залежно від GPU. Той самий seed для випадкових
  // ефектів і випадіння предметів, які використовують загальний Math.random.
  await page.evaluate(async () => {
    const g = window.__game;
    const { RNG } = await import('/src/utils.js');
    g.renderer.setAnimationLoop(null);
    g._ticker?.terminate();
    Math.random = new RNG(g.seed).f;
  });
  await page.locator('#globe-beacon').click();
  await page.waitForFunction(() => window.__game?.state === 'level');
  const result = await page.evaluate(async () => {
    const { villagePath } = await import('/src/story/evacuation.js');
    const g = window.__game, L = g.level, s = L.missions, d = s.delegate;
    const p = L.player, world = L.world, input = g.input;
    const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const scenes = [], steps = [], hordeStarts=[];
    L.bus.on('hordeStart',()=>hordeStarts.push(s._activeId));
    let jump = 0, healed = false;
    function frame(keys = [], target = null, fire = false, go = null) {
      if (target) {
        const yaw = Math.atan2(p.pos.x - target.x, p.pos.z - target.z);
        input.dx = (p.yaw - yaw) / 0.0023;
        const pitch = target.rig ? Math.atan2(target.y + target.rig.height * 0.75 - p.pos.y - 1.62, dist(p.pos, target)) : 0;
        input.dy = (p.pitch - pitch) / 0.0023;
      }
      if (go) {
        const yaw = p.yaw - input.dx * 0.0023;
        const dir = Math.atan2(p.pos.x - go.x, p.pos.z - go.z);
        input.touchMove.x = Math.sin(yaw - dir);
        input.touchMove.z = -Math.cos(yaw - dir);
        input.touchSprint = dist(p.pos, go) > 2;
      } else {
        input.touchMove.x = input.touchMove.z = 0;
        input.touchSprint = false;
      }
      for (const k of keys) if (!input.keys.has(k)) input.justPressed.add(k);
      input.keys = new Set(keys);
      input.mouseDown = input.justClicked = fire;
      const before = d.civilians.map(c => ({ x: c.x, z: c.z }));
      const hp = p.health;
      g._step(0.05, true);
      if (g._chestState) {
        const chest = document.getElementById('chest-ceremony');
        chest.click();
        if (g._chestState) chest.click();
      }
      before.forEach((v, i) => { jump = Math.max(jump, dist(v, d.civilians[i])); });
      if (d.civilians.length && dist(d.civilians[0], p.pos) < 9 && p.health > hp) healed = true;
      if (s.sunny?.panel && !scenes.includes(s.sunny.kind)) {
        const { kind, panel, camera, duration } = s.sunny;
        if (duration > 6 || !panel.textContent.includes('Олена')) throw Error('Немає субтитрів');
        scenes.push(kind);
        if (camera) {
          s.sunny.render(g.renderer);
          if (kind === 'boss') panel.querySelector('button').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
          else window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }));
          if (s.sunny.camera || document.querySelector('.sunny-scene')) throw Error('Сценка не закрилась');
        }
      }
      if (s._activeId && steps.at(-1) !== s._activeId) {
        steps.push(s._activeId);
        console.log('UKR ' + s._activeId + ' t=' + L.stats.time.toFixed(1) + ' HP=' + p.health);
        if (d.missions.filter(m => m.beam?.group.visible).length !== 1) throw Error('Кількість маяків');
      }
      if (p.health <= 0) throw Error('Гравець упав ' + JSON.stringify([s._activeId, p.pos, L.stats.time, L.stats.kills]));
    }
    function defend(keys = [], go = null) {
      let best = null, distance = 25;
      for (const z of L.zombies.list) {
        if (z.state === 'dead' || z.gone) continue;
        const range = dist(p.pos, z);
        if (range < distance) { best = z; distance = range; }
      }
      frame(keys, best || go, !!best, go);
    }
    function walk(dest, stop = 1.1) {
      const path = villagePath(world, p.pos, dest, 0.72);
      if (!path.length) throw Error('Немає шляху ' + JSON.stringify([p.pos, dest.x, dest.z]));
      for (const point of path) {
        let loops = 0;
        while (dist(p.pos, point) > (point === dest ? stop : 0.65)) {
          if (++loops > 900) throw Error('Перешкода ' + JSON.stringify([p.pos, point]));
          defend([], point);
        }
      }
      for (let i = 0; i < 6; i++) frame([], dest);
    }
    frame();
    const door = world.barnDoorCollider;
    walk({ x: door.x, z: door.z - 2.8 });
    frame(['KeyE']);
    for (let i = 0; i < 45; i++) defend();
    const repair = d.get('repair');
    walk({ x: repair.repairPoint.x, z: repair.repairPoint.z + 1.8 });
    for (let i = 0; i < 420 && repair.state !== 'done'; i++) {
      defend(['KeyE'], dist(p.pos, repair.repairPoint) > 2.2 ? repair.repairPoint : null);
    }
    if (repair.state !== 'done') throw Error('Вежа ' + JSON.stringify([repair.state,repair.progress,p.pos]));
    walk({ x: 0, z: 8.5 });
    const def = d.get('defense');
    for (let i = 0; i < 820 && def.state !== 'done'; i++) defend([], dist(p.pos, def.zone) > 10 ? def.zone : null);
    if (def.state !== 'done') throw Error('Оборона ' + JSON.stringify([def.state,def.timer,s.sunny.safe,p.pos]));
    const rebuild = d.get('rebuild');
    for (const tool of rebuild.tools) {
      walk(tool);
      frame(['KeyE']);
      if (!tool.taken) throw Error('Не вдалося взяти ' + tool.kind);
    }
    const gathered = [];
    for (const node of rebuild.points) {
      // Звичайний слот на переході до кожної точки. Це також відтворює
      // підбір предмета, що змінює активний слот дорогою до каменю.
      frame(['Digit1']);
      walk(node, 2.6);
      const needed = node.kind === 'wood' ? 'axe' : 'pickaxe';
      let hits = 0, presses = 0;
      for (let i = 0; i < 105 && !node.done; i++) {
        const hp = node.hp;
        // X з іншого слота спочатку вибирає сокиру. Для кірки треба
        // відпустити X та натиснути ще раз. Читаємо реальний вибір гравця.
        if (p.cur !== needed) {
          if (input.down('KeyX')) frame([], node);
          else { frame(['KeyX'], node); presses++; }
        } else frame([], node, i % 2 === 0);
        if (node.hp !== hp) {
          if (node.hp !== hp - 1 || p.cur !== needed) throw Error('Неправильний інструмент або кількість ударів');
          hits++;
        }
      }
      if (!node.done) throw Error('Ресурс ' + JSON.stringify({ kind: node.kind, x: node.x, z: node.z,
        hp: node.hp, pos: p.pos, current: p.cur, needed, presses, hits, prompt: d.prompt?.text }));
      gathered.push([node.kind, hits]);
    }
    walk(rebuild.dest);
    frame(['Digit1']);
    for (let i = 0; i < 900 && rebuild.state !== 'done'; i++) {
      defend(['KeyE'], dist(p.pos, rebuild.dest) > 3 ? rebuild.dest : null);
    }
    if (!s.bossUnlocked) throw Error('Арена недоступна ' + JSON.stringify([rebuild.phase,rebuild.buildProgress,p.pos,rebuild.dest.x,rebuild.dest.z,rebuild.dest.r,d.prompt?.text,g.state,p.health,L.stats.time,s._activeId]));
    walk({ x: world.layout.arena.x, z: world.layout.arena.z + 19 });
    for (let i = 0; i < 160 && !s.bossStarted; i++) defend();
    return { steps, scenes, hordeStarts, jump, healed, gathered, safe: s.sunny.safe, build: rebuild.buildProgress,
      survivors: g.save.settlement.survivors, tier: rebuild.rebuilt?.userData.settlementTier,
      saved: JSON.parse(localStorage.getItem('zr-save-v1')).settlement, coins: g.save.coins, arena: s.bossStarted };
  });
  assert.deepEqual(result.steps, ['ukr-rescue', 'ukr-signal', 'ukr-defense', 'ukr-rebuild']);
  assert.ok(result.hordeStarts.includes('ukr-defense'));
  assert.ok(!result.hordeStarts.includes('ukr-rebuild'));
  assert.deepEqual(result.scenes, ['rescue', 'signal', 'boss']);
  assert.ok(result.jump <= 0.24);
  assert.equal(result.safe, 3);
  assert.deepEqual(result.gathered, [['wood', 4], ['wood', 4], ['wood', 4], ['stone', 4], ['stone', 4]]);
  assert.equal(result.build, 1);
  assert.equal(result.tier, 1);
  assert.equal(result.survivors, 3);
  assert.equal(result.saved.level, 1);
  assert.deepEqual([result.saved.wood, result.saved.stone], [120, 50]);
  assert.equal(result.arena, true);
  await page.reload();
  await page.waitForSelector('#globe-beacon:visible');
  await page.locator('#globe-beacon').click();
  await page.waitForFunction(() => window.__game?.state === 'level');
  const replay = await page.evaluate(() => {
    const g = window.__game;
    const b = g.level.missions.delegate.get('rebuild');
    return { saved: g.save.settlement, coins: g.save.coins, tier: b.rebuilt?.userData.settlementTier,
      visible: b.rebuilt?.parent === g.level.scene, collisions: g.level.world.colliders.filter(c => c === b.centerCollider).length };
  });
  assert.deepEqual(replay, { saved: result.saved, coins: result.coins, tier: 1, visible: true, collisions: 1 });
  assert.deepEqual(errors, []);
  console.log('✅ Маршрут Сонячного', result);
} finally { await closeTest(); }
