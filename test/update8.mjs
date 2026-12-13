// 🇹🇷🇪🇬🌙 Тести оновлення 8: Туреччина, Єгипет, цикл день/ніч, мумії, піраміда
import { setTimeout as sleep } from 'node:timers/promises';
import { openBrowserTest, makeCheck } from './_browser.mjs';
import { mkdirSync } from 'fs';

// SLOW=N множить таймаути/вікна часу: на CI-ранері з софтверним рендером ігровий
// час тече ~N× повільніше, тож фіксовані очікування мусять чекати у N× довше.
const SLOW = Math.max(1, parseFloat(process.env.SLOW || '1') || 1);
mkdirSync(new URL('../shots', import.meta.url).pathname, { recursive: true });

let failed = 0;
const check = makeCheck(() => failed++);
const { BASE, page, closeTest } = await openBrowserTest({ launch: { args: ['--use-angle=swiftshader'] }, context: { viewport: { width: 1280, height: 800 } }, captureErrors: false });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));

// ===== 🇹🇷 ТУРЕЧЧИНА =====
console.log('▸ Туреччина');
await page.goto(`${BASE}/?test&fresh&country=TUR`);
await page.waitForFunction(() => window.__game && window.__game.state === 'level', null, { timeout: 40000 * SLOW });
await page.waitForTimeout(2500 * SLOW);
const tur = await page.evaluate(() => {
  const g = window.__game;
  const w = g.level.world;
  return {
    country: g.level.countryId,
    zombies: g.test.state().zombies,
    balloons: w.balloonsExtra ? w.balloonsExtra.length : 0,
    // вежа Галата: високий поверх-майданчик
    galataDeck: w.floors.some((f) => f.top > w.groundH(112, -92) + 11 && Math.abs(f.x - 112) < 3),
    // базар додав лут і сюрприз
    bazaarLoot: w.lootSpots.filter((ls) => Math.abs(ls.x + 56) < 16 && Math.abs(ls.z + 10) < 10).length,
    animals: g.level.effects.animals ? g.level.effects.animals.length : 0,
    food: g.level.country.food,
  };
});
check(tur.country === 'TUR' && tur.zombies > 30, `рівень живий (зомбі: ${tur.zombies})`);
check(tur.balloons === 4, `кулі Каппадокії в небі (${tur.balloons})`);
check(tur.galataDeck, 'вежа Галата має оглядовий майданчик');
check(tur.bazaarLoot >= 3, `Великий базар ховає лут (${tur.bazaarLoot})`);
check(tur.animals === 6, `вуличні котики гуляють (${tur.animals})`);
check(tur.food === 'лукум', `смаколик країни: ${tur.food}`);

// бос Паша Кебаб кидає шампури
const sultan = await page.evaluate(() => {
  const b = window.__game.level.zombies.spawnBoss();
  return { style: b.bossStyle, hp: b.maxHp, cfgHp: window.__game.level.country.boss.hp, ranged: !!b.ranged, projColor: b.ranged && b.ranged.color };
});
// HP звіряємо з конфігом гри (★1 соло: maxHp === boss.hp), не з літералом — не флакає при ребалансі
check(sultan.style === 'sultan' && sultan.hp === sultan.cfgHp, `ПАША КЕБАБ (${sultan.hp} HP = конфіг)`);
check(sultan.ranged, 'Паша кидає шампури (дальній бій)');

// ===== 🇪🇬 ЄГИПЕТ =====
console.log('▸ Єгипет');
await page.goto(`${BASE}/?test&fresh&country=EGY`);
await page.waitForFunction(() => window.__game && window.__game.state === 'level', null, { timeout: 40000 * SLOW });
await page.waitForTimeout(2500 * SLOW);
const egy = await page.evaluate(() => {
  const g = window.__game;
  const w = g.level.world;
  const pyrFloors = w.floors.filter((f) => Math.abs(f.x - 62) < 2 && Math.abs(f.z + 110) < 2);
  return {
    country: g.level.countryId,
    zombies: g.test.state().zombies,
    pyramidLayers: pyrFloors.length,
    dust: !!w.dustMode,
    pond: !!w.pond, // вода в оазі
    animals: g.level.effects.animals ? g.level.effects.animals.length : 0,
  };
});
check(egy.country === 'EGY' && egy.zombies > 30, `рівень живий (зомбі: ${egy.zombies})`);
check(egy.pyramidLayers === 13, `піраміда має 13 уступів (${egy.pyramidLayers})`);
check(egy.dust, 'піщана імла висить у повітрі');
check(egy.pond, 'в оазі є вода');
check(egy.animals === 6, `верблюди пасуться (${egy.animals})`);

// 🧗 сходження на піраміду стрибками
const climb = await page.evaluate(async (SLOW) => {
  const g = window.__game;
  g.test.god();
  g.test.teleport(62, -89);
  g.level.player.yaw = 0;
  const p = g.level.player;
  const y0 = p.pos.y;
  const input = {
    rmbDown: false, touchScope: false, touchMove: null, touchSprint: false,
    consumeMouse: () => ({ dx: 0, dy: 0 }),
    down: (code) => code === 'KeyW',
    pressed: (code) => code === 'Space' && p.onGround,
  };
  // Перед героєм тепер справжня брама. Стрибок не дозволяє
  // пройти крізь зачинену плиту, навіть над нижнім уступом.
  let stop=Infinity;
  for(let i=0;i<60;i++){
    p.update(.05,input,true);
    stop=Math.min(stop,p.pos.z);
  }
  g.test.teleport(82.8,-110);
  p.yaw=Math.PI/2;
  p.vel.set(0,0,0);
  p.onGround=true;
  const base=g.level.world.groundH(62,-110);
  let summit=0;
  for(let i=0;i<260*SLOW&&summit<16.21;i++){
    p.update(.05,input,true);
    if(p.onGround)summit=Math.max(summit,p.pos.y-base);
  }
  return {stop,summit,y0};
}, SLOW);
check(climb.stop>=-92.21&&climb.stop< -90.5, 'крізь зачинену браму не пройти',JSON.stringify(climb));
check(climb.summit>16.21, 'підйом з боку всіх 13 уступів до вершини',JSON.stringify(climb));

// 🧻 мумія: спавн, статистика, вигляд
const mummy = await page.evaluate(() => {
  const g = window.__game;
  const p = g.level.player.pos;
  const m = g.test.spawnZombie('mummy', p.x + 6, p.z);
  return { hp: m.maxHp, type: m.type, dmg: m.stats.dmg };
});
check(mummy.type === 'mummy' && mummy.hp > 200, `мумія жилава (${mummy.hp} HP з множником країни)`);

// бос Фараон
const pharaoh = await page.evaluate(() => {
  const b = window.__game.level.zombies.spawnBoss();
  return { style: b.bossStyle, hp: b.maxHp, cfgHp: window.__game.level.country.boss.hp, ranged: !!b.ranged };
});
check(pharaoh.style === 'pharaoh' && pharaoh.hp === pharaoh.cfgHp, `ФАРАОН ТУТ-АНХ-ЗОМБ (${pharaoh.hp} HP = конфіг)`);
check(pharaoh.ranged, 'Фараон насилає скарабеїв');

// ===== 🌙 ДЕНЬ/НІЧ =====
console.log('▸ Цикл день/ніч');
const day = await page.evaluate(() => ({
  nightK: window.__game.test.state().nightK,
  sun: window.__game.level.world.sun.intensity,
  stars: window.__game.level.world.stars.material.opacity,
}));
check(day.nightK === 0 && day.stars === 0, `вдень зорі сховані (nightK ${day.nightK})`);

await page.evaluate(() => { window.__game.test.setLevelTime(160); window.__game._updateDayNight(); }); // глибока ніч
const night = await page.evaluate(() => {
  const g = window.__game;
  const w = g.level.world;
  return {
    nightK: g.test.state().nightK,
    sun: Math.round(w.sun.intensity * 100) / 100,
    sunDay: w.biome.sunIntensity,
    stars: Math.round(w.stars.material.opacity * 100) / 100,
    moon: Math.round(w.moon.material.opacity * 100) / 100,
    lamp: Math.round(g.level.player.lamp.intensity),
    lampGlow: Math.round(w.lampHeadM.emissiveIntensity * 10) / 10,
  };
});
check(night.nightK === 1, `ніч настала (nightK ${night.nightK})`);
check(night.sun < night.sunDay * 0.3, `сонце пригасло (${night.sun} з ${night.sunDay})`);
check(night.stars > 0.8 && night.moon > 0.8, `зорі й місяць на небі (✨${night.stars} 🌙${night.moon})`);
check(night.lamp >= 40, `ліхтарик гравця світить (${night.lamp})`);
check(night.lampGlow > 2, `вуличні ліхтарі розгорілись (${night.lampGlow})`);

// 🌙 вночі зомбі бачать далі: ставимо зомбі на 26м (день: aggro 20 — не бачить)
const aggro = await page.evaluate(async (SLOW) => {
  const g = window.__game;
  const slp = (ms) => new Promise((r) => setTimeout(r, ms));
  const p = g.level.player.pos;
  const z = g.test.spawnZombie('walker', p.x + 26, p.z);
  z.sleeping = false;
  await slp(1500 * SLOW);
  return z.state;
}, SLOW);
check(aggro === 'chase', `вночі зомбі помічає гравця з 26 метрів (${aggro})`);

// світанок повертає день
await page.evaluate(() => { window.__game.test.setLevelTime(10); window.__game._updateDayNight(); });
const dawn = await page.evaluate(() => window.__game.test.state().nightK);
check(dawn === 0, `світанок повертає день (nightK ${dawn})`);

// ===== кампанія тягнеться до Туреччини і Єгипту =====
console.log('▸ Порядок кампанії');
await page.evaluate(() => {
  const g = window.__game;
  g.save.liberated = { UKR: true, POL: true, DEU: true, FRA: true };
  g.saveGame();
});
await page.goto(`${BASE}/?test`);
await page.waitForFunction(() => window.__game && window.__game.state === 'globe', null, { timeout: 30000 * SLOW });
// 🧭 Порядок кампанії дитина читає з КОМПАСА. Маяк глобуса (`globe.targetId`) для цього
// більше не годиться: щойно звільнено першу країну, вмикається Живий фронт і промінь
// свідомо веде в рекомендовану операцію порятунку (`src/globe.js:110`, це закріплено в
// `test/globe-front.mjs`), а не в наступну країну CAMPAIGN_ORDER. Раніше перевірка ловила
// маяк у вузьке вікно до першого `globe.update()` і зеленіла випадково.
const order = await page.evaluate(async () => {
  const {seasonState,claimSeasonStep}=await import('/src/season.js');
  const g = window.__game;
  const saved = g.save.liberated;
  const tip = (ids) => {
    g.save.liberated = Object.fromEntries(ids.map((id) => [id, true]));
    // Невидані призи тижня мають пріоритет. Спочатку забираємо
    // кожен доступний приз через звичайний механізм сезону.
    const week=g._weekIndex();
    for(const step of seasonState(g.save,week).steps){
      if(step.done&&!step.claimed&&!claimSeasonStep(g.save,week,step.id))throw Error(step.id);
    }
    return g._nextActionInfo().text;
  };
  const out = {
    reloaded: { ...saved },
    afterFRA: tip(['UKR', 'POL', 'DEU', 'FRA']),
    afterITA: tip(['UKR', 'POL', 'DEU', 'FRA', 'ESP', 'PRT', 'ITA']),
    afterSWE: tip(['UKR', 'POL', 'DEU', 'FRA', 'ESP', 'PRT', 'ITA', 'TUR', 'SWE']),
  };
  g.save.liberated = saved;
  return out;
});
check(order.reloaded.FRA && !order.reloaded.ESP, 'звільнені країни пережили перезавантаження');
// CAMPAIGN_ORDER: UKR→POL→DEU→FRA→ESP→PRT→ITA→TUR→SWE→EGY→JPN→CHN
check(order.afterFRA.includes('Іспанія'), `після Франції компас кличе в Іспанію (${order.afterFRA})`);
check(order.afterITA.includes('Туреччина'), `після Італії — у Туреччину (${order.afterITA})`);
check(order.afterSWE.includes('Єгипет'), `після Швеції — у Єгипет (${order.afterSWE})`);

console.log('');
const realErrors = errors.filter((e) => !e.includes('favicon'));
if (realErrors.length) {
  console.log('❌ ПОМИЛКИ КОНСОЛІ:');
  for (const e of realErrors.slice(0, 10)) console.log('  ', e);
  failed += realErrors.length;
} else {
  console.log('✅ Без помилок у консолі');
}
console.log(failed === 0 ? '🎉 УСІ ТЕСТИ ОНОВЛЕННЯ 8 ПРОЙДЕНО' : `💥 ПРОВАЛЕНО: ${failed}`);
await closeTest();
process.exit(failed === 0 ? 0 : 1);
