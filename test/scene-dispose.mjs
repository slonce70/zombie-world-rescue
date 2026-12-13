// Реальний рендер потрібен для shadow.map та boneTexture, які Three створює ліниво.
import assert from 'node:assert/strict';
import { openBrowserTest } from './_browser.mjs';

const { BASE, page, errors, closeTest } = await openBrowserTest({
  viewport: { width: 640, height: 360 },
  context: { serviceWorkers: 'block' },
});

try {
  await page.goto(`${BASE}/?test&fresh&touch&country=EGY`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game?.state === 'level');
  const report = await page.evaluate(() => {
    const g = window.__game;
    const { renderer, level, hqbase } = g;
    renderer.setAnimationLoop(null);
    const failures = [];
    const tracked = [];
    function watch(name, resource, expected = 1) {
      if (!resource) throw new Error(`Не знайдено ресурс: ${name}`);
      const record = { name, expected, count: 0 };
      resource.addEventListener('dispose', () => record.count++);
      tracked.push(record);
    }
    function render(scene, camera) {
      renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
    }
    function watchShadow(name, scene) {
      const light = scene.children.find(o => o.isLight && o.castShadow);
      watch(name, light.shadow.map);
    }

    const { rescueCage, sandstorm, effects } = level;
    sandstorm.forceStart();
    sandstorm.update(5);
    if (!sandstorm._sand.visible) throw new Error('Пісок не відображається');
    render(level.scene, level.player.camera);
    watchShadow('тіні рівня', level.scene);
    for(const template of [level.regionalActor,level.countryActor]){
      template.lods.forEach((g,i)=>watch(template.cast+' LOD'+i,g));
      watch(template.cast+' матеріал',template.skinned.material);
    }
    watch('контактні тіні',level.world.art.contact);
    watch('спільний матеріал сфінкса',level.scenery.items[0].mesh.material);
    for(const [part,pair] of level.scenery.library)pair.forEach((g,i)=>watch(part+' LOD'+i,g));
    watch('пул частинок', effects.pMesh);
    watch('пісок', sandstorm._sand);
    watch('геометрія піску', sandstorm._sand.geometry);
    watch('матеріал піску', sandstorm._sand.material);
    if(rescueCage.group.children.length!==3)throw Error('відсутні стулки');
    for(const [i,o] of rescueCage.group.children.entries())watch('геометрія клітки '+i,o.geometry);
    watch('матеріал клітки',rescueCage.group.children[0].material);
    const friend = rescueCage.rig.group.getObjectByProperty('isMesh', true);
    watch('геометрія друга', friend.geometry);
    watch('спільний матеріал персонажів', friend.material, 0);
    watch('спільна текстура', effects.laserGlow.material.map, 0);
    watch('геометрія спрайтів Three', effects.laserGlow.geometry, 0);
    g.endLevel();

    const memory = [];
    for (let i = 0; i < 3; i++) {
      g.enterHQBase();
      render(hqbase.scene, hqbase.camera);
      watchShadow(`тіні Штабу ${i}`, hqbase.scene);
      g.exitHQBase();
      memory.push({ ...renderer.info.memory });
    }

    g.enterHQBase('moon');
    const enemies = hqbase.moonEnemies;
    // Усі троє в кадрі, незалежно від випадкового місця появи.
    enemies.forEach((e, i) => e.rig.group.position.set(i * 2 - 2, 0, 3));
    render(hqbase.scene, hqbase.camera);
    enemies.forEach((e, i) => {
      watch(`текстура скелета ${i}`, e.rig.skeleton.boneTexture);
      watch(`спільна геометрія зомбі ${i}`, e.rig.skinned.geometry, 0);
    });
    const first = enemies[0];
    first.hp = 1;
    hqbase._hitMoonEnemy(first);
    hqbase._clearMoonEnemies();
    g.exitHQBase();
    for (const { name, expected, count } of tracked) {
      if (count !== expected) failures.push({ name, expected, count });
    }
    return { failures, memory, tracked: tracked.length };
  });
  console.log('Ресурси й пам’ять після виходів зі Штабу', report);
  assert.deepEqual(errors, []);
  assert.deepEqual(report.failures, []);
  for (const sample of report.memory) assert.deepEqual(sample, report.memory[0]);
} finally {
  await closeTest();
}
