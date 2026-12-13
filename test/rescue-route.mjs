// Від назви країни на глобусі до другого завдання: без підміни startLevel.
import assert from 'node:assert/strict';
import { openBrowserTest } from './_browser.mjs';
const { BASE, page, errors, closeTest } = await openBrowserTest({
  viewport: { width: 960, height: 600 }, context: { reducedMotion: 'reduce', hasTouch: true },
});
try {
  await page.goto(BASE + '/?test&fresh&lang=uk');
  await page.waitForFunction(() => window.__game?.globe?.ready);
  const orbit = await page.evaluate(() => {
    const { globe, save } = window.__game;
    const label = document.getElementById('globe-beacon');
    const before = globe.idData;
    globe.repaint();
    const reused = before === globe.idData;
    const earth = globe.targetId;
    globe.group.rotation.y += Math.PI;
    globe._updateLabel();
    const covered = label.hidden;
    globe.group.rotation.y = globe.targetRotY;
    globe.setMode('moon');
    const moon = globe.idData !== before && !globe.stage.visible && label.dataset.target === globe.targetId;
    globe.setMode('earth');
    globe.update(0);
    save.activeSkin = 'custom';
    globe.refreshHero();
    const hero = globe.hero.heroSkin;
    save.activeSkin = 'classic';
    globe.refreshHero();
    return { reused, covered, moon, earth, hero, target: label.dataset.target, classic: globe.hero.heroSkin };
  });
  assert.deepEqual(orbit, {
    reused: true, covered: true, moon: true, earth: 'UKR', hero: 'custom', target: 'UKR', classic: 'classic',
  });
  const button = page.locator('#globe-beacon');
  for (const [width, height] of [[320, 568], [844, 390], [960, 600]]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(() => window.__game.globe.camera.aspect === innerWidth / innerHeight);
    const visible = await button.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return r.height >= 44 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth
        && el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    });
    assert.ok(visible, `маяк доступний при ${width} × ${height}`);
  }
  await button.tap();
  await page.waitForFunction(() => window.__game?.state === 'level');
  const route = await page.evaluate(() => {
    const { countryId, missions: story } = window.__game.level;
    const visible = () => story.objectives.map((obj) => !!story._delegateMissionForObjective(obj).beam?.group.visible);
    const start = visible();
    story._completeObjective('ukr-rescue');
    const second = visible();
    story._completeObjective('ukr-signal');
    const third = visible();
    story._completeObjective('ukr-defense');
    const fourth = visible();
    return { countryId, start, second, third, fourth, boss: story.bossUnlocked };
  });
  assert.deepEqual(route, {
    countryId: 'UKR', start: [true, false, false, false], second: [false, true, false, false],
    third: [false, false, true, false], fourth: [false, false, false, true], boss: false,
  });
  assert.deepEqual(errors, []);
  console.log('✅ Маяк на Землі й Місяці, вхід дотиком та послідовність цілей', route);
} finally {
  await closeTest();
}
