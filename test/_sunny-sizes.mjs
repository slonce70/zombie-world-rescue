// Матриця повторних рейдів з відбудованим центром. Рух гравця й бій
// перевіряє окремий сценарій sunny-route.mjs.
import assert from 'node:assert/strict';
import { openBrowserTest } from './_browser.mjs';
const { BASE, page, errors, closeTest } = await openBrowserTest({
  viewport: { width: 720, height: 405 }, context: { serviceWorkers: 'block' },
});
try {
  await page.goto(BASE + '/?test&fresh&lang=uk');
  await page.waitForFunction(() => window.__game?.state === 'globe');
  const results = await page.evaluate(async () => {
    const { villagePath } = await import('/src/story/evacuation.js');
    const g = window.__game;
    g.renderer.setAnimationLoop(null);
    g._ticker?.terminate();
    g.save.liberated.UKR = true;
    g.save.settlement.level = 3;
    const out = [];
    for (const [i, mapSize] of ['small', 'standard', 'large', 'huge'].entries()) {
      g.save.missionRuns.UKR = i + 3;
      await g.startLevel('UKR', { mapSize });
      const { world, missions: s } = g.level;
      const d = s.delegate, b = d.get('rebuild');
      d.useBarn(1, () => true);
      let steps = 0;
      while (s.sunny.safe < 3 && ++steps < 1600) d._updateCivilians(0.05);
      const blocked = [...b.tools, ...b.points, b.dest]
        .filter(p => !villagePath(world, { x: 0, z: 9 }, p).length)
        .map(p => [p.kind || 'dest', p.x, p.z]);
      out.push({ mapSize, steps, safe: s.sunny.safe, blocked,
        skip: s.sunny.camera === null, tier: b.rebuilt.userData.settlementTier });
      g.endLevel();
    }
    return out;
  });
  for (const result of results) {
    assert.equal(result.safe, 3, result.mapSize);
    assert.deepEqual(result.blocked, [], result.mapSize);
    assert.equal(result.skip, true, result.mapSize);
    assert.equal(result.tier, 3, result.mapSize);
  }
  assert.deepEqual(errors, []);
  console.log(results);
} finally { await closeTest(); }
